import { ApiError, type SharedReviewDetail, type SharedTopicDetail, type TeamAssignment, type TeamDetail, type TeamEvent, type TeamMember, type User } from "../api/client";
import { checkedInMembers, dateAt, now, people, problems, records, sampleProblem, teams, timestamp } from "./data";
import { change, find, nextId, ok, page, search, str, unavailable, type Draft, type PreviewResult } from "./helpers";
import { statusMatches } from "./training";

const assignmentRows: TeamAssignment[] = [
  { id: 1, team_id: 1, assignee_id: 1, assignee_name: people[0]!.display_name, platform: "luogu", original_id: "P3374", title: "树状数组 1", notes: "本周数据结构练习", due_date: dateAt(2), archived: false, version: 1, response: "pending", can_respond: true, problem_id: 2, solved: false, first_ac_at: null, first_ac_source: null, deadline_state: "scheduled", created_at: now(), updated_at: now() },
  { id: 2, team_id: 1, assignee_id: 3, assignee_name: people[2]!.display_name, platform: "luogu", original_id: "P1162", title: "填涂颜色", notes: "分享一种避免漏掉边界的建图方式。", due_date: dateAt(4), archived: false, version: 1, response: "pending", can_respond: false, problem_id: 10, solved: false, first_ac_at: null, first_ac_source: null, deadline_state: "scheduled", created_at: now(), updated_at: now() },
];
const sharedProblems = problems.slice(1, 3).map((p, index) => ({ position: index + 1, platform: p.platform, original_id: p.original_id, title: p.title, notes: "" }));
const searchProblems = [problems[5]!, problems[9]!].map((p, index) => ({ position: index + 1, platform: p.platform, original_id: p.original_id, title: p.title, notes: "记录一种边界用例。" }));
const dpProblems = ["atcoder:dp_f", "atcoder:dp_g", "atcoder:dp_i"].map((key, index) => {
  const { platform, original_id, title } = sampleProblem(key);
  return { position: index + 1, platform, original_id, title, notes: "先写清状态和转移方向。" };
});
const teamExercises = [
  { teamId: 1, userId: 4, key: "luogu:P2678", offset: 1, notes: "带一个最小距离为零的测试例。", solved: false },
  { teamId: 1, userId: 5, key: "luogu:P4017", offset: 3, notes: "解释为何只统计出度为零的节点。", solved: true },
  { teamId: 2, userId: 1, key: "atcoder:dp_i", offset: 2, notes: "写出两种相反更新方向的差异。", solved: false },
] as const;
for (const exercise of teamExercises) {
  const problem = sampleProblem(exercise.key);
  assignmentRows.push({ id: nextId(assignmentRows), team_id: exercise.teamId,
    assignee_id: exercise.userId, assignee_name: find(people, exercise.userId).display_name,
    platform: problem.platform, original_id: problem.original_id, title: problem.title, problem_id: problem.id,
    notes: exercise.notes, due_date: dateAt(exercise.offset), archived: false, version: 1,
    response: exercise.solved ? "accepted" : "pending", can_respond: false, solved: exercise.solved,
    first_ac_at: exercise.solved ? timestamp(dateAt(-1)) : null,
    first_ac_source: exercise.solved ? "manual" : null, deadline_state: "scheduled",
    created_at: now(), updated_at: now() });
}
const sharedTopics: SharedTopicDetail[] = [
  { id: 1, team_id: 1, title: "团队热身题单", description: "两道题，巩固前缀和与简单数学。", archived: false, version: 1, created_at: now(), updated_at: now(), total_problems: sharedProblems.length, my_topic_id: null, problems: sharedProblems },
  { id: 2, team_id: 1, title: "图搜索练习", description: "从网格上的可达性过渡到非负权最短路。", archived: false, version: 1, created_at: now(), updated_at: now(), total_problems: searchProblems.length, my_topic_id: null, problems: searchProblems },
  { id: 3, team_id: 2, title: "序列和图上的状态", description: "对照字符串、图和概率三种状态定义。", archived: false, version: 1, created_at: now(), updated_at: now(), total_problems: dpProblems.length, my_topic_id: null, problems: dpProblems },
];
const sharedReviews: SharedReviewDetail[] = [
  { id: 1, team_id: 1, title: "模拟赛回顾", platform: "codeforces", contest_ref: "1352", held_on: dateAt(-4), archived: false, version: 1, created_at: now(), updated_at: now(), author_name: people[0]!.display_name, is_author: true, can_archive: true, total_problems: sharedProblems.length, summary: "控制读题时间，先拿稳基础题。", lessons: "开赛前准备边界样例。", next_steps: "用训练计划安排补题。", problems: sharedProblems },
  { id: 2, team_id: 2, title: "状态设计讨论记录", platform: "atcoder", contest_ref: "dp", held_on: dateAt(-4), archived: false, version: 1, created_at: now(), updated_at: now(), author_name: people[3]!.display_name, is_author: false, can_archive: false, total_problems: dpProblems.length, summary: "先写清状态为什么足够描述过去，再写转移。", lessons: "对状态表的每一列解释它代表什么。", next_steps: "把求最长路径从递归写法改为拓扑序。", problems: dpProblems },
  { id: 3, team_id: 1, title: "网格搜索热身复盘", platform: "luogu", contest_ref: "", held_on: dateAt(-14), archived: true, version: 2, created_at: timestamp(dateAt(-14)), updated_at: timestamp(dateAt(-12)), author_name: people[0]!.display_name, is_author: true, can_archive: true, total_problems: searchProblems.length, summary: "把从边界倒推和从起点扩展放在一起比较。", lessons: "入队时就标记已访问，防止重复扩展。", next_steps: "把无权路径的搜索推广到带权图。", problems: searchProblems },
];
const cheers = [
  { id: 2, teamId: 1, actor: people[2]!.display_name, target: people[4]!.display_name, action: "cheer", created_at: timestamp(dateAt(-1), "21:08") },
  { id: 1, teamId: 2, actor: people[3]!.display_name, target: people[0]!.display_name, action: "cheer", created_at: timestamp(dateAt(-1), "20:41") },
];
const teamEvents: (TeamEvent & { teamId: number })[] = [
  { id: 5, teamId: 1, actor_id: 5, subject_user_id: 5, action: "task_accept", team_version: 1, created_at: timestamp(dateAt(-1)) },
  { id: 4, teamId: 1, actor_id: 1, subject_user_id: 5, action: "task_create", team_version: 1, created_at: timestamp(dateAt(-2)) },
  { id: 3, teamId: 2, actor_id: 4, subject_user_id: null, action: "topic_publish", team_version: 1, created_at: timestamp(dateAt(-3)) },
  { id: 2, teamId: 2, actor_id: 4, subject_user_id: null, action: "review_publish", team_version: 1, created_at: timestamp(dateAt(-4)) },
  { id: 1, teamId: 1, actor_id: 1, subject_user_id: 2, action: "admin_grant", team_version: 1, created_at: timestamp(dateAt(-13)) },
];
const responses: Record<string, string> = { accept: "accepted", decline: "declined", withdraw: "withdrawn" };

