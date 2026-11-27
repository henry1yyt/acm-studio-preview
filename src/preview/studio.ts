import { ApiError, type StudioPost, type User } from "../api/client";
import { homeSections, type HomeSection } from "../homeContent";
import { luoguLink } from "../utils/dailyEditor";
import { accounts, attemptsWithin, dailyRows, dateAt, events, home, now, people, posts, problems, records, timestamp, timezone, verdictCounts } from "./data";
import { change, find, nextId, ok, page, search, str, unavailable, type Draft, type PreviewResult } from "./helpers";
import { reviews, statusMatches, storeReview } from "./training";

const platforms = [
  ["codeforces", "Codeforces", "https://codeforces.com/contests"],
  ["atcoder", "AtCoder", "https://atcoder.jp/contests/"],
  ["nowcoder", "牛客", "https://ac.nowcoder.com/acm/contest/vip-index"],
  ["luogu", "洛谷", "https://www.luogu.com.cn/contest/list"],
] as const;
const competitionSamples = [
  [0, "算法训练赛", 0, 120],
  [1, "算法训练赛", 1, 100],
  [2, "算法训练赛", 2, 120],
  [3, "算法训练赛", -4, 90],
  [0, "基础实现练习赛", 4, 140],
  [1, "状态设计计时赛", -3, 110],
  [2, "周末团队训练", -6, 150],
  [3, "图论专题赛", 6, 120],
] as const;
const competitions = competitionSamples.map(([platform, title, offset, minutes], index) => {
  const [key, name, url] = platforms[platform];
  const starts_at = offset === 0 ? now() - 600 : timestamp(dateAt(offset));
  const duration_seconds = minutes * 60;
  return { source_site: key, source_id: String(90000 + index), title: `${name} · ${title}`, url, starts_at, ends_at: starts_at + duration_seconds, duration_seconds, organizer: name };
});
const actions = { publish: "published", archive: "archived", restore: "draft", unpublish: "draft" } as const;
const studioEvents = [
  { id: 5, post_id: 1, action: "publish", version: 1, created_at: posts[0]!.published_at!, actor_name: people[1]!.display_name },
  { id: 4, post_id: 2, action: "publish", version: 1, created_at: posts[1]!.published_at!, actor_name: people[1]!.display_name },
  { id: 3, post_id: 5, action: "create", version: 1, created_at: timestamp(dateAt(-2)), actor_name: people[1]!.display_name },
  { id: 2, post_id: 7, action: "publish", version: 1, created_at: posts[6]!.published_at!, actor_name: people[1]!.display_name },
  { id: 1, post_id: 8, action: "archive", version: 2, created_at: timestamp(dateAt(-12)), actor_name: people[1]!.display_name },
];
function nextStatus(action: unknown) {
  return actions[action as keyof typeof actions] || "draft";
}
function clock(query: URLSearchParams) {
  return { today: dateAt(), month: query.get("month") || dateAt().slice(0, 7), server_time: now(), next_refresh_at: timestamp(dateAt(1), "00:00"), timezone };
}

function dailyState(url: string) {
  const id = luoguLink(url)?.split("/").at(-1);
  if (!id) return "unknown";
  const attempts = records.filter((record) => record.key.toUpperCase() === `LUOGU:${id.toUpperCase()}`);
  if (attempts.some((record) => record.verdict === "AC")) return "passed";
  return attempts.length ? "attempted" : "not_started";
}

const otherAccepted: Readonly<Record<string, readonly number[]>> = {
  P3374: [2, 3, 5], P1125: [2, 3, 4, 5], P4779: [2, 4], P1102: [2, 3],
  P1162: [3, 4, 5], P1255: [2, 4], P1020: [2], P1010: [3, 5], P1083: [4],
  P1113: [2, 3], P4017: [2, 4], P2895: [3], P1135: [2, 3, 4], P1443: [2, 5],
  P2678: [2, 4], P1873: [2, 3, 5], P2249: [2, 3, 4, 5], P1177: [2, 3, 4, 5],
};

