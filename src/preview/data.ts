import { beijingDate } from "../api/training-planner";
import type { PlatformAccount, Problem, StudioPost, TeamDetail, User } from "../api/client";
import type { Daily } from "../components/DailyProblem.types";
import { studioProfile, type HomeCopy, type HomeSection } from "../homeContent";
import catalog from "./catalog.json";
import { extraPractice } from "./practice-samples";
import { dijkstraSolution, earlierDailyPractice, fenwickSolution, fenwickStatement } from "./daily-practice";

export const timezone = "Asia/Shanghai";
export const now = () => Math.floor(Date.now() / 1000);
export function dateAt(offset = 0) {
  const today = Date.parse(beijingDate() + "T00:00:00Z");
  return new Date(today + offset * 86400000).toISOString().slice(0, 10);
}
export const timestamp = (day: string, time = "19:00") =>
  Date.parse(`${day}T${time.length === 5 ? `${time}:00` : time}+08:00`) / 1000;

export const people: User[] = [
  { id: 1, username: "member@example.invalid", display_name: "顾星河", role: "member", email_verified: true, public_profile: true, public_activity: true, is_development_account: true },
  { id: 2, username: "admin@example.invalid", display_name: "林知远", role: "admin", email_verified: true, public_profile: true, public_activity: true, is_development_account: true },
  { id: 3, username: "teammate@example.invalid", display_name: "许听澜", role: "member", public_profile: true, public_activity: true },
  { id: 4, username: "qinghe@example.invalid", display_name: "程清禾", role: "member", public_profile: true, public_activity: true },
  { id: 5, username: "wenzhou@example.invalid", display_name: "苏闻舟", role: "member", public_profile: true, public_activity: true },
  { id: 6, username: "chuan@example.invalid", display_name: "陈向川", role: "member", public_profile: true, public_activity: true },
];

export const checkedInMembers = new Map([
  [2, Math.min(now(), timestamp(dateAt(), "08:40"))],
  [3, Math.min(now(), timestamp(dateAt(), "09:05"))],
  [5, Math.min(now(), timestamp(dateAt(), "09:15"))],
]);

export const problems: Problem[] = ([
  ["luogu", "P1125", "[NOIP 2008 提高组] 笨小猴", "字符串, 数学", true],
  ["luogu", "P3374", "树状数组 1", "数据结构, 前缀和", false],
  ["codeforces", "1352A", "Sum of Round Numbers", "math, implementation", true],
  ["atcoder", "dp_a", "Frog 1", "动态规划", true],
  ["luogu", "P1044", "[NOIP 2003 普及组] 栈", "动态规划, 组合数学", false],
  ["luogu", "P4779", "单源最短路径（标准版）", "图论, 最短路", false],
  ["codeforces", "1352B", "Same Parity Summands", "math, constructive algorithms", true],
  ["atcoder", "dp_d", "Knapsack 1", "动态规划", false],
  ["luogu", "P1102", "A-B 数对", "二分, 哈希", true],
  ["luogu", "P1162", "填涂颜色", "搜索, 广度优先搜索", true],
  ["luogu", "P1255", "数楼梯", "动态规划, 高精度", true],
  ["luogu", "P1010", "幂次方", "递归, 二进制", true],
  ["luogu", "P1083", "借教室", "二分答案, 差分", false],
  ["luogu", "P1020", "导弹拦截", "动态规划, 二分", false],
  ["codeforces", "1352C", "K-th Not Divisible by n", "数学, 整除", true],
  ["codeforces", "1352D", "Alice, Bob and Candies", "模拟, 双指针", false],
  ["atcoder", "dp_b", "Frog 2", "动态规划", true],
  ["atcoder", "dp_c", "Vacation", "动态规划, 状态设计", false],
  ["atcoder", "dp_e", "Knapsack 2", "动态规划, 背包", false],
  ["nowcoder", "6dd1bc8539db4b7199f4972a5dc14bd2", "Hello Nowcoder", "输入输出", true],
  ["nowcoder", "5cd9598f28f74521805d2069ce4a108a", "小飞机", "字符串, 格式输出", true],
  ["nowcoder", "df9ee533ef9544bfa382203c812d9b55", "牛牛学说话之-整数", "输入输出", false],
] as const).map(([platform, original_id, title, tags, solved], i) => ({
  id: i + 1, key: `${platform}:${original_id}`, platform, original_id, title,
  tags, solved, difficulty: platform === "codeforces" ? 800 : null, notes: "",
}));