export function teamRequest(path: string[], query: URLSearchParams, method: string, body: Draft, user: User): PreviewResult | undefined {
  const [root, id, sub, item, action] = path;
  if (root !== "teams") return;
  const role = (team: TeamDetail) => team.members.find((member) => member.user_id === user.id)?.role ?? "member";
  const view = (team: TeamDetail) => ({ ...team, role: role(team), member_count: team.members.length });
  if (id === "join") return unavailable("可创建小队。邀请码和加入其他小队暂不可用。");
  if (!id && method === "POST") {
    const owner: TeamMember = { user_id: user.id, username: user.username, display_name: user.display_name, role: "owner", joined_at: now() };
    const team: TeamDetail = { id: nextId(teams), title: str(body.title), description: str(body.description), archived: false, version: 1, created_at: now(), updated_at: now(), role: "owner", member_count: 1, members: [owner], invitation: { active: false, expires_at: null, next_create_at: 0 } };
    teams.unshift(team);
    return ok(view(team));
  }
  if (!id) return page(teams.filter((row) => row.members.some((member) => member.user_id === user.id)
    && search(query, row.title) && statusMatches(row.archived, query)).map(view), query);
  const team = find(teams, id);
  if (!team.members.some((member) => member.user_id === user.id)) throw new ApiError("仅队内成员可查看此团队。", 403);
  if (!sub && method === "PUT") return ok(view(change(team, { title: str(body.title), description: str(body.description), archived: body.archived === true })));
  if (!sub) return ok(view(team));
  if (sub === "events") return page(teamEvents.filter((entry) => entry.teamId === team.id), query);
  if (sub === "activity") {
    if (method === "POST") {
      const target = find(people, Number(body.user_id));
      if (target.id === user.id || !team.members.some((member) => member.user_id === target.id)) {
        throw new ApiError("请选择一名队友。", 400);
      }
      cheers.unshift({ id: nextId(cheers), teamId: team.id, action: "cheer", actor: user.display_name, target: target.display_name, created_at: now() });
    }
    const checked = team.members.filter((member) => checkedInMembers.has(member.user_id));
    const entries = [
      ...cheers.filter((entry) => entry.teamId === team.id),
      ...checked.map((member) => ({ id: -member.user_id, actor: member.display_name, target: "",
        action: "checkin", created_at: checkedInMembers.get(member.user_id)! })),
    ].sort((a, b) => b.created_at - a.created_at);
    return ok({ day: dateAt(), checked_in: checkedInMembers.has(user.id), checked_member_ids: checked.map((member) => member.user_id), entries });
  }
  if (sub === "assignments") {
    const owner = role(team) === "owner";
    const rows = assignmentRows.filter((row) => row.team_id === team.id && (owner || row.assignee_id === user.id));
    if (method === "POST" && !item) {
      const assignee = find(people, Number(body.assignee_id));
      if (!owner || !team.members.some((member) => member.user_id === assignee.id)) throw new ApiError("请选择本队的接收成员。", 400);
      const problem = find(problems, Number(body.problem_id));
      const row: TeamAssignment = { id: nextId(assignmentRows), team_id: team.id, assignee_id: assignee.id,
        assignee_name: assignee.display_name, platform: problem.platform, original_id: problem.original_id,
        title: problem.title, notes: str(body.notes), due_date: str(body.due_date) || null, archived: false,
        version: 1, response: "pending", can_respond: false, problem_id: problem.id, solved: null,
        first_ac_at: null, first_ac_source: null, deadline_state: null, created_at: now(), updated_at: now() };
      assignmentRows.unshift(row);
      return ok(row);
    }
    if (item && method !== "GET") {
      const row = find(rows, item);
      if (action === "response") {
        const response = responses[str(body.action)];
        if (row.assignee_id !== user.id || !response || (response === "accepted" && body.consent !== true)) {
          throw new ApiError("仅接收成员可确认或撤回共享。", 400);
        }
        return ok(change(row, { response }));
      }
      if (!owner) throw new ApiError("仅队长可归档队内任务。", 403);
      return ok(change(row, { archived: Boolean(body.archived) }));
    }
    return page(rows.filter((row) => statusMatches(row.archived, query)).map((row) => {
      const canRespond = row.assignee_id === user.id;
      if (row.response !== "accepted") return { ...row, can_respond: canRespond, solved: null, first_ac_at: null, first_ac_source: null };
      if (!canRespond) return { ...row, can_respond: false };
      const ac = records.filter((record) => record.problem_id === row.problem_id && record.verdict === "AC").at(-1);
      return { ...row, can_respond: true, solved: Boolean(ac), first_ac_at: ac?.submitted_at ?? null, first_ac_source: ac?.source ?? null };
    }), query);
  }
  if (sub === "topics" || sub === "reviews") {
    const rows = (sub === "topics" ? sharedTopics : sharedReviews).filter((row) => row.team_id === team.id);
    if (method !== "GET") return unavailable("可以查看已共享内容，暂无法发布新的共享内容。");
    return item ? ok(find(rows, item)) : page(rows.filter((row) => statusMatches(row.archived, query) && search(query, row.title)), query);
  }
  return unavailable("团队成员与邀请暂不可修改。");
}