function progress(day: string, admin: boolean, query: URLSearchParams) {
  const row = dailyRows.find((item) => item.day === day);
  if (!row || (!admin && (!row.enabled || row.day > dateAt()))) return null;
  const originalId = luoguLink(row.problem_url)?.split("/").at(-1)?.toUpperCase();
  const checkedAt = now();
  if (!originalId) return {
    status: "unavailable", source: null, problem: null, matched_member_count: null,
    unique_account_count: null, bound_member_count: null, my_passed: null,
    checked_at: checkedAt, message: "添加洛谷原题链接后可以核对过题情况。",
  };
  const myAccount = accounts.find((account) => account.platform === "luogu" && account.verified);
  const passed = Boolean(myAccount) && dailyState(row.problem_url) === "passed";
  const matched = [...(otherAccepted[originalId] ?? []), ...(passed ? [1] : [])];
  const memberRows = people.filter((person) => matched.includes(person.id)).map((person) => {
    const observedAt = person.id === 1 ? myAccount?.last_sync_at ?? checkedAt : Math.min(checkedAt, timestamp(row.day, "20:30"));
    return { user_id: person.id, username: person.username, display_name: person.display_name,
      handle: person.id === 1 ? myAccount!.handle : String(900000000 + person.id),
      binding_verified: true, passed_at: null, observed_at: observedAt, last_sync_at: observedAt };
  });
  const result = page(memberRows, query);
  const bound = 4 + Number(Boolean(myAccount));
  return {
    status: "cached", source: "preview", problem: { platform: "luogu", original_id: originalId },
    matched_member_count: matched.length, unique_account_count: new Set(memberRows.map((member) => member.handle)).size, bound_member_count: bound,
    my_passed: myAccount ? passed : null, checked_at: checkedAt, message: "根据站内提交记录核对。", total: matched.length,
    ...(admin ? { page: result.meta.page, members: result.data } : {}),
  };
}

