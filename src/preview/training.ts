import { ApiError, type ContestReview, type ReviewAnalysis, type TrainingTask } from "../api/client";
import type { PlanDraft, PlanPreview } from "../api/training-planner";
import { attemptsWithin, dateAt, now, problems, records, sampleProblem, timestamp, timezone, verdictCounts } from "./data";
import { change, find, nextId, ok, page, search, str, unavailable, type Draft, type PreviewResult } from "./helpers";
import catalog from "./catalog.json";

const ids = (...keys: string[]) => keys.map((key) => sampleProblem(key).id);

const topics = [
  { id: 1, title: "动态规划起步", description: "从状态定义和转移式开始", archived: false, version: 1, created_at: now(), updated_at: now(), problemIds: [4, 5, 8] },
  { id: 2, title: "短路径练习", description: "用堆优化 Dijkstra", archived: false, version: 1, created_at: now(), updated_at: now(), problemIds: [6] },
  { id: 3, title: "二分与前缀和", description: "对比计数、查找与二分答案", archived: false, version: 1, created_at: now(), updated_at: now(), problemIds: [2, 9, 13, 14] },
  { id: 4, title: "背包状态设计", description: "分别用重量和价值设计状态", archived: false, version: 1, created_at: now(), updated_at: now(), problemIds: [8, 19] },
  { id: 5, title: "编程入门热身", description: "检查输入输出和格式控制", archived: true, version: 1, created_at: now(), updated_at: now(), problemIds: [20, 21, 22] },
  { id: 6, title: "二分答案进阶", description: "砍树、跳石头与区间判定，从判断能否做到开始。", archived: false, version: 1, created_at: now(), updated_at: now(), problemIds: ids("luogu:P2249", "luogu:P1873", "luogu:P2678", "luogu:P1083") },
  { id: 7, title: "网格 BFS 与最短路", description: "从无权网格过渡到带时间限制和边权的图。", archived: false, version: 1, created_at: now(), updated_at: now(), problemIds: ids("luogu:P1443", "luogu:P1135", "luogu:P2895", "luogu:P4779", "luogu:P4568") },
  { id: 8, title: "拓扑序与路径计数", description: "在有向无环图中做依赖调度、计数和最长路。", archived: false, version: 1, created_at: now(), updated_at: now(), problemIds: ids("luogu:P1113", "luogu:P4017", "atcoder:dp_g") },
  { id: 9, title: "队列与表达式", description: "用栈计算表达式，用队列模拟缓存。", archived: false, version: 1, created_at: now(), updated_at: now(), problemIds: ids("luogu:P1449", "luogu:P1540") },
  { id: 10, title: "并查集与离散化", description: "区分连通关系和相等约束，先处理可以合并的条件。", archived: false, version: 1, created_at: now(), updated_at: now(), problemIds: ids("luogu:P1551", "luogu:P1955") },
  { id: 11, title: "CF 构造专项", description: "对照枚举、计数和排列构造。", archived: false, version: 1, created_at: now(), updated_at: now(), problemIds: ids("codeforces:1352E", "codeforces:1352F", "codeforces:1352G") },
];
export const reviews: ContestReview[] = [
  { id: 1, title: "练习赛复盘", platform: "codeforces", contest_ref: "1352", held_on: dateAt(-2), summary: "A 题先枚举数位，B 题注意奇偶性。", lessons: "提交前构造最小值和边界用例。", next_steps: "重新计时做一轮。", archived: false, version: 1, created_at: now(), updated_at: now(), problems: [reviewProblem(3), reviewProblem(7)] },
  { id: 2, title: "树状数组与区间查询", platform: "luogu", contest_ref: "", held_on: dateAt(-4), summary: "第一次查询把闭区间写成了开区间。", lessons: "区间和应为 prefix(r) − prefix(l − 1)。", next_steps: "手算单点查询和从第一个元素开始的区间。", archived: false, version: 1, created_at: now(), updated_at: now(), problems: [reviewProblem(2), reviewProblem(13)] },
  { id: 3, title: "动态规划练习", platform: "atcoder", contest_ref: "dp", held_on: dateAt(-5), summary: "状态设计有两种方向，选择与数据范围匹配的一维状态。", lessons: "先用两个物品的小样例检查更新顺序。", next_steps: "对同一份样例分别推导两种背包。", archived: false, version: 1, created_at: now(), updated_at: now(), problems: [reviewProblem(8), reviewProblem(19)] },
  { id: 4, title: "二分答案计时练习", platform: "luogu", contest_ref: "", held_on: dateAt(-21), summary: "查找题两次提交后通过。砍树在加上整数范围检查后补过，跳石头仍待补题。", lessons: "写出判定的单调方向，再决定更新左右边界。", next_steps: "下次限时 30 分钟重写跳石头的判定。", archived: false, version: 1, created_at: now(), updated_at: now(), problems: [
    reviewProblem(sampleProblem("luogu:P2249").id, "重复值时找第一个位置。"),
    reviewProblem(sampleProblem("luogu:P1873").id, "区间长度与总木材量用 64 位类型。"),
    reviewProblem(sampleProblem("luogu:P2678").id, "固定终点不能移除。"),
  ] },
  { id: 5, title: "拓扑序与路径计数", platform: "luogu", contest_ref: "", held_on: dateAt(-10), summary: "食物链计数通过，任务依赖仍有多前置节点的错误。", lessons: "前置任务应取最大完成时间，路径方案则求和。", next_steps: "加一个菱形依赖案例。", archived: false, version: 1, created_at: now(), updated_at: now(), problems: ids("luogu:P1551", "luogu:P1113", "luogu:P4017").map((id) => reviewProblem(id)) },
  { id: 6, title: "网格搜索计时复盘", platform: "luogu", contest_ref: "", held_on: dateAt(-14), summary: "马的遍历和电梯最短路已完成，陨石题的危险时间判断仍需修正。", lessons: "区分访问时间与障碍物出现时间。", next_steps: "分别测试起点已危险、永远安全和刚好同时抵达。", archived: false, version: 1, created_at: now(), updated_at: now(), problems: ids("luogu:P1443", "luogu:P1135", "luogu:P2895").map((id) => reviewProblem(id)) },
  { id: 7, title: "排序热身总结", platform: "luogu", contest_ref: "", held_on: dateAt(-24), summary: "排序和去重题均已补过。", lessons: "优先保证排序边界正确，能使用标准库时明确复杂度。", next_steps: "在后续专题中练习排序后的二分查找。", archived: true, version: 1, created_at: now(), updated_at: now(), problems: ids("luogu:P1177", "luogu:P1059").map((id) => reviewProblem(id)) },
];

