import { ApiError, type Stats, type SyncBatch } from "../api/client";
import { accounts, dateAt, now, people, problems, records, sampleAccount, timestamp, timezone } from "./data";
import { find, nextId, ok, page, search, str, unavailable, type PreviewResult } from "./helpers";
import { training } from "./training";
import { studio } from "./studio";
import { teamRequest } from "./teams";

const sessionKey = "acm-static-preview-identity";
let activeUser = people.find((person) => {
  try { return person.is_development_account && person.role === sessionStorage.getItem(sessionKey); }
  catch { return false; }
});
let checkedIn = false;
const batches: SyncBatch[] = [];

function statistics(query: URLSearchParams): Stats {
  const platform = query.get("platform") || "all";
  const days = Number(query.get("days")) || 30;
  const scoped = problems.filter((row) => platform === "all" || row.platform === platform);
  const submissions = records.filter((record) => scoped.some((row) => row.id === record.problem_id));
  const firstAc = new Map<number, number>();
  for (const row of submissions) {
    if (row.verdict === "AC") firstAc.set(row.problem_id, Math.min(firstAc.get(row.problem_id) ?? Infinity, row.submitted_at));
  }
  const solved = scoped.filter((row) => firstAc.has(row.id));
  const countSince = (day: string) => [...firstAc.values()].filter((value) => value >= timestamp(day, "00:00")).length;
  const start = timestamp(dateAt(1 - days), "00:00");
  const end = timestamp(dateAt(1), "00:00");
  const windowSolved = solved.filter((row) => firstAc.get(row.id)! >= start);
  const grouped = (items: string[]) => Object.fromEntries([...new Set(items)].map((value) => [value, items.filter((item) => item === value).length]));
  const breakdown = (items: typeof solved) => ({
    platforms: grouped(items.map((row) => row.platform)),
    tags: grouped(items.flatMap((row) => row.tags.split(/,\s*/).filter(Boolean))),
    difficulty: grouped(items.map((row) => String(row.difficulty ?? "未分级"))),
  });
  return {
    total_ac: solved.length, today_ac: countSince(dateAt()), week_ac: countSince(dateAt(-6)),
    month_ac: countSince(dateAt().slice(0, 7) + "-01"), problem_count: scoped.length,
    submission_count: submissions.length, ...breakdown(solved),
    daily: Array.from({ length: days }, (_, index) => {
      const date = dateAt(index + 1 - days);
      const dayStart = timestamp(date, "00:00");
      return { date, count: [...firstAc.values()].filter((time) => time >= dayStart && time < dayStart + 86400).length };
    }),
    filters: { platform, days, start, end },
    window: { ac: windowSolved.length, submission_count: submissions.filter((row) => row.submitted_at >= start).length, ...breakdown(windowSolved), breakdown_limit: 20 },
  };
}

function sync(accountId?: string) {
  const selected = accounts.filter((row) => row.enabled && row.verified && (!accountId || accountId === String(row.id)));
  const batch: SyncBatch = {
    id: nextId(batches), trigger: "manual", status: "succeeded", cancel_requested: false, created_at: now(), new_ac: 0,
    counts: { succeeded: selected.length },
    tasks: selected.map((row, index) => ({
      id: index + 1, account_id: row.id, platform: row.platform, handle: row.handle, status: "succeeded",
      pages: 1, fetched: 2, imported: 0, updated: 0, skipped: 2, failures: 0, new_ac: 0, error: null, next_run_at: 0,
    })),
  };
  selected.forEach((row) => { row.last_sync_at = now(); });
  batches.unshift(batch);
  return ok(batch);
}