export function studio(path: string[], query: URLSearchParams, method: string, body: Draft, actor?: User): PreviewResult | undefined {
  const admin = path[0] === "admin";
  const [root, id, sub] = admin ? path.slice(1) : path;
  if (root === "studio-home") {
    const keys = Object.keys(homeSections) as HomeSection[];
    if (!admin) return ok(Object.fromEntries(keys.filter((key) => id === "member" ? key.startsWith("member_") : !key.startsWith("member_")).map((key) => [key, home[key]?.status === "published" ? home[key] : null])));
    if (!id) return ok(Object.fromEntries(keys.map((key) => [key, home[key] || null])));
    const key = id as HomeSection;
    if (!keys.includes(key)) return unavailable();
    const current = home[key];
    if (method === "POST" && current) {
      current.status = nextStatus(body.action);
      current.published_at = current.status === "published" ? now() : null;
      current.version++;
      return ok(current);
    }
    return ok(home[key] = { id: current?.id ?? keys.indexOf(key) + 1, title: str(body.title), body: str(body.body), status: "draft", published_at: null, version: (current?.version ?? 0) + 1 });
  }
  if (root === "studio-events" && admin) return page(studioEvents, query);
  if (root === "studio-posts") {
    if (admin && method !== "GET") {
      const row = id ? find(posts, id) : { id: nextId(posts), title: "", body: "", event_date: null, kind: "announcement", status: "draft", published_at: null, version: 0 } as StudioPost;
      if (sub === "actions") {
        row.status = nextStatus(body.action);
        row.published_at = row.status === "published" ? now() : null;
      } else {
        Object.assign(row, { kind: body.kind === "activity" ? "activity" : "announcement", title: str(body.title), body: str(body.body), event_date: str(body.event_date) || null });
      }
      row.version++;
      if (!id) posts.unshift(row);
      studioEvents.unshift({ id: nextId(studioEvents), post_id: row.id,
        action: sub === "actions" ? str(body.action) : id ? "edit" : "create",
        version: row.version, created_at: now(), actor_name: actor?.display_name ?? "管理员" });
      return ok(row);
    }
    if (id) return ok(find(posts, id));
    return page(posts.filter((post) => (admin || post.status === "published")
      && (!query.get("kind") || post.kind === query.get("kind"))
      && (!query.get("status") || query.get("status") === "all" || post.status === query.get("status"))
      && search(query, post.title, post.body)), query);
  }
  if (root === "daily-problem-imports") {
    const row = dailyRows.find((item) => item.problem_url === query.get("problem_url"));
    if (!row) return unavailable("题库尚未收录这道题的题面。可粘贴题目链接后手动填写。");
    return ok({ problem_id: row.problem_url.split("/").at(-1), title: row.title, problem_text: row.problem_text, problem_url: row.problem_url, truncated: false, fetched_at: now(), progress: progress(row.day, true, query) });
  }
  if (root === "daily-problems" && sub !== "sync") {
    const meta = clock(query);
    const row = dailyRows.find((item) => item.day === id);
    if (sub === "duplicate-check") {
      const matches = dailyRows.filter((item) => item.day !== id && (
        item.title === str(body.title).trim() || item.problem_url === str(body.problem_url)
      ));
      return ok({ from_day: dateAt(-29), through_day: dateAt(29), matches });
    }
    if (sub === "progress") return ok(progress(id!, admin, query));
    if (method === "PUT" && id) {
      const edited = {
        day: id, title: str(body.title), problem_url: str(body.problem_url), problem_text: str(body.problem_text),
        solution: str(body.solution), enabled: Boolean(body.enabled), version: (row?.version ?? 0) + 1,
        solution_state: "available" as const, solution_release_at: timestamp(id, "04:00") + 86400,
        editing_state: [body.title, body.problem_url, body.problem_text, body.solution].every((value) => str(value).trim()) ? "complete" as const : "draft" as const,
      };
      if (row) Object.assign(row, edited);
      else dailyRows.push(edited);
      return ok(edited, meta);
    }
    const display = (item: (typeof dailyRows)[number]) => {
      const locked = !admin && item.solution_release_at > now();
      return { ...item, solution: locked ? null : item.solution, solution_state: locked ? "locked" : item.solution ? "available" : "pending",
        my_state: dailyState(item.problem_url), my_state_note: "根据站内提交记录核对。", my_checked_at: now() };
    };
    if (id) return ok(row && (admin || (row.enabled && row.day <= dateAt())) ? display(row) : null, meta);
    return ok(dailyRows.filter((item) => item.day.startsWith(meta.month) && (admin || (item.enabled && item.day <= dateAt()))).map(display), meta);
  }
  if (root === "competition-calendar") return ok({
    contests: competitions, fetched_at: now(), expires_at: now() + 3600,
    sources: platforms.map(([key, name]) => ({ key, name, status: "ok", count: competitions.filter((contest) => contest.source_site === key).length, fetched_at: now(), message: "训练安排" })),
  });
  if (root === "official-contests") return ok({ contests: [], source: "preview", fetched_at: now(), expires_at: now() + 3600 }, { page: 1, size: 20, total: 0 });
  if (root === "contest-events") {
    if (id && sub === "workspace") {
      const event = find(events, id);
      const review = reviews.find((row) => row.title === event.title);
      const candidates = problems.flatMap((problem) => {
        const attempts = attemptsWithin(problem.id, event.starts_at, event.ends_at);
        if (!attempts.length) return [];
        return [{ problem_id: problem.id, key: problem.key, title: problem.title, attempt_count: attempts.length,
          verdicts: { AC: 0, ...verdictCounts(attempts) }, manual_count: attempts.filter((row) => row.source === "manual").length,
          codeforces_count: attempts.filter((row) => row.source === "codeforces").length }];
      });
      const current = Math.max(1, Number(query.get("page")) || 1);
      return ok({ event, review: review ? { ...review, event_changed: false } : null,
        problems: candidates.slice((current - 1) * 20, current * 20),
        total: candidates.length, page: current, can_create: !review && event.ends_at <= now() });
    }
    if (id && sub === "review") {
      const event = find(events, id);
      return ok(storeReview({ title: event.title, held_on: new Date(event.starts_at * 1000).toISOString().slice(0, 10),
        platform: event.platform, contest_ref: event.contest_ref, summary: event.notes, problems: Array.isArray(body.problem_ids) ? body.problem_ids.map((problem_id) => ({ problem_id })) : [] }));
    }
    if (method !== "GET") {
      const starts_at = Number(body.starts_at);
      const ends_at = Number(body.ends_at);
      if (!Number.isFinite(starts_at) || ends_at <= starts_at) throw new ApiError("请填写有效的开始和结束时间。", 422);
      const row = id ? find(events, id) : { id: nextId(events), title: "", platform: "manual", contest_ref: "", starts_at, ends_at, notes: "", archived: false, version: 0, source: "manual" };
      Object.assign(row, { title: str(body.title), platform: str(body.platform), contest_ref: str(body.contest_ref), starts_at, ends_at, notes: str(body.notes), archived: Boolean(body.archived), version: row.version + 1 });
      if (!id) events.unshift(row);
      return ok(row);
    }
    const month = query.get("month");
    return id ? ok(find(events, id)) : page(events.filter((row) => statusMatches(row.archived, query)
      && (!month || new Date((row.starts_at + 28800) * 1000).toISOString().startsWith(month))
      && search(query, row.title, row.notes)), query, 100);
  }
}