export function addTask(problemId: number, due: string | null, notes = ""): TrainingTask {
  const problem = find(problems, problemId);
  const existing = tasks.find((task) => task.problem_id === problemId);
  if (existing) return existing;
  const row: TrainingTask = {
    id: nextId(tasks), problem_id: problemId, key: problem.key, title: problem.title,
    notes, due_date: due, archived: false, version: 1, created_at: now(), updated_at: now(),
    status: "open", deadline_state: null, solved: false, first_ac_at: null, observed_at: null,
  };
  tasks.unshift(row);
  return row;
}

const tasks: TrainingTask[] = [];
addTask(2, dateAt(), "先写出 lowbit，再验证区间求和。");
addTask(4, dateAt(), "先手画状态转移，再写代码。");
addTask(6, dateAt(1), "重点检查距离类型和过时队列元素。");
addTask(5, dateAt(-1), "练习组合计数。");
addTask(9, dateAt(-3), "比较排序后二分查找与哈希计数。");
addTask(13, dateAt(2), "写一个差分判定函数，验证第一笔失败的申请。");
addTask(16, dateAt(4), "模拟双指针，考虑两端提前相遇。");
addTask(19, dateAt(6), "把状态改为同等价值所需的最小重量。");
addTask(22, null, "先复习整数输入、输出和类型上限。");