const schedules = new Map<number, { enabled: boolean; daily_time: string }>();
function schedule(account: (typeof accounts)[number]) {
  const setting = schedules.get(account.id);
  return {
    account_id: account.id, platform: account.platform, handle: account.handle, binding_version: 1,
    supported: account.sync_supported, account_enabled: account.enabled, account_verified: account.verified,
    enabled: setting?.enabled ?? false, daily_time: setting?.daily_time ?? "21:30", timezone,
    next_run_at: setting?.enabled ? timestamp(dateAt(1), setting.daily_time) : null,
    retry_at: null, last_queued_at: null, last_batch_id: null, last_batch_status: null, last_result: "预览", last_error: null,
  };
}

export function previewRequest(rawPath: string, requestMethod: string, rawBody: unknown): PreviewResult {
  const { pathname, searchParams } = new URL(rawPath, "https://preview.invalid");
  const path = pathname.split("/").slice(1);
  const [root, id, sub, action] = path;
  const query = searchParams;
  const method = requestMethod.toUpperCase();
  const body = (rawBody && typeof rawBody === "object" ? rawBody : {}) as Record<string, unknown>;

  if (pathname === "/development/status") return ok({ enabled: true });
  if (pathname === "/development/login" && method === "POST") {
    activeUser = people.find((person) => person.role === body.role && person.is_development_account);
    if (!activeUser) throw new ApiError("请选择预览身份。", 400);
    try { sessionStorage.setItem(sessionKey, activeUser.role); } catch { /* Storage may be disabled. */ }
    return ok({ user: activeUser });
  }
  if (pathname === "/auth/logout") {
    activeUser = undefined;
    try { sessionStorage.removeItem(sessionKey); } catch { /* Storage may be disabled. */ }
    return ok(null);
  }
  if (pathname === "/studio-home/guest") return studio(path, query, method, body)!;
  if (!activeUser) throw new ApiError("请选择预览身份后进入训练空间。", 401);
  if (root === "admin" && activeUser.role !== "admin") throw new ApiError("此页面仅供管理员预览。", 403);
  if (pathname === "/users/me") {
    if (method === "PATCH") {
      const name = str(body.display_name).trim();
      if (name) activeUser.display_name = name;
      activeUser.public_profile = body.public_profile === true;
      activeUser.public_activity = body.public_activity === true;
    }
    return ok(activeUser);
  }
  if (pathname === "/auth/role" && method === "GET") return ok({ enabled: false, role: activeUser.role });
  if (root === "auth") return unavailable("演示版仅使用预览身份。邮箱、密码和验证码操作在此不可用。");
  if (pathname === "/statistics/me") return ok(statistics(query));
  if (pathname === "/leaderboard") {
    const period = query.get("period") || "all";
    const rows = people.map((person, index) => ({ display_name: person.display_name, rank: index + 1, total_ac: 46 - index * 8, period_ac: period === "all" ? 46 - index * 8 : 9 - index * 2 }));
    return { ...page(rows, query), meta: { total: rows.length, page: 1, size: 20, period, start: null, end: null, timezone, basis: "示例排行" } };
  }
  if (pathname === "/training-checkins/today" || pathname === "/development/training-checkins/today") {
    const created = !checkedIn && method === "POST";
    if (method === "POST") checkedIn = true;
    if (method === "DELETE") checkedIn = false;
    const recent = [dateAt(-1), dateAt(-2), dateAt(-3)];
    if (checkedIn) recent.unshift(dateAt());
    return ok({ day: dateAt(), checked_in: checkedIn, total_days: recent.length, streak_days: recent.length, recent_days: recent, created });
  }
  if (root === "submissions") {
    if (method === "POST") {
      const problem = find(problems, Number(body.problem_id));
      const verdict = str(body.verdict);
      const record = { id: nextId(records), problem_id: problem.id, key: problem.key, title: problem.title, verdict, submitted_at: now(), source: "manual", external_verdict: null };
      records.unshift(record);
      if (verdict === "AC") problem.solved = true;
      return ok(record);
    }
    return page(records, query);
  }
  if (pathname === "/sync-status") return ok({ retry_after: 0 });
  if (root === "sync-batches") return method === "POST" ? sync() : id ? ok(find(batches, id)) : page(batches, query);
  if (root === "sync-schedules") return ok(accounts.map(schedule));
  if (root === "accounts") {
    if (sub === "sync") return sync(id);
    if (sub === "schedule") {
      const account = find(accounts, id);
      schedules.set(account.id, { enabled: body.enabled === true, daily_time: str(body.daily_time) || "21:30" });
      return ok(schedule(account));
    }
    if (sub) {
      const account = accounts.find((row) => row.platform === id || String(row.id) === id);
      if (!account) throw new ApiError("请先保存一个示例平台标识。", 404);
      if (sub === "rebind") return unavailable("预览不会改绑任何平台账号。");
      const qoj = account.platform === "qoj";
      if (action === "check" && !qoj) Object.assign(account, { verified: true, binding_state: "verified", sync_ready: true });
      const active = method === "POST" && !action && !qoj;
      return ok({
        account_id: account.id, handle: account.handle, supported: !qoj, field: "公开资料",
        settings_url: null, unsupported_reason: qoj ? "此平台仅展示绑定入口。" : null,
        verified: account.verified, verified_at: account.verified_at, method: "preview", active, expires_at: active ? now() + 600 : null,
        attempts_remaining: 5, next_check_at: null, next_start_at: null, last_result: action === "check" ? "verified" : "none",
        ...(active ? { code: "PREVIEW-EXAMPLE" } : {}),
      });
    }
    if (method === "PUT") {
      const platform = str(body.platform);
      const handle = str(body.handle);
      let account = accounts.find((row) => row.platform === platform);
      if (account && account.handle === handle) account.enabled = body.enabled !== false;
      else {
        const replacement = sampleAccount(account?.id || nextId(accounts), platform, handle);
        Object.assign(replacement, { enabled: body.enabled !== false, verified: false, binding_state: "pending_verification", sync_ready: false, sync_status: "never", sync_supported: platform !== "qoj", sync_attempt_supported: false, verified_at: null, last_sync_at: null });
        if (account) Object.assign(account, replacement);
        else accounts.push(account = replacement);
      }
      return ok(account);
    }
    return ok(accounts);
  }
  if (pathname === "/admin/users") return page(people.filter((person) => search(query, person.display_name, person.username)), query);
  if (pathname === "/admin/member-events") return page([], query);
  if (root === "admin" && id === "users" && action === "role") {
    const person = find(people, sub);
    if (person.is_development_account) return unavailable("请通过预览入口切换演示身份。");
    person.role = body.role === "admin" ? "admin" : "member";
    return ok(person);
  }

  const routed = studio(path, query, method, body) ?? training(path, query, method, body) ?? teamRequest(path, query, method, body, activeUser);
  if (routed) return routed;
  if (root === "daily-problems" && sub === "sync") return sync();
  if (root === "problems") {
    if (method === "PATCH") {
      const row = find(problems, id);
      row.title = str(body.title) || row.title;
      row.notes = str(body.notes);
      return ok(row);
    }
    if (method === "POST" && !id) {
      const platform = str(body.platform);
      const original_id = str(body.original_id);
      const key = `${platform}:${original_id}`;
      if (problems.some((row) => row.key === key)) throw new ApiError("个人题库中已有该题。", 409);
      const row = { id: nextId(problems), platform, original_id, key, title: str(body.title), notes: str(body.notes), tags: str(body.tags), difficulty: typeof body.difficulty === "number" ? body.difficulty : null, solved: false };
      problems.unshift(row);
      return ok(row);
    }
    if (!id) return page(problems.filter((row) => {
      const state = query.get("state");
      return (!query.get("platform") || query.get("platform") === row.platform)
        && (state !== "solved" || row.solved) && (state !== "unsolved" || !row.solved)
        && search(query, row.title, row.key, row.tags);
    }), query);
  }
  return unavailable("此入口需要联网或超出静态示例范围。");
}