const baseProblemCount = problems.length;
for (const [platform, original_id, tags, notes, attempts] of extraPractice) {
  const entry = catalog.find((row) => row.platform === platform && row.problems.some((p) => p.original_id === original_id));
  const title = entry?.problems.find((p) => p.original_id === original_id)?.title;
  if (!title) throw new Error(`Missing preview catalog entry: ${platform}:${original_id}`);
  problems.push({
    id: problems.length + 1, key: `${platform}:${original_id}`, platform, original_id, title,
    tags, notes, solved: Boolean(attempts?.some(([, verdict]) => verdict === "AC")), difficulty: null,
  });
}

export function sampleProblem(key: string): Problem {
  const problem = problems.find((row) => row.key === key);
  if (!problem) throw new Error(`Missing preview problem: ${key}`);
  return problem;
}

const sampleAttempts: readonly (readonly [problemId: number, offset: number, verdict: string, hour?: string])[] = [
  [2, 0, "WA"], [8, -1, "TLE"], [1, -1, "AC"], [6, -2, "WA"],
  [9, -3, "AC"], [10, -4, "AC"], [11, -5, "AC"], [18, -6, "WA"],
  [12, -7, "AC"], [13, -8, "TLE"], [14, -9, "WA"], [16, -10, "WA"],
  [15, -11, "AC"], [1, -12, "WA"], [3, -12, "AC"], [22, -13, "WA"],
  [17, -14, "AC"], [7, -15, "AC"], [19, -15, "TLE"], [5, -16, "WA"],
  [4, -16, "AC"], [21, -18, "AC"], [20, -20, "AC"], [3, -22, "WA"],
  [17, -24, "WA"], [9, -25, "WA"], [20, -26, "WA"], [6, -27, "TLE"],
  ...extraPractice.flatMap(([, , , , attempts], index) =>
    (attempts || []).map(([offset, verdict, hour]) => [baseProblemCount + index + 1, offset, verdict, hour] as const),
  ),
];

type PreviewSubmission = {
  id: number; problem_id: number; title: string; key: string;
  verdict: string; submitted_at: number; source: string; external_verdict: string | null;
};

export const records = sampleAttempts.map<PreviewSubmission>(([problemId, offset, verdict, hour], index) => {
  const problem = problems[problemId - 1]!;
  return {
    id: sampleAttempts.length - index,
    problem_id: problem.id,
    title: problem.title,
    key: problem.key,
    verdict,
    submitted_at: Math.min(now(), timestamp(dateAt(offset), hour || "00:15")),
    source: problem.platform === "codeforces" ? "codeforces" : "manual",
    external_verdict: null,
  };
}).sort((a, b) => b.submitted_at - a.submitted_at || b.id - a.id);

export function attemptsWithin(problemId: number, start: number, end: number) {
  return records.filter((row) => row.problem_id === problemId && row.submitted_at >= start && row.submitted_at <= end);
}

export function verdictCounts(attempts: readonly PreviewSubmission[]) {
  const counts: Record<string, number> = {};
  for (const attempt of attempts) counts[attempt.verdict] = (counts[attempt.verdict] || 0) + 1;
  return counts;
}

export function sampleAccount(id: number, platform: string, handle: string): PlatformAccount {
  return {
    id, platform, handle, enabled: true, verified: true, binding_version: 1,
    binding_state: "verified", sync_ready: true, sync_supported: true,
    sync_attempt_supported: true, sync_reason: "站内记录",
    verified_at: timestamp(dateAt(-8)), verification_method: "profile",
    sync_status: "succeeded", history_complete: true, next_from: 1,
    atcoder_from_second: 0, sync_source: platform,
    sync_kind: platform === "luogu" ? "solved_snapshot" : "submissions",
    sync_scope: "public_submissions", last_sync_at: timestamp(dateAt(-1)),
    last_attempt_at: timestamp(dateAt(-1)), error: null,
  };
}