const extraPlans = [
  ["luogu:P2678", 0, "把最后一段到终点的距离单独核对。"],
  ["atcoder:dp_i", 0, "画出三次抛硬币的概率表后再写滚动数组。"],
  ["atcoder:dp_g", 0, "提交后复查同一条边是否重复松弛。"],
  ["luogu:P3397", 1, "画 3×3 棋盘验证矩形的四个角。"],
  ["luogu:P1113", 1, "整理拓扑序和最长完成时间的关系。"],
  ["luogu:P2895", 2, "将所有永久安全格子的判断用小样例手算。"],
  ["codeforces:1352F", 3, "分别检查没有 00、没有 11、只有相异对的情况。"],
  ["luogu:P1955", 4, "把并查集建在离散化后的索引上。"],
  ["luogu:P4568", 6, "先确认分层图的节点数和边数上界。"],
  ["atcoder:dp_k", null, "用 1、2、3 枚石子推导必胜表。"],
  ["codeforces:1352G", null, "先整理小规模构造，再决定排列分段。"],
  ["luogu:P2249", -4, "已经对过重复值和缺失值。", true],
  ["luogu:P1059", -7, "排序去重专题已完成，归档后仍可回看做题笔记。", true],
  ["luogu:P1873", -2, "检查整型溢出并保留最后一次通过。"],
  ["luogu:P4017", -6, "复查终点的条件：只累加出度为 0 的点。"],
] as const;
for (const [key, offset, notes, archived] of extraPlans) {
  const plan = addTask(sampleProblem(key).id, offset === null ? null : dateAt(offset), notes);
  if (archived) plan.archived = true;
}

function taskView(row: TrainingTask): TrainingTask {
  const solved = find(problems, row.problem_id).solved;
  const due = row.due_date;
  return {
    ...row, solved, status: row.archived ? "archived" : solved ? "solved" : "open",
    deadline_state: due ? due < dateAt() ? "overdue" : due === dateAt() ? "today" : "scheduled" : null,
    first_ac_at: solved ? records.filter((r) => r.problem_id === row.problem_id && r.verdict === "AC").at(-1)?.submitted_at ?? null : null,
  };
}

function reviewProblem(id: number, notes = "") {
  const { platform, key, title } = find(problems, id);
  return { problem_id: id, platform, key, title, notes };
}

function resolveProblem(entry: Draft) {
  if (Number(entry.problem_id) > 0) return find(problems, Number(entry.problem_id));
  const platform = str(entry.platform);
  const original_id = str(entry.original_id);
  if (!platform || !original_id) throw new ApiError("请填写平台和题号。", 422);
  const key = `${platform}:${original_id}`;
  const existing = problems.find((row) => row.key === key);
  if (existing) return existing;
  const row = { id: nextId(problems), platform, original_id, key, title: str(entry.title) || original_id, difficulty: null, tags: "", notes: "", solved: false };
  problems.push(row);
  return row;
}

function topicView(topic: (typeof topics)[number]) {
  const references = topic.problemIds.map((id) => {
    const task = tasks.find((row) => row.problem_id === id);
    const firstAc = records.filter((r) => r.problem_id === id && r.verdict === "AC").at(-1);
    return { ...reviewProblem(id), solved: find(problems, id).solved, first_ac_at: firstAc?.submitted_at ?? null, plan_id: task?.id ?? null, plan_archived: task?.archived ?? null };
  });
  const { problemIds: _, ...summary } = topic;
  return { ...summary, problems: references, total_problems: references.length, solved_problems: references.filter((r) => r.solved).length, as_of: now() };
}

export function storeReview(body: Draft, id?: string) {
  const row = id ? find(reviews, id) : {
    id: nextId(reviews), created_at: now(), updated_at: now(), version: 0, problems: [],
  };
  const fields = Object.fromEntries(["title", "platform", "contest_ref", "held_on", "summary", "lessons", "next_steps"].map((key) => [key, str(body[key])]));
  const result = { ...row, ...fields, version: row.version + 1, updated_at: now(), archived: body.archived === true } as ContestReview;
  if (Array.isArray(body.problems)) {
    result.problems = body.problems.map((entry: Draft) => reviewProblem(resolveProblem(entry).id, str(entry.notes)));
  }
  if (id) Object.assign(row, result);
  else reviews.unshift(result);
  return result;
}

