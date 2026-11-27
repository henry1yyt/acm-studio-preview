import { ApiError, type Stats } from "../api/client";
import { accounts, checkedInMembers, dateAt, now, people, problems, records, sampleAccount, timestamp, timezone } from "./data";
import { find, nextId, ok, page, search, str, unavailable, type PreviewResult } from "./helpers";
import { training } from "./training";
import { studio } from "./studio";
import { teamRequest } from "./teams";
import { batches, retryBatch, schedule, schedules, sync } from "./sync";

const sessionKey = "acm-static-preview-identity";
let activeUser = people.find((person) => {
  try { return person.is_development_account && person.role === sessionStorage.getItem(sessionKey); }
  catch { return false; }
});
const weekStart = () => dateAt(-((new Date(dateAt() + "T00:00:00Z").getUTCDay() + 6) % 7));
const monthStart = () => dateAt().slice(0, 7) + "-01";
const memberEvents = [
  { id: 2, actor_id: 2, target_id: 5, previous_role: "admin", role: "member", created_at: timestamp(dateAt(-4)) },
  { id: 1, actor_id: 2, target_id: 5, previous_role: "member", role: "admin", created_at: timestamp(dateAt(-15)) },
];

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
    total_ac: solved.length, today_ac: countSince(dateAt()), week_ac: countSince(weekStart()),
    month_ac: countSince(monthStart()), problem_count: scoped.length,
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
    if (!activeUser) throw new ApiError("请选择成员或管理员身份。", 400);
    try { sessionStorage.setItem(sessionKey, activeUser.role); } catch { /* Storage may be disabled. */ }
    return ok({ user: activeUser });
  }
  if (pathname === "/auth/logout") {
    activeUser = undefined;
    try { sessionStorage.removeItem(sessionKey); } catch { /* Storage may be disabled. */ }
    return ok(null);
  }
  if (pathname === "/studio-home/guest") return studio(path, query, method, body)!;
  if (!activeUser) throw new ApiError("请先选择身份，再进入训练空间。", 401);
  if (root === "admin" && activeUser.role !== "admin") throw new ApiError("此页面需要管理员权限。", 403);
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
  if (root === "auth") return unavailable("请通过成员入口或管理员入口进入训练空间。");
  if (pathname === "/statistics/me") return ok(statistics(query));
  if (pathname === "/leaderboard") {
    const period = query.get("period") || "all";
    const range = period === "day" ? dateAt() : period === "week" ? weekStart() : monthStart();
    const stats = statistics(new URLSearchParams());
    const otherTotals = [16, 16, 24, 18, 10, 7];
    const rows = people.flatMap((person, index) => {
      if (!person.public_profile || (period !== "all" && !person.public_activity)) return [];
      const isCurrent = person.id === activeUser?.id;
      const total_ac = isCurrent ? stats.total_ac : otherTotals[index] ?? 0;
      const period_ac = period === "all" ? total_ac
        : isCurrent ? period === "day" ? stats.today_ac : period === "week" ? stats.week_ac : stats.month_ac
          : period === "day" ? index % 3 : period === "week" ? index % 4 + 1 : Math.floor(total_ac / 2);
      return [{ display_name: person.display_name, rank: 0, total_ac, period_ac }];
    }).sort((a, b) => b.period_ac - a.period_ac);
    rows.forEach((row, index) => {
      const previous = rows[index - 1];
      row.rank = previous?.period_ac === row.period_ac ? previous.rank : index + 1;
    });
    const result = page(rows, query);
    return { ...result, meta: { ...(result.meta as object), period, start: period === "all" ? null : timestamp(range, "00:00"), end: period === "all" ? null : timestamp(dateAt(1), "00:00"), timezone, basis: "站内训练记录" } };
  }
  if (pathname === "/training-checkins/today" || pathname === "/development/training-checkins/today") {
    const created = !checkedInMembers.has(activeUser.id) && method === "POST";
    if (created) checkedInMembers.set(activeUser.id, now());
    if (method === "DELETE") checkedInMembers.delete(activeUser.id);
    const checkedIn = checkedInMembers.has(activeUser.id);
    const recent = [-1, -2, -3, -5, -6].map(dateAt);
    if (checkedIn) recent.unshift(dateAt());
    return ok({ day: dateAt(), checked_in: checkedIn, total_days: recent.length, streak_days: checkedIn ? 4 : 3, recent_days: recent, created });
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
  if (root === "sync-batches") {
    if (method === "POST" && !id) return sync();
    if (method === "POST" && id && sub === "retry-failed") return retryBatch(id);
    return id ? ok(find(batches, id)) : page(batches, query);
  }
  if (root === "sync-schedules") return ok(accounts.map(schedule));
  if (root === "accounts") {
    if (sub === "sync") return sync([Number(id)]);
    if (sub === "schedule") {
      const account = find(accounts, id);
      schedules.set(account.id, { enabled: body.enabled === true, daily_time: str(body.daily_time) || "21:30" });
      return ok(schedule(account));
    }
    if (sub) {
      const account = accounts.find((row) => row.platform === id || String(row.id) === id);
      if (!account) throw new ApiError("请先保存平台账号标识。", 404);
      if (sub === "rebind") return unavailable("当前站点暂不支持账号换绑。");
      const qoj = account.platform === "qoj";
      if (action === "check" && !qoj) Object.assign(account, { verified: true, binding_state: "verified", sync_ready: account.enabled, verified_at: now() });
      if (method === "DELETE") Object.assign(account, { verified: false, binding_state: "pending_verification", sync_ready: false, verified_at: null });
      const active = method === "POST" && !action && !qoj;
      return ok({
        account_id: account.id, handle: account.handle, supported: !qoj, field: "公开资料",
        settings_url: null, unsupported_reason: qoj ? "此平台暂不提供公开资料验证。" : null,
        verified: account.verified, verified_at: account.verified_at, method: "preview", active, expires_at: active ? now() + 600 : null,
        attempts_remaining: 5, next_check_at: null, next_start_at: null,
        last_result: account.verified ? "verified" : active ? "pending" : method === "DELETE" ? "revoked" : "never",
        ...(active ? { code: "DLU-ACM-TRAINING" } : {}),
      });
    }
    if (method === "PUT") {
      const platform = str(body.platform);
      const handle = str(body.handle);
      let account = accounts.find((row) => row.platform === platform);
      if (account && account.handle === handle) {
        account.enabled = body.enabled !== false;
        account.sync_ready = account.enabled && account.verified && account.sync_supported;
      } else {
        const replacement = sampleAccount(account?.id || nextId(accounts), platform, handle);
        Object.assign(replacement, { enabled: body.enabled !== false, verified: false, binding_state: "pending_verification", sync_ready: false, sync_status: "never", sync_supported: platform !== "qoj", sync_attempt_supported: false, verified_at: null, last_sync_at: null });
        if (account) Object.assign(account, replacement);
        else accounts.push(account = replacement);
      }
      return ok(account);
    }
    return ok(accounts);
  }
  if (pathname === "/admin/users") {
    const role = query.get("role");
    return page(people.filter((person) => (!role || role === "all" || person.role === role)
      && search(query, person.display_name, person.username)), query);
  }
  if (pathname === "/admin/member-events") return page(memberEvents, query);
  if (root === "admin" && id === "users" && action === "role") {
    const person = find(people, sub);
    if (person.is_development_account) return unavailable("请在登录与安全中切换身份。");
    const role = body.role === "admin" ? "admin" : "member";
    if (person.role !== role) memberEvents.unshift({ id: nextId(memberEvents), actor_id: activeUser.id,
      target_id: person.id, previous_role: person.role, role, created_at: now() });
    person.role = role;
    return ok(person);
  }

  const routed = studio(path, query, method, body, activeUser) ?? training(path, query, method, body) ?? teamRequest(path, query, method, body, activeUser);
  if (routed) return routed;
  if (root === "daily-problems" && sub === "sync") return sync(accounts.filter((row) => row.platform === "luogu").map((row) => row.id));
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
  return unavailable("此操作暂不可用。");
}
