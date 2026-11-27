import { ApiError, type PlatformAccount, type SyncBatch, type SyncTask } from "../api/client";
import { accounts, dateAt, now, records, timestamp, timezone } from "./data";
import { find, nextId, ok } from "./helpers";

function task(account: PlatformAccount, values: Partial<SyncTask> = {}): SyncTask {
  return {
    id: account.id, account_id: account.id, platform: account.platform, handle: account.handle,
    status: "succeeded", pages: 1, fetched: 0, imported: 0, updated: 0, skipped: 0,
    failures: 0, new_ac: 0, error: null, next_run_at: 0, ...values,
  };
}

function makeBatch(id: number, trigger: SyncBatch["trigger"], created_at: number, tasks: SyncTask[]): SyncBatch {
  const counts = { succeeded: 0, failed: 0, queued: 0, running: 0, partial: 0, skipped: 0, cancelled: 0 };
  for (const item of tasks) counts[item.status as keyof typeof counts]++;
  return {
    id, trigger, created_at, tasks, counts, cancel_requested: false,
    status: counts.failed === 0 ? "succeeded" : counts.succeeded ? "partial" : "failed",
    new_ac: tasks.reduce((sum, item) => sum + item.new_ac, 0),
  };
}

const codeforces = find(accounts, 1);
const luogu = find(accounts, 2);
const atcoder = find(accounts, 3);
export const batches = [
  makeBatch(4, "manual", timestamp(dateAt(-1), "21:45"), [
    task(luogu, { fetched: 13, imported: 1, skipped: 12, new_ac: 1 }),
    task(codeforces, { status: "failed", pages: 0, failures: 1, error: "读取中断。可重试此账号，已有记录保留。" }),
  ]),
  makeBatch(3, "scheduled", timestamp(dateAt(-2), "21:30"), [
    task(luogu, { fetched: 12, skipped: 12 }),
  ]),
  makeBatch(2, "manual", timestamp(dateAt(-4), "19:55"), [
    task(codeforces, { fetched: 6, imported: 4, skipped: 2, new_ac: 2 }),
    task(atcoder, { fetched: 8, imported: 3, skipped: 5, new_ac: 1 }),
  ]),
  makeBatch(1, "scheduled", timestamp(dateAt(-5), "21:30"), [
    task(luogu, { fetched: 12, imported: 2, skipped: 10, new_ac: 2 }),
  ]),
];

export function sync(accountIds?: readonly number[]) {
  const selected = accounts.filter((row) => row.sync_ready && (!accountIds || accountIds.includes(row.id)));
  if (!selected.length) throw new ApiError("请先确认并启用需要核对的账号。", 400);
  const batch = makeBatch(nextId(batches), "manual", now(), selected.map((row) => {
    const platformRecords = records.filter((record) => record.key.startsWith(`${row.platform}:`));
    const fetched = row.platform === "luogu"
      ? new Set(platformRecords.filter((record) => record.verdict === "AC").map((record) => record.key)).size
      : platformRecords.length;
    row.last_sync_at = now();
    row.last_attempt_at = row.last_sync_at;
    row.sync_status = "succeeded";
    row.error = null;
    return task(row, { fetched, skipped: fetched });
  }));
  batches.unshift(batch);
  return ok(batch);
}

export function retryBatch(id: string) {
  return sync(find(batches, id).tasks.filter((item) => ["failed", "partial", "cancelled"].includes(item.status)).map((item) => item.account_id));
}

export const schedules = new Map<number, { enabled: boolean; daily_time: string }>([
  [luogu.id, { enabled: true, daily_time: "21:30" }],
]);

export function schedule(account: PlatformAccount) {
  const setting = schedules.get(account.id);
  const previous = batches.find((batch) => batch.trigger === "scheduled" && batch.tasks.some((item) => item.account_id === account.id));
  const dailyTime = setting?.daily_time ?? "21:30";
  const enabled = Boolean(setting?.enabled && account.sync_ready);
  const today = timestamp(dateAt(), dailyTime);
  return {
    account_id: account.id, platform: account.platform, handle: account.handle, binding_version: account.binding_version,
    supported: account.sync_supported, account_enabled: account.enabled, account_verified: account.verified,
    enabled, daily_time: dailyTime, timezone,
    next_run_at: enabled ? (today > now() ? today : timestamp(dateAt(1), dailyTime)) : null,
    retry_at: null, last_queued_at: previous?.created_at ?? null, last_batch_id: previous?.id ?? null,
    last_batch_status: previous?.status ?? null, last_result: previous ? "已完成" : "待安排", last_error: null,
  };
}