export const accounts: PlatformAccount[] = [
  { ...sampleAccount(1, "codeforces", "preview-handle"), sync_status: "failed",
    last_sync_at: timestamp(dateAt(-4), "19:55"), last_attempt_at: timestamp(dateAt(-1), "21:45"),
    error: "读取中断，可在同步历史中重试。" },
  { ...sampleAccount(2, "luogu", "900000001"), last_sync_at: timestamp(dateAt(-1), "21:45"), last_attempt_at: timestamp(dateAt(-1), "21:45") },
  { ...sampleAccount(3, "atcoder", "preview-coder"), enabled: false, sync_ready: false,
    last_sync_at: timestamp(dateAt(-4), "19:55"), last_attempt_at: timestamp(dateAt(-4), "19:55") },
  { ...sampleAccount(4, "nowcoder", "900000002"), sync_scope: "acm_practice" as const, verified: false,
    binding_state: "pending_verification" as const, sync_ready: false, history_complete: false,
    verified_at: null, last_sync_at: null, last_attempt_at: null, sync_status: "never" as const },
  { ...sampleAccount(5, "qoj", "preview-qoj"), enabled: false, verified: false,
    binding_state: "pending_verification" as const, sync_ready: false, sync_supported: false,
    sync_attempt_supported: false, sync_reason: "当前无法核对 QOJ 记录", history_complete: false,
    verified_at: null, last_sync_at: null, last_attempt_at: null, sync_status: "never" as const },
];

export const posts: StudioPost[] = [
  { id: 1, kind: "announcement", status: "published", title: "本周训练安排", body: "从二分与前缀和入手，每天安排一道基础题。周末在训练中心整理错题和复盘。", event_date: null, published_at: timestamp(dateAt(-1)), version: 1 },
  { id: 2, kind: "activity", status: "published", title: "周末算法交流", body: "带上一道有收获的题，和队友交流各自的解法。", event_date: dateAt(3), published_at: timestamp(dateAt(-1)), version: 1 },
  { id: 3, kind: "announcement", status: "published", title: "本月模拟赛回顾", body: "本月的复盘已整理到训练中心。可以先看「树状数组与区间查询」，再在日历里安排补题。", event_date: null, published_at: timestamp(dateAt(-4)), version: 1 },
  { id: 4, kind: "activity", status: "published", title: "新成员算法答疑", body: "从读入输出、排序和边界样例开始。欢迎带上之前没想通的练习题。", event_date: dateAt(6), published_at: timestamp(dateAt(-2)), version: 1 },
  { id: 5, kind: "announcement", status: "draft", title: "下周专题训练预告", body: "计划安排图的搜索与最短路。待讨论后发布。", event_date: null, published_at: null, version: 1 },
  { id: 6, kind: "announcement", status: "published", title: "二分答案专项开放", body: "训练计划已安排砍树与跳石头。先写判定函数，再在「二分答案计时练习」复盘里核对提交时段。", event_date: null, published_at: timestamp(dateAt(-8)), version: 1 },
  { id: 7, kind: "activity", status: "published", title: "网格搜索代码交流", body: "讲解从起点扩展和从边界扩展的区别。现场对照两种队列写法。", event_date: dateAt(11), published_at: timestamp(dateAt(-3)), version: 1 },
  { id: 8, kind: "announcement", status: "archived", title: "上月排序练习说明", body: "排序热身已结束。可在训练中心的归档计划里回顾相关练习。", event_date: null, published_at: timestamp(dateAt(-25)), version: 2 },
];

type HomeDraft = HomeCopy & { id: number; version: number; status: string };
export const home: Partial<Record<HomeSection, HomeDraft>> = {
  about: { id: 1, ...studioProfile.about, published_at: timestamp(dateAt(-3)), status: "published", version: 1 },
  contact: { id: 2, ...studioProfile.contact, published_at: timestamp(dateAt(-3)), status: "published", version: 1 },
  guest_training: { id: 3, title: "进入训练空间", body: "进入训练区后，可查看每日一题与历史题解、安排专题训练、整理提交记录并回顾比赛。", published_at: timestamp(dateAt(-3)), status: "published", version: 1 },
  member_training: { id: 4, title: "训练概览", body: "查看今日训练和近期提交。从一道题开始，卡住的题留到训练中心继续补。", published_at: timestamp(dateAt(-3)), status: "published", version: 1 },
};

