import { ApiError, type StudioPost } from "../api/client";
import { homeSections, type HomeSection } from "../homeContent";
import { dailyRows, dateAt, events, home, now, people, posts, problems, timestamp, timezone } from "./data";
import { change, find, nextId, ok, page, search, str, unavailable, type Draft, type PreviewResult } from "./helpers";
import { reviews, statusMatches, storeReview } from "./training";

const platforms = [
  ["codeforces", "Codeforces", "https://codeforces.com/contests"],
  ["atcoder", "AtCoder", "https://atcoder.jp/contests/"],
  ["nowcoder", "牛客", "https://ac.nowcoder.com/acm/contest/vip-index"],
  ["luogu", "洛谷", "https://www.luogu.com.cn/contest/list"],
] as const;
const competitions = platforms.map(([key, name, url], index) => {
  const starts_at = index === 0 ? now() - 600 : timestamp(dateAt(index === 3 ? -4 : index));
  return { source_site: key, source_id: String(90000 + index), title: `${name} · 算法训练赛（示例）`, url, starts_at, ends_at: starts_at + 7200, duration_seconds: 7200, organizer: name };
});
const actions = { publish: "published", archive: "archived", restore: "draft" } as const;
function nextStatus(action: unknown) {
  return actions[action as keyof typeof actions] || "draft";
}
function clock(query: URLSearchParams) {
  return { today: dateAt(), month: query.get("month") || dateAt().slice(0, 7), server_time: now(), next_refresh_at: timestamp(dateAt(1), "00:00"), timezone };
}

function progress(day: string, admin: boolean) {
  const row = dailyRows.find((item) => item.day === day);
  if (!row) return null;
  const passed = row.my_state === "passed";
  return {
    status: "cached", source: "preview", problem: { platform: "luogu", original_id: row.problem_url.split("/").at(-1) },
    matched_member_count: passed ? 2 : 0, unique_account_count: 3, bound_member_count: 3,
    my_passed: passed, checked_at: now(), message: "示例过题数据。", total: passed ? 2 : 0,
    ...(admin ? { page: 1, members: passed ? people.slice(0, 2).map((person) => ({ ...person, user_id: person.id, handle: "示例标识", binding_verified: true, passed_at: null, observed_at: now(), last_sync_at: now() })) : [] } : {}),
  };
}

export function studio(path: string[], query: URLSearchParams, method: string, body: Draft): PreviewResult | undefined {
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
  if (root === "studio-events") return page([], query);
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
    if (!row) return unavailable("可用 P3374、P1125 或 P4779 演示洛谷补全。");
    return ok({ problem_id: row.problem_url.split("/").at(-1), title: row.title, problem_text: row.problem_text, problem_url: row.problem_url, truncated: false, fetched_at: now(), progress: progress(row.day, true) });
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
    if (sub === "progress") return ok(progress(id!, admin));
    if (method === "PUT" && id) {
      const edited = {
        day: id, title: str(body.title), problem_url: str(body.problem_url), problem_text: str(body.problem_text),
        solution: str(body.solution), enabled: Boolean(body.enabled), version: (row?.version ?? 0) + 1,
        solution_state: "available" as const, solution_release_at: timestamp(id, "04:00") + 86400,
        editing_state: body.solution ? "complete" as const : "draft" as const,
        my_state: row?.my_state ?? "not_started" as const,
      };
      if (row) Object.assign(row, edited);
      else dailyRows.push(edited);
      return ok(edited, meta);
    }
    const display = (item: (typeof dailyRows)[number]) => {
      const locked = !admin && item.solution_release_at > now();
      return { ...item, solution: locked ? null : item.solution, solution_state: locked ? "locked" : item.solution ? "available" : "pending" };
    };
    if (id) return ok(row && (admin || (row.enabled && row.day <= dateAt())) ? display(row) : null, meta);
    return ok(dailyRows.filter((item) => item.day.startsWith(meta.month) && (admin || (item.enabled && item.day <= dateAt()))).map(display), meta);
  }
  if (root === "competition-calendar") return ok({
    contests: competitions, fetched_at: now(), expires_at: now() + 3600,
    sources: platforms.map(([key, name]) => ({ key, name, status: "ok", count: 1, fetched_at: now(), message: "示例赛程" })),
  });
  if (root === "official-contests") return ok({ contests: [], source: "preview", fetched_at: now(), expires_at: now() + 3600 }, { page: 1, size: 20, total: 0 });
  if (root === "contest-events") {
    if (id && sub === "workspace") {
      const event = find(events, id);
      const review = reviews.find((row) => row.title === event.title);
      return ok({ event, review: review ? { ...review, event_changed: false } : null,
        problems: problems.slice(0, 3).map((problem) => ({ problem_id: problem.id, key: problem.key, title: problem.title, attempt_count: 1, verdicts: { AC: problem.solved ? 1 : 0 }, manual_count: 1, codeforces_count: 0 })),
        total: 3, page: 1, can_create: !review && event.ends_at <= now() });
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