function reviewAnalysis(review: ContestReview, query: URLSearchParams): ReviewAnalysis {
  const started_at = Number(query.get("started_at") ?? timestamp(review.held_on, "00:00"));
  const ended_at = Number(query.get("ended_at") ?? timestamp(review.held_on, "23:59:59"));
  if (!Number.isFinite(started_at) || !Number.isFinite(ended_at) || started_at <= 0
    || ended_at < started_at || ended_at - started_at >= 7 * 86400) {
    throw new ApiError("请选择不超过 7 天的有效分析时段。", 422);
  }
  const as_of = now();
  const effective_end = Math.min(ended_at, as_of);
  const summary: ReviewAnalysis["summary"] = {
    selected_problems: review.problems.length, attempted_problems: 0, ac_problems: 0,
    unattempted_problems: 0, attempted_without_ac: 0, submission_count: 0, ac_submission_count: 0,
    manual_count: 0, codeforces_count: 0, other_source_count: 0,
  };
  const analyzed = review.problems.map((problem, position) => {
    const attempts = attemptsWithin(problem.problem_id, started_at, effective_end);
    const verdicts = verdictCounts(attempts);
    const firstAc = attempts.filter((row) => row.verdict === "AC").at(-1);
    const lifetimeAc = records.filter((row) => row.problem_id === problem.problem_id && row.verdict === "AC").at(-1);
    const manual_count = attempts.filter((row) => row.source === "manual").length;
    const codeforces_count = attempts.filter((row) => row.source === "codeforces").length;
    const other_source_count = attempts.length - manual_count - codeforces_count;
    summary.attempted_problems += Number(attempts.length > 0);
    summary.ac_problems += Number(Boolean(firstAc));
    summary.unattempted_problems += Number(attempts.length === 0);
    summary.attempted_without_ac += Number(attempts.length > 0 && !firstAc);
    summary.submission_count += attempts.length;
    summary.ac_submission_count += verdicts.AC || 0;
    summary.manual_count += manual_count;
    summary.codeforces_count += codeforces_count;
    summary.other_source_count += other_source_count;
    return {
      ...problem, original_id: find(problems, problem.problem_id).original_id, position: position + 1,
      attempt_count: attempts.length, verdicts, manual_count, codeforces_count, other_source_count,
      first_ac_at: firstAc?.submitted_at ?? null, first_ac_source: firstAc?.source ?? null,
      first_ac_elapsed_seconds: firstAc ? firstAc.submitted_at - started_at : null,
      prior_first_ac_at: lifetimeAc && lifetimeAc.submitted_at < started_at ? lifetimeAc.submitted_at : null,
      post_window_first_ac_at: lifetimeAc && lifetimeAc.submitted_at > effective_end ? lifetimeAc.submitted_at : null,
    };
  });
  return { review_id: review.id, review_version: review.version, title: review.title, held_on: review.held_on,
    started_at, ended_at, effective_end, as_of, timezone, basis: "站内提交记录", summary, problems: analyzed };
}