function sampleDaily(offset: number, title: string, key: string, statement: string, solution: string): Daily {
  const day = dateAt(offset);
  return {
    day, title, problem_url: `https://www.luogu.com.cn/problem/${key}`,
    problem_text: statement, solution: solution || null, solution_state: solution ? "available" : "pending",
    solution_release_at: timestamp(dateAt(offset + 1), "04:00"),
    enabled: true, version: 1, editing_state: solution ? "complete" : "draft",
  };
}

export const dailyRows = [
  sampleDaily(0, "树状数组 1", "P3374", fenwickStatement, fenwickSolution),
  sampleDaily(-1, "[NOIP 2008 提高组] 笨小猴", "P1125", "统计单词中各字母出现次数，判断最大次数与最小正次数之差是否为质数。", "### 解题思路\n统计 26 个小写字母的频次，跳过零频，再用试除法检查频次差。\n\n```cpp\nbool is_prime(int n) {\n    if (n < 2) return false;\n    for (int d = 2; d <= n / d; ++d) {\n        if (n % d == 0) return false;\n    }\n    return true;\n}\n```"),
  sampleDaily(-2, "单源最短路径（标准版）", "P4779", "求有向非负权图中起点到每个顶点的最短距离。输入给出图的点数、边数及起点，再给出每条单向边的起点、终点与权重。", dijkstraSolution),
  sampleDaily(-3, "A-B 数对", "P1102", "统计差等于给定整数的有序数对。", "### 统计频次\n用哈希表保存每个数的出现次数。固定右端 $x$ 后，左端只能选 $x+C$，把对应的出现次数累加。答案可能超过 32 位整数范围。"),
  sampleDaily(-4, "填涂颜色", "P1162", "标记由封闭区域围住的空白格子。", "从棋盘外围做广度优先搜索。所有能从外围走到的空格保持原样，剩下的空格在封闭区域内。"),
  sampleDaily(-5, "数楼梯", "P1255", "每步可跨一阶或两阶，求到达指定台阶的方法数。", "设 $f_i$ 为到达第 $i$ 级台阶的方法数，则 $f_i=f_{i-1}+f_{i-2}$。题目范围较大，使用高精度加法。"),
  sampleDaily(-6, "导弹拦截", "P1020", "从给定序列中计算拦截能力并估算需要的系统数。", "先找最长不上升子序列，再用贪心维护各系统末尾高度。注意区分严格递增和不上升中的相等情况。"),
  sampleDaily(-7, "幂次方", "P1010", "按题目指定的二次幂形式表示一个正整数。", "从高到低扫描整数的二进制位。递归表达非零指数，并单独处理指数 0 和 1。"),
  sampleDaily(-8, "借教室", "P1083", "找出最早无法满足的借教室申请。", "二分最早失败的申请顺序。对给定前缀用差分累加每日教室需求，即可在线性时间内判定。"),
  sampleDaily(-9, "杂务", "P1113", "已知任务依赖与耗时，求完成全部任务的最短时间。", "按拓扑序处理。每项任务的完成时间是自身耗时加上所有前置任务完成时间的最大值。"),
  sampleDaily(-10, "最大食物链计数", "P4017", "统计从生产者到食物链终点的路径数。", "把入度为零的节点路径数置为 1，按拓扑序累加。只统计出度为零的节点，并按题意取模。"),
  sampleDaily(-11, "Meteor Shower S", "P2895", "寻找能在陨石威胁下抵达永久安全区域的最早时间。", "先计算各点最早受影响的时间，然后按时间逐层 BFS。到达时间必须严格早于危险时间。"),
  sampleDaily(-12, "奇怪的电梯", "P1135", "每层可以上升或下降指定层数，求从起点楼层到终点楼层的最少按键次数。", "把楼层看成图节点，用 BFS 求最少按键次数。入队时就记录已访问，避免重复入队。"),
  sampleDaily(-13, "马的遍历", "P1443", "计算棋盘上从起点到每个格子的最少跳跃次数。", "按马的八个方向做 BFS。越界和已访问格子直接跳过，为不可达格子保留 -1。"),
  sampleDaily(-14, "程序自动分析", "P1955", "判断若干等式和不等式能否同时满足。", "先离散化，随后合并所有相等关系。遍历不等关系时若两端代表元相同，就存在冲突。"),
  ...earlierDailyPractice.map(([offset, id, statement, solution]) =>
    sampleDaily(offset, sampleProblem(`luogu:${id}`).title, id, statement, solution),
  ),
  sampleDaily(1, "地毯", "P3397", "给出一系列矩形覆盖操作，求每个格子的覆盖次数。", ""),
  sampleDaily(3, "接水问题", "P1190", "", ""),
];

