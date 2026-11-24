import { beijingDate } from "../api/training-planner";
import type { PlatformAccount, Problem, StudioPost, TeamDetail, User } from "../api/client";
import type { Daily } from "../components/DailyProblem.types";
import type { HomeCopy, HomeSection } from "../homeContent";

export const timezone = "Asia/Shanghai";
export const now = () => Math.floor(Date.now() / 1000);
export function dateAt(offset = 0) {
  const today = Date.parse(beijingDate() + "T00:00:00Z");
  return new Date(today + offset * 86400000).toISOString().slice(0, 10);
}
export const timestamp = (day: string, hour = "19:00") =>
  Date.parse(`${day}T${hour}:00+08:00`) / 1000;

export const people: User[] = [
  { id: 1, username: "member@example.invalid", display_name: "顾星河", role: "member", email_verified: true, public_profile: true, public_activity: true, is_development_account: true },
  { id: 2, username: "admin@example.invalid", display_name: "林知远", role: "admin", email_verified: true, public_profile: true, public_activity: true, is_development_account: true },
  { id: 3, username: "teammate@example.invalid", display_name: "许听澜", role: "member", public_profile: true, public_activity: true },
];

export const problems: Problem[] = ([
  ["luogu", "P1125", "[NOIP 2008 提高组] 笨小猴", "字符串, 数学", true],
  ["luogu", "P3374", "树状数组 1", "数据结构, 前缀和", false],
  ["codeforces", "1352A", "Sum of Round Numbers", "math, implementation", true],
  ["atcoder", "dp_a", "Frog 1", "动态规划", true],
  ["luogu", "P1044", "[NOIP 2003 普及组] 栈", "动态规划, 组合数学", false],
  ["luogu", "P4779", "单源最短路径（标准版）", "图论, 最短路", false],
  ["codeforces", "1352B", "Same Parity Summands", "math, constructive algorithms", true],
  ["atcoder", "dp_d", "Knapsack 1", "动态规划", false],
] as const).map(([platform, original_id, title, tags, solved], i) => ({
  id: i + 1, key: `${platform}:${original_id}`, platform, original_id, title,
  tags, solved, difficulty: platform === "codeforces" ? 800 : null, notes: "",
}));

export const records = problems.slice(0, 7).map((problem, index) => ({
  id: index + 1,
  problem_id: problem.id,
  title: problem.title,
  key: problem.key,
  verdict: problem.solved ? "AC" : "WA",
  submitted_at: timestamp(dateAt(-index), "00:15"),
  source: problem.platform === "codeforces" ? "codeforces" : "manual",
  external_verdict: null,
}));

export function sampleAccount(id: number, platform: string, handle: string): PlatformAccount {
  return {
    id, platform, handle, enabled: true, verified: true, binding_version: 1,
    binding_state: "verified", sync_ready: true, sync_supported: true,
    sync_attempt_supported: true, sync_reason: "演示数据",
    verified_at: timestamp(dateAt(-8)), verification_method: "profile",
    sync_status: "succeeded", history_complete: true, next_from: 1,
    atcoder_from_second: 0, sync_source: platform,
    sync_kind: platform === "luogu" ? "solved_snapshot" : "submissions",
    sync_scope: "public_submissions", last_sync_at: timestamp(dateAt(-1)),
    last_attempt_at: timestamp(dateAt(-1)), error: null,
  };
}

export const accounts = [
  sampleAccount(1, "codeforces", "preview-handle"),
  sampleAccount(2, "luogu", "900000001"),
];

export const posts: StudioPost[] = [
  { id: 1, kind: "announcement", status: "published", title: "本周训练安排", body: "从二分与前缀和入手，每天安排一道基础题。周末在训练中心整理错题和复盘。\n这里展示的是示例公告。", event_date: null, published_at: timestamp(dateAt(-1)), version: 1 },
  { id: 2, kind: "activity", status: "published", title: "周末算法交流", body: "带上一道有收获的题，和队友交流各自的解法。", event_date: dateAt(3), published_at: timestamp(dateAt(-1)), version: 1 },
];

type HomeDraft = HomeCopy & { id: number; version: number; status: string };
export const home: Partial<Record<HomeSection, HomeDraft>> = {
  about: { id: 1, title: "大连大学 ACM 工作室", body: "面向热爱编程与算法的同学。通过每日练习、专题训练和团队复盘，逐步积累竞赛经验。", published_at: timestamp(dateAt(-3)), status: "published", version: 1 },
  contact: { id: 2, title: "了解训练空间", body: "选择成员或管理员体验身份，浏览练习记录、题解、团队和训练日历。", published_at: timestamp(dateAt(-3)), status: "published", version: 1 },
};

export function sampleDaily(offset: number, title: string, key: string, statement: string, solution: string): Daily {
  const day = dateAt(offset);
  return {
    day, title, problem_url: `https://www.luogu.com.cn/problem/${key}`,
    problem_text: statement, solution, solution_state: "available",
    solution_release_at: timestamp(dateAt(offset + 1), "04:00"),
    enabled: true, version: 1, editing_state: "complete",
    my_state: offset === -1 ? "passed" : offset === -2 ? "attempted" : "not_started",
    my_state_note: "示例过题状态", my_checked_at: now(),
  };
}

export const dailyRows = [
  sampleDaily(0, "树状数组 1", "P3374", "维护整数序列，支持单点加法和区间求和。", "维护一个树状数组，每次更新和查询的时间复杂度都是 $O(\\log n)$。"),
  sampleDaily(-1, "[NOIP 2008 提高组] 笨小猴", "P1125", "统计单词中各字母出现次数，判断最大次数与最小正次数之差是否为质数。", "### 解题思路\n统计 26 个小写字母的频次，跳过零频，再用试除法检查频次差。\n\n```cpp\nbool is_prime(int n) {\n    if (n < 2) return false;\n    for (int d = 2; d <= n / d; ++d) {\n        if (n % d == 0) return false;\n    }\n    return true;\n}\n```"),
  sampleDaily(-2, "单源最短路径（标准版）", "P4779", "求有向非负权图中起点到每个顶点的最短距离。", "使用优先队列优化 Dijkstra。重复出队时跳过已经过时的距离。"),
];

export const events = [
  { id: 1, title: "队内赛复盘（示例）", platform: "manual", contest_ref: "", starts_at: timestamp(dateAt(-2)), ends_at: timestamp(dateAt(-2), "21:00"), notes: "复查两道实现题和边界条件。", archived: false, version: 1, source: "manual" },
  { id: 2, title: "个人计时练习（示例）", platform: "codeforces", contest_ref: "1352", starts_at: timestamp(dateAt(2)), ends_at: timestamp(dateAt(2), "21:00"), notes: "限时两小时。", archived: false, version: 1, source: "manual" },
];

export const teams: TeamDetail[] = [
  { id: 1, title: "海风训练小队", description: "每周一次模拟赛，赛后一起讨论思路与实现。", archived: false, version: 1, created_at: timestamp(dateAt(-15)), updated_at: timestamp(dateAt(-1)), role: "owner", member_count: people.length,
    members: people.map((person, index) => ({
      user_id: person.id, username: person.username, display_name: person.display_name,
      role: index === 0 ? "owner" : index === 1 ? "admin" : "member",
      joined_at: timestamp(dateAt(-15 + index)),
    })),
    invitation: { active: false, expires_at: null, next_create_at: 0 } },
];