function batchPlan(body: PlanDraft): { preview: PlanPreview; keys: { platform: string; original_id: string; title: string; key: string }[] } {
  const preset = body.kind === "preset" ? catalog.find((row) => row.id === body.preset_id) : undefined;
  const topic = body.kind === "topic" ? find(topics, body.topic_id) : undefined;
  const selected = body.selection ? new Set(body.selection) : null;
  const entries = preset ? preset.problems.map((p) => ({ ...p, platform: preset.platform }))
    : topic ? topic.problemIds.map((id) => find(problems, id))
      : (body.problem_entries || []).map((entry) => {
        const existing = problems.find((p) => p.platform === entry.platform && p.original_id === entry.original_id);
        return { platform: entry.platform, original_id: entry.original_id, title: existing?.title || entry.title || entry.original_id };
      });
  const keys = entries.map((entry) => ({ ...entry, key: `${entry.platform}:${entry.original_id}` }));
  if (!keys.length) throw new ApiError("请先选择要安排的题目。", 422);
  const schedule = body.schedule;
  let scheduled = 0, created = 0, updated = 0;
  const rows = keys.map(({ title, key }) => {
    const existing = tasks.find((task) => task.key === key);
    const row = { key, title, due_date: existing?.due_date ?? null, state: "collect" };
    if (selected && !selected.has(key)) return { ...row, state: "unselected" };
    if (!schedule) return row;
    if (problems.find((problem) => problem.key === key)?.solved) return { ...row, state: "solved" };
    if (existing?.archived) return { ...row, state: "archived" };
    if (existing?.due_date && body.existing_dates !== "replace") return { ...row, state: "dated" };
    const count = Math.max(1, schedule.count);
    const slot = Math.floor(scheduled / count);
    const offset = slot * schedule.days + Math.floor((scheduled % count) * schedule.days / count);
    const planned = schedule.training_dates
      ? schedule.training_dates[slot]
      : new Date(Date.parse(schedule.start_date + "T00:00:00Z") + offset * 86400000).toISOString().slice(0, 10);
    if (!planned) throw new ApiError("选择的训练日期不足，请增加日期或每天题数。", 422);
    scheduled++;
    if (existing) updated++;
    else created++;
    if (existing?.due_date) {
      return { ...row, state: "reschedule", due_date: planned, previous_due_date: existing.due_date };
    }
    return { ...row, state: "schedule", due_date: planned };
  });
  return { keys, preview: {
    title: body.title || topic?.title || preset?.title || "快速排题",
    topic_id: topic?.id ?? null, preview_token: "browser-preview",
    scheduled, created_tasks: created, updated_tasks: updated,
    rows,
  } };
}