export const events = [
  { id: 1, title: "队内赛复盘", platform: "manual", contest_ref: "", starts_at: timestamp(dateAt(-2)), ends_at: timestamp(dateAt(-2), "21:00"), notes: "复查两道实现题和边界条件。", archived: false, version: 1, source: "manual" },
  { id: 2, title: "个人计时练习", platform: "codeforces", contest_ref: "1352", starts_at: timestamp(dateAt(2)), ends_at: timestamp(dateAt(2), "21:00"), notes: "限时两小时。", archived: false, version: 1, source: "manual" },
  { id: 3, title: "图论专题训练", platform: "manual", contest_ref: "", starts_at: timestamp(dateAt(4)), ends_at: timestamp(dateAt(4), "20:30"), notes: "走一遍连通性、网格搜索和最短路。", archived: false, version: 1, source: "manual" },
  { id: 4, title: "动态规划练习", platform: "atcoder", contest_ref: "dp", starts_at: timestamp(dateAt(-5)), ends_at: timestamp(dateAt(-5), "20:30"), notes: "先画状态，再比较两种背包定义。", archived: false, version: 1, source: "manual" },
  { id: 5, title: "洛谷基础算法补题", platform: "luogu", contest_ref: "", starts_at: timestamp(dateAt(7)), ends_at: timestamp(dateAt(7), "20:00"), notes: "重点复习二分答案和差分。", archived: false, version: 1, source: "manual" },
  { id: 6, title: "二分答案计时练习", platform: "luogu", contest_ref: "", starts_at: timestamp(dateAt(-21)), ends_at: timestamp(dateAt(-21), "21:00"), notes: "查询、砍树、跳石头三道题。", archived: false, version: 1, source: "manual" },
  { id: 7, title: "拓扑序与路径计数", platform: "luogu", contest_ref: "", starts_at: timestamp(dateAt(-10)), ends_at: timestamp(dateAt(-10), "21:00"), notes: "分别练习路径计数、任务依赖和连通性。", archived: false, version: 1, source: "manual" },
  { id: 8, title: "周末背包对拍", platform: "manual", contest_ref: "", starts_at: timestamp(dateAt(12)), ends_at: timestamp(dateAt(12), "21:30"), notes: "先分别写穷举和状态转移，再做小范围对拍。", archived: false, version: 1, source: "manual" },
];

export const teams: TeamDetail[] = [
  { id: 1, title: "海风训练小队", description: "每周一次模拟赛，赛后一起讨论思路与实现。", archived: false, version: 1, created_at: timestamp(dateAt(-15)), updated_at: timestamp(dateAt(-1)), role: "owner", member_count: people.length,
    members: people.map((person, index) => ({
      user_id: person.id, username: person.username, display_name: person.display_name,
      role: index === 0 ? "owner" : index === 1 ? "admin" : "member",
      joined_at: timestamp(dateAt(-15 + index)),
    })),
    invitation: { active: false, expires_at: null, next_create_at: 0 } },
  { id: 2, title: "状态设计练习组", description: "围绕背包、序列和图上状态做分组练习。", archived: false, version: 1, created_at: timestamp(dateAt(-12)), updated_at: timestamp(dateAt(-2)), role: "member", member_count: 3,
    members: [people[3]!, people[0]!, people[1]!].map((person, index) => ({
      user_id: person.id, username: person.username, display_name: person.display_name,
      role: index === 0 ? "owner" : "member", joined_at: timestamp(dateAt(-12 + index)),
    })),
    invitation: { active: false, expires_at: null, next_create_at: 0 } },
];
