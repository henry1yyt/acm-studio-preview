import { ApiError, type ContestReview, type TrainingTask } from "../api/client";
import type { PlanDraft, PlanPreview } from "../api/training-planner";
import { dateAt, now, problems, records, timestamp, timezone } from "./data";
import { change, find, nextId, ok, page, search, str, unavailable, type Draft, type PreviewResult } from "./helpers";
import catalog from "./catalog.json";

const topics = [
  { id: 1, title: "动态规划起步", description: "从状态定义和转移式开始", archived: false, version: 1, created_at: now(), updated_at: now(), problemIds: [4, 5, 8] },
  { id: 2, title: "短路径练习", description: "用堆优化 Dijkstra", archived: false, version: 1, created_at: now(), updated_at: now(), problemIds: [6] },
];
export const reviews: ContestReview[] = [
  { id: 1, title: "练习赛复盘", platform: "codeforces", contest_ref: "1352", held_on: dateAt(-2), summary: "A 题先枚举数位，B 题注意奇偶性。", lessons: "提交前构造最小值和边界用例。", next_steps: "重新计时做一轮。", archived: false, version: 1, created_at: now(), updated_at: now(), problems: [reviewProblem(3), reviewProblem(7)] },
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
    return { ...reviewProblem(id), solved: find(problems, id).solved, first_ac_at: task ? taskView(task).first_ac_at : null, plan_id: task?.id ?? null, plan_archived: task?.archived ?? null };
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
    return ok({ tasks: tasks.length, topics: topics.length, rounds: 0, topic_problems: topics.reduce((sum, topic) => sum + topic.problemIds.length, 0), preview_token: "browser-preview" });
  }
  if (root === "training" && id === "clear") {
    for (const rows of [tasks, topics]) {
      for (let i = rows.length - 1; i >= 0; i--) {
        if (body.include_archived || !rows[i]!.archived) rows.splice(i, 1);
      }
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
    if (sub === "analysis") {
      const review = find(reviews, id);
      return ok({ review_id: review.id, review_version: review.version, title: review.title, held_on: review.held_on, started_at: timestamp(review.held_on), ended_at: timestamp(review.held_on, "21:00"), effective_end: now(), as_of: now(), timezone, basis: "示例统计",
        summary: { selected_problems: review.problems.length, attempted_problems: 0, ac_problems: 0, unattempted_problems: review.problems.length, attempted_without_ac: 0, submission_count: 0, ac_submission_count: 0, manual_count: 0, codeforces_count: 0, other_source_count: 0 },
        problems: review.problems.map((p, position) => ({ ...p, original_id: find(problems, p.problem_id).original_id, position: position + 1, attempt_count: 0, verdicts: {}, manual_count: 0, codeforces_count: 0, other_source_count: 0, first_ac_at: null, first_ac_source: null, first_ac_elapsed_seconds: null, prior_first_ac_at: null, post_window_first_ac_at: null })) });
    }
    if (sub) return unavailable("官方比赛联网查询仅展示入口。");
    return method !== "GET" ? ok(storeReview(body, id)) : id ? ok(find(reviews, id)) : page(reviews.filter((row) => search(query, row.title) && statusMatches(row.archived, query)), query);
  }
}

export function statusMatches(archived: boolean, query: URLSearchParams) {
  const status = query.get("status");
  return status === "archived" ? archived : status === "active" ? !archived : true;
}

const rounds: { id: number; topic_id: number; sequence: number; title: string; description: string; status: string; started_at: number; closed_at: number | null; version: number }[] = [
  { id: 1, topic_id: 1, sequence: 1, title: "基础状态第一轮", description: "熟悉状态定义。", status: "active", started_at: timestamp(dateAt(-1)), closed_at: null, version: 1 },
];

function topicRounds(id: string | undefined, detail: string | undefined, action: string | undefined, query: URLSearchParams, method: string, body: Draft) {
  const topic = find(topics, id);
  const list = rounds.filter((round) => round.topic_id === topic.id);
  const view = (round: (typeof rounds)[number]) => ({ ...round, total_problems: topic.problemIds.length, solved_problems: 0, attempt_count: 0, as_of: now(),
    problems: topic.problemIds.map((problemId, index) => ({ position: index + 1, problem_id: problemId, ...find(problems, problemId), unavailable: false, solved: false, attempt_count: 0, first_ac_at: null, first_ac_source: null })) });
  if (!detail && method === "GET") {
    const result = page(list.map(view), query);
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
