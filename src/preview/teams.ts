import type { SharedReviewDetail, SharedTopicDetail, TeamAssignment, TeamDetail, TeamMember, User } from "../api/client";
import { dateAt, now, people, problems, teams } from "./data";
import { change, find, nextId, ok, page, search, str, unavailable, type Draft, type PreviewResult } from "./helpers";
import { statusMatches } from "./training";

const assignmentRows: TeamAssignment[] = [
  { id: 1, team_id: 1, assignee_id: 1, assignee_name: people[0]!.display_name, platform: "luogu", original_id: "P3374", title: "树状数组 1", notes: "本周数据结构练习", due_date: dateAt(2), archived: false, version: 1, response: "pending", can_respond: true, problem_id: 2, solved: false, first_ac_at: null, first_ac_source: null, deadline_state: "scheduled", created_at: now(), updated_at: now() },
];
const sharedProblems = problems.slice(1, 3).map((p, index) => ({ position: index + 1, platform: p.platform, original_id: p.original_id, title: p.title, notes: "" }));
const sharedTopics: SharedTopicDetail[] = [
  { id: 1, team_id: 1, title: "团队热身题单", description: "两道题，巩固前缀和与简单数学。", archived: false, version: 1, created_at: now(), updated_at: now(), total_problems: sharedProblems.length, my_topic_id: null, problems: sharedProblems },
];
const sharedReviews: SharedReviewDetail[] = [
  { id: 1, team_id: 1, title: "模拟赛回顾", platform: "codeforces", contest_ref: "1352", held_on: dateAt(-4), archived: false, version: 1, created_at: now(), updated_at: now(), author_name: people[0]!.display_name, is_author: true, can_archive: true, total_problems: sharedProblems.length, summary: "控制读题时间，先拿稳基础题。", lessons: "开赛前准备边界样例。", next_steps: "用训练计划安排补题。", problems: sharedProblems },
];
const cheers: { id: number; actor: string; target: string; action: string; created_at: number }[] = [];

export function teamRequest(path: string[], query: URLSearchParams, method: string, body: Draft, user: User): PreviewResult | undefined {
  const [root, id, sub, item, action] = path;
  if (root !== "teams") return;
  const role = (team: TeamDetail) => team.members.find((member) => member.user_id === user.id)?.role ?? "member";
  const view = (team: TeamDetail) => ({ ...team, role: role(team), member_count: team.members.length });
  if (id === "join") return unavailable("演示中可新建小队，邀请和加入仅展示入口。");
  if (!id && method === "POST") {
    const owner: TeamMember = { user_id: user.id, username: user.username, display_name: user.display_name, role: "owner", joined_at: now() };
    const team: TeamDetail = { id: nextId(teams), title: str(body.title), description: str(body.description), archived: false, version: 1, created_at: now(), updated_at: now(), role: "owner", member_count: 1, members: [owner], invitation: { active: false, expires_at: null, next_create_at: 0 } };
    teams.unshift(team);
    return ok(view(team));
  }
  if (!id) return page(teams.filter((row) => search(query, row.title) && statusMatches(row.archived, query)).map(view), query);
  const team = find(teams, id);
  if (!sub && method === "PUT") return ok(view(change(team, { title: str(body.title), description: str(body.description), archived: body.archived === true })));
  if (!sub) return ok(view(team));
  if (sub === "events") return page([], query);
  if (sub === "activity") {
    if (method === "POST") {
      const target = find(people, Number(body.user_id));
      cheers.unshift({ id: nextId(cheers), action: "cheer", actor: user.display_name, target: target.display_name, created_at: now() });
    }
    return ok({ day: dateAt(), checked_in: false, checked_member_ids: [2, 3], entries: cheers });
  }
  if (sub === "assignments") {
    const rows = assignmentRows.filter((row) => row.team_id === team.id);
    if (method === "POST" && !item) {
      const assignee = find(people, Number(body.assignee_id));
      const row = { id: nextId(assignmentRows), team_id: team.id, assignee_id: assignee.id, assignee_name: assignee.display_name, platform: str(body.platform), original_id: str(body.original_id), title: str(body.title), notes: str(body.notes), due_date: str(body.due_date) || null, archived: false, version: 1, response: "pending", can_respond: true, problem_id: null, solved: null, first_ac_at: null, first_ac_source: null, deadline_state: null, created_at: now(), updated_at: now() };
      assignmentRows.unshift(row);
      return ok(row);
    }
    if (item && method !== "GET") {
      const row = find(rows, item);
      return ok(change(row, action === "response" ? { response: str(body.response) } : { archived: Boolean(body.archived) }));
    }
    return page(rows.filter((row) => statusMatches(row.archived, query)).map((row) => ({ ...row, can_respond: row.assignee_id === user.id })), query);
  }
  if (sub === "topics" || sub === "reviews") {
    const rows = (sub === "topics" ? sharedTopics : sharedReviews).filter((row) => row.team_id === team.id);
    if (method !== "GET") return unavailable("共享题单与复盘支持预览已有示例。");
    return item ? ok(find(rows, item)) : page(rows.filter((row) => statusMatches(row.archived, query) && search(query, row.title)), query);
  }
  return unavailable("演示不修改真实团队成员或邀请。");
}