export function training(path: string[], query: URLSearchParams, method: string, body: Draft): PreviewResult | undefined {
  const [root, id, sub, detail, action] = path;
  if (root === "training-presets") return ok(catalog.map((row) => ({ ...row, problem_count: row.problems.length, my_topic_id: topics.find((topic) => topic.title === row.title)?.id ?? null })));
  if (root === "training-batches") {
    const { preview, keys } = batchPlan(body as unknown as PlanDraft);
    if (id === "preview") return ok(preview);
    const problemIds = keys.map(({ key, platform, original_id, title }) => {
      const found = problems.find((problem) => problem.key === key);
      if (found) return found.id;
      const created = { id: nextId(problems), key, platform, original_id, title, difficulty: null, tags: "", notes: "", solved: false };
      problems.push(created);
      return created.id;
    });
    const existing = topics.find((row) => row.id === preview.topic_id || row.title === preview.title);
    const topic = existing || { id: nextId(topics), title: preview.title, description: "", archived: false, version: 1, created_at: now(), updated_at: now(), problemIds };
    if (!existing) topics.unshift(topic);
    if (body.schedule) preview.rows.forEach((row, index) => {
      if (!row.due_date || !["schedule", "reschedule"].includes(row.state)) return;
      const task = addTask(problemIds[index]!, row.due_date);
      if (task.due_date !== row.due_date) change(task, { due_date: row.due_date });
    });
    return ok({ ...preview, topic_id: topic.id, arranged: Boolean(body.schedule), focus_day: preview.rows.find((row) => ["schedule", "reschedule"].includes(row.state))?.due_date, replayed: false });
  }
  if (root === "training-tasks") {
    if (method === "POST") return ok(taskView(addTask(Number(body.problem_id), str(body.due_date) || null, str(body.notes))));
    if (method === "PUT") return ok(taskView(change(find(tasks, id), { due_date: str(body.due_date) || null, notes: str(body.notes), archived: body.archived === true })));
    const topicId = query.get("topic_id");
    const topic = topicId ? topics.find((row) => row.id === Number(topicId)) : undefined;
    const rows = tasks.map(taskView).filter((row) => !topic || topic.problemIds.includes(row.problem_id));
    if (id === "calendar") {
      const month = query.get("month") || dateAt().slice(0, 7);
      const days = [...new Set(rows.map((row) => row.due_date))].filter((day): day is string => Boolean(day?.startsWith(month))).map((day) => {
        const items = rows.filter((row) => row.due_date === day);
        return { day, total: items.length, open: items.filter((row) => row.status === "open").length, solved: items.filter((row) => row.status === "solved").length, archived: items.filter((row) => row.archived).length };
      });
      return ok({ month, today: dateAt(), timezone, topic: topic ? { id: topic.id, title: topic.title } : null, days });
    }
    return page(rows.filter((row) => {
      const status = query.get("status");
      const when = query.get("when");
      const day = query.get("day");
      return search(query, row.title, row.key, row.notes)
        && (!status || status === "all" || status === row.status)
        && (!day || row.due_date === day)
        && (when !== "overdue" || row.deadline_state === "overdue")
        && (when !== "unscheduled" || !row.due_date)
        && (when !== "week" || (!!row.due_date && row.due_date >= dateAt() && row.due_date <= dateAt(6)));
    }), query);
  }
  if (root === "problems" && sub === "training-context") {
    const task = tasks.find((row) => row.problem_id === Number(id));
    return ok({ problem: find(problems, id), task: task ? taskView(task) : null });
  }
  if (root === "training" && id === "recovery") {
    return page(problems.filter((p) => !p.solved && (!query.get("platform") || query.get("platform") === p.platform) && search(query, p.title, p.key))
      .flatMap((p) => {
        const latest = records.find((record) => record.problem_id === p.id);
        if (!latest) return [];
        const task = tasks.find((row) => row.problem_id === p.id);
        return [{ problem_id: p.id, key: p.key, platform: p.platform, title: p.title, notes: p.notes, attempt_count: records.filter((r) => r.problem_id === p.id).length, last_verdict: latest.verdict, last_submitted_at: latest.submitted_at, last_source: latest.source, last_external_verdict: latest.external_verdict, plan_id: task?.id ?? null, plan_archived: task?.archived ?? null }];
      }), query);
  }
  if (root === "training" && id === "clear-preview") {
    const includeArchived = query.get("include_archived") === "true";
    const selectedTopics = topics.filter((topic) => includeArchived || !topic.archived);
    return ok({ tasks: tasks.filter((task) => includeArchived || !task.archived).length,
      topics: selectedTopics.length, rounds: rounds.filter((round) => selectedTopics.some((topic) => topic.id === round.topic_id)).length,
      topic_problems: selectedTopics.reduce((sum, topic) => sum + topic.problemIds.length, 0), preview_token: "browser-preview" });
  }
  if (root === "training" && id === "clear") {
    for (const rows of [tasks, topics]) {
      for (let i = rows.length - 1; i >= 0; i--) {
        if (body.include_archived || !rows[i]!.archived) rows.splice(i, 1);
      }
    }
    for (let i = rounds.length - 1; i >= 0; i--) {
      if (!topics.some((topic) => topic.id === rounds[i]!.topic_id)) rounds.splice(i, 1);
    }
    return ok(null);
  }
  if (root === "training-topics") {
    if (sub === "rounds") return topicRounds(id, detail, action, query, method, body);
    if (method === "POST" || method === "PUT") {
      const topic = id ? find(topics, id) : { id: nextId(topics), created_at: now(), updated_at: now(), version: 0, title: "", description: "", archived: false, problemIds: [] };
      change(topic, { title: str(body.title), description: str(body.description), archived: body.archived === true,
        problemIds: Array.isArray(body.problems) ? body.problems.map((entry: Draft) => resolveProblem(entry).id) : topic.problemIds });
      if (!id) topics.unshift(topic);
      return ok(topicView(topic));
    }
    return id ? ok(topicView(find(topics, id))) : page(topics.map(topicView).filter((row) => search(query, row.title) && statusMatches(row.archived, query)), query);
  }
  if (root === "contest-reviews") {
    if (sub === "official-contest" && method === "GET") {
      const review = find(reviews, id);
      return ok({ review_id: review.id, version: review.version, updated_at: review.updated_at, archived: review.archived, official_contest: null });
    }
    if (sub === "analysis") return ok(reviewAnalysis(find(reviews, id), query));
    if (sub) return unavailable("当前无法读取平台赛程。可在比赛日历打开平台官网。");
    if (method !== "GET") return ok(storeReview(body, id));
    if (id) return ok(find(reviews, id));
    const platform = query.get("platform");
    return page(reviews.filter((row) => (!platform || platform === "all" || row.platform === platform)
      && search(query, row.title, row.summary) && statusMatches(row.archived, query)), query);
  }
}

export function statusMatches(archived: boolean, query: URLSearchParams) {
  const status = query.get("status");
  return status === "archived" ? archived : status === "active" ? !archived : true;
}

const rounds: { id: number; topic_id: number; sequence: number; title: string; description: string; status: string; started_at: number; closed_at: number | null; version: number }[] = [
  { id: 1, topic_id: 1, sequence: 1, title: "基础状态第一轮", description: "熟悉状态定义。", status: "active", started_at: timestamp(dateAt(-1)), closed_at: null, version: 1 },
  { id: 2, topic_id: 6, sequence: 1, title: "二分判定限时轮", description: "先完成查找，再处理二分答案。", status: "finished", started_at: timestamp(dateAt(-21)), closed_at: timestamp(dateAt(-21), "21:00"), version: 2 },
  { id: 3, topic_id: 6, sequence: 2, title: "跳石头补题轮", description: "重新验证距离判定和最后一跳。", status: "active", started_at: timestamp(dateAt(-8), "18:00"), closed_at: null, version: 1 },
  { id: 4, topic_id: 7, sequence: 1, title: "搜索三题热身", description: "按最短步数的顺序逐层扩展。", status: "finished", started_at: timestamp(dateAt(-14)), closed_at: timestamp(dateAt(-14), "21:00"), version: 2 },
];

function topicRounds(id: string | undefined, detail: string | undefined, action: string | undefined, query: URLSearchParams, method: string, body: Draft) {
  const topic = find(topics, id);
  const list = rounds.filter((round) => round.topic_id === topic.id);
  const view = (round: (typeof rounds)[number]) => {
    const roundProblems = topic.problemIds.map((problemId, index) => {
      const attempts = attemptsWithin(problemId, round.started_at, round.closed_at ?? now());
      const firstAc = attempts.filter((entry) => entry.verdict === "AC").at(-1);
      return { position: index + 1, problem_id: problemId, ...find(problems, problemId), unavailable: false,
        solved: Boolean(firstAc), attempt_count: attempts.length, first_ac_at: firstAc?.submitted_at ?? null, first_ac_source: firstAc?.source ?? null };
    });
    return { ...round, total_problems: roundProblems.length, solved_problems: roundProblems.filter((problem) => problem.solved).length,
      attempt_count: roundProblems.reduce((sum, problem) => sum + problem.attempt_count, 0), as_of: now(), problems: roundProblems };
  };
  if (!detail && method === "GET") {
    const status = query.get("status");
    const filtered = list.filter((round) => status === "active" ? round.status === "active"
      : status === "closed" ? round.status !== "active" : true);
    const result = page(filtered.map(view), query);
    return { ...result, meta: { ...(result.meta as object), active_round_id: list.find((r) => r.status === "active")?.id ?? null, max_per_topic: 10, max_per_user: 30, as_of: now(), timezone } };
  }
  if (method === "POST" && !detail) {
    const row = { id: nextId(rounds), topic_id: topic.id, sequence: list.length + 1, title: str(body.title), description: str(body.description), status: "active", started_at: now(), closed_at: null, version: 1 };
    rounds.push(row);
    return ok(view(row));
  }
  const row = find(list, detail);
  if (method === "POST") Object.assign(row, { status: (body.action ?? action) === "cancel" ? "cancelled" : "finished", closed_at: now(), version: row.version + 1 });
  return ok(view(row));
}
