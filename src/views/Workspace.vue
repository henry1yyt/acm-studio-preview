<script setup lang="ts">
const rankingLicenseUrl = import.meta.env.BASE_URL + "third-party/WUST-Algo-Frontend-LICENSE.txt";
import { ref, computed, watch, nextTick, onUnmounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAuth } from "../stores/auth";
import { useMemberHome } from "../stores/memberHome";
import {
  request,
  type Stats,
  type Problem,
  type PlatformAccount,
  type RankEntry,
  type RankingMeta,
} from "../api/client";
import WorkspaceLayout from "../layouts/WorkspaceLayout.vue";
import StatisticsExplorer from "../components/StatisticsExplorer.vue";
import OverviewTodayTasks from "../components/OverviewTodayTasks.vue";
import AccountSync from "../components/AccountSync.vue";
import AccountBindings from "../components/AccountBindings.vue";
import RankList from "../components/RankList.vue";
import DailySync from "../components/DailySync.vue";
import AccountVerification from "../components/AccountVerification.vue";
import TrainingHub from "../components/TrainingHub.vue";
import DailyProblem from "../components/DailyProblem.vue";
import TeamsPanel from "../components/TeamsPanel.vue";
import StudioPosts from "../components/StudioPosts.vue";
import ContestCalendar from "../components/ContestCalendar.vue";
import ProblemImport from "../components/ProblemImport.vue";
import AccountSecurityPanel from "../components/AccountSecurityPanel.vue";
import MemberManagement from "../components/MemberManagement.vue";
import StudioHomeManager from "../components/StudioHomeManager.vue";
import { problemOrigin } from "../utils/problemOrigin";
import {
  workspaceSections,
  profilePanels,
  overviewPanels,
} from "../navigation";
const props = defineProps<{ embedded?: boolean }>();
const emit = defineEmits<{ returnHome: [] }>();
const route = useRoute(),
  router = useRouter(),
  auth = useAuth();
const workspaceSection = computed(() =>
  props.embedded ? "overview" : String(route.params.section || "overview"),
);
const isOverview = computed(() => workspaceSection.value === "overview");
const memberHome = useMemberHome();
watch([isOverview, () => auth.user?.id], ([overview]) => {
  if (overview && !props.embedded) void memberHome.load();
}, { immediate: true });
const overviewPanel = computed(() =>
  overviewPanels.some((panel) => panel.id === route.query.view)
    ? String(route.query.view)
    : "summary",
);
const section = computed(() =>
  isOverview.value && overviewPanel.value !== "summary"
    ? overviewPanel.value
    : workspaceSection.value,
);
const currentSection = computed(
  () =>
    workspaceSections.find((item) => item.id === workspaceSection.value) ||
    workspaceSections[0]!,
);
const title = computed(() =>
  (isOverview.value && memberHome.content?.member_training?.title) || currentSection.value.label,
);
const profilePanel = computed(() =>
  profilePanels.some((panel) => panel.id === route.query.panel)
    ? String(route.query.panel)
    : "personal",
);
const stats = ref<Stats | null>(null),
  problems = ref<Problem[]>([]),
  records = ref<
    {
      id: number;
      title: string;
      key: string;
      verdict: string;
      submitted_at: number;
      source: string;
      external_verdict: string | null;
    }[]
  >([]),
  ranks = ref<RankEntry[]>([]),
  accounts = ref<PlatformAccount[]>([]);
const nextProblems = computed(() =>
  problems.value
    .filter((problem) => !problem.solved)
    .slice(0, 2)
    .map((problem) => ({
      problem,
      url: problemOrigin(problem.platform, problem.key),
    })),
);
const error = ref(""),
  success = ref(""),
  loading = ref(true),
  saving = ref(false),
  q = ref(""),
  page = ref(1),
  total = ref(0),
  showForm = ref(false),
  edit = ref<Problem | null>(null);
const manualProblem = ref<number | null>(null),
  manualVerdict = ref("WA"),
  manualError = ref("");
const manualTarget = computed(() =>
  problems.value.find((p) => p.id === manualProblem.value),
);
const manualSelect = ref<HTMLSelectElement | null>(null);
const manualTrigger = ref<HTMLButtonElement | null>(null);
const form = ref({
  platform: "codeforces",
  original_id: "",
  title: "",
  difficulty: null as number | null,
  tags: "",
  notes: "",
});
const rankPeriod = ref("all"),
  rankingMeta = ref<RankingMeta | null>(null);
const profile = ref({
  display_name: "",
  public_profile: false,
  public_activity: false,
});
const platforms = [
  "codeforces",
  "atcoder",
  "luogu",
  "nowcoder",
  "qoj",
  "manual",
];
const libraryPlatform = computed({
  get: () => String(route.query.platform || ""),
  set: (value: string) =>
    router.replace({ query: { ...route.query, platform: value || undefined } }),
});
const libraryState = computed({
  get: () => String(route.query.state || "all"),
  set: (value: string) =>
    router.replace({
      query: { ...route.query, state: value === "all" ? undefined : value },
    }),
});
function libraryPath() {
  const params = new URLSearchParams({
    page: String(page.value),
    q: q.value,
    state: libraryState.value,
  });
  if (libraryPlatform.value) params.set("platform", libraryPlatform.value);
  return `/problems?${params}`;
}
async function refreshImportedProblems() {
  try {
    const result = await request<Problem[]>(libraryPath());
    problems.value = result.data;
    total.value = result.meta!.total;
  } catch (e) {
    error.value = (e as Error).message + "；题目已导入，请手动搜索刷新列表。";
  }
}
let loadGeneration = 0;
async function loadAccounts() {
  const id = loadGeneration;
  const result = await request<PlatformAccount[]>("/accounts");
  if (id === loadGeneration) accounts.value = result.data;
}
onUnmounted(() => {
  loadGeneration++;
});
async function load() {
  const requestId = ++loadGeneration;
  loading.value = true;
  error.value = "";
  records.value = [];
  if (section.value === "problems") {
    problems.value = [];
    total.value = 0;
    manualProblem.value = null;
  }
  if (section.value === "leaderboard") {
    ranks.value = [];
    rankingMeta.value = null;
  }
  try {
    await auth.restore();
    if (requestId !== loadGeneration) return;
    if (!auth.user) {
      router.replace("/login");
      return;
    }
    profile.value = {
      display_name: auth.user.display_name,
      public_profile: auth.user.public_profile,
      public_activity: auth.user.public_activity,
    };
    if (section.value === "overview") {
      const [summary, recent, bound] = await Promise.all([
        request<Stats>("/statistics/me"),
        request<Problem[]>("/problems?size=5"),
        request<PlatformAccount[]>("/accounts"),
      ]);
      if (requestId !== loadGeneration) return;
      stats.value = summary.data;
      problems.value = recent.data;
      accounts.value = bound.data;
    }
    if (section.value === "problems") {
      const r = await request<Problem[]>(libraryPath());
      if (requestId !== loadGeneration) return;
      problems.value = r.data;
      total.value = r.meta!.total;
    }
    if (section.value === "submissions") {
      const r = await request<typeof records.value>(
        `/submissions?page=${page.value}`,
      );
      if (requestId !== loadGeneration) return;
      records.value = r.data;
      total.value = r.meta!.total;
    }
    if (section.value === "leaderboard") {
      const r = await request<typeof ranks.value>(
        `/leaderboard?page=${page.value}&period=${rankPeriod.value}`,
      );
      ranks.value = r.data;
      rankingMeta.value = r.meta as RankingMeta;
      total.value = r.meta!.total;
    }
    if (section.value === "profile") {
      const r = await request<typeof accounts.value>("/accounts");
      if (requestId === loadGeneration) accounts.value = r.data;
    }
  } catch (e) {
    if (requestId === loadGeneration) error.value = (e as Error).message;
  } finally {
    if (requestId === loadGeneration) loading.value = false;
  }
}
watch(
  [section, () => route.query.platform, () => route.query.state],
  (value, previous) => {
    if (value[0] !== previous?.[0]) q.value = "";
    page.value = 1;
    success.value = "";
    showForm.value = false;
    manualProblem.value = null;
    load();
  },
  { immediate: true },
);
async function action(fn: () => Promise<unknown>, message: string) {
  saving.value = true;
  error.value = "";
  success.value = "";
  try {
    await fn();
    success.value = message;
    await load();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    saving.value = false;
  }
}
function add() {
  edit.value = null;
  form.value = {
    platform: "codeforces",
    original_id: "",
    title: "",
    difficulty: null,
    tags: "",
    notes: "",
  };
  showForm.value = true;
}
function editProblem(p: Problem) {
  edit.value = p;
  form.value = {
    platform: p.platform,
    original_id: p.original_id,
    title: p.title,
    difficulty: p.difficulty,
    tags: p.tags,
    notes: p.notes,
  };
  showForm.value = true;
}
async function save() {
  await action(async () => {
    await request(
      edit.value ? `/problems/${edit.value.id}` : "/problems",
      edit.value ? "PATCH" : "POST",
      edit.value
        ? { title: form.value.title, notes: form.value.notes }
        : form.value,
    );
    showForm.value = false;
  }, "题目已保存");
}
function beginSubmission(p: Problem, event: Event) {
  manualTrigger.value = event.currentTarget as HTMLButtonElement;
  manualProblem.value = p.id;
  manualVerdict.value = "WA";
  manualError.value = "";
  nextTick(() => manualSelect.value?.focus());
}
function cancelSubmission() {
  if (saving.value) return;
  manualProblem.value = null;
  nextTick(() => manualTrigger.value?.focus());
}
async function saveSubmission(p: Problem) {
  if (saving.value) return;
  saving.value = true;
  manualError.value = "";
  const verdict = manualVerdict.value;
  try {
    await request("/submissions", "POST", { problem_id: p.id, verdict });
    manualProblem.value = null;
    success.value = `${verdict} 手工提交已记录，统计和补题状态已更新。`;
    await load();
  } catch (e) {
    manualError.value = `${(e as Error).message}；请先查看提交记录确认结果，再决定是否重试。`;
  } finally {
    saving.value = false;
  }
}
function turn(delta: number) {
  page.value += delta;
  load();
}
</script>
<template>
  <WorkspaceLayout :embedded="embedded" @return-home="emit('returnHome')"
    ><div v-if="section !== 'home'" class="page-heading">
      <div>
        <h1>{{ title }}</h1>
        <p v-if="isOverview" class="overview-greeting">
          {{ auth.user?.display_name }}，{{ memberHome.content?.member_training?.body ?? "让今天的思考留下记录。" }}
        </p>
        <p v-else>{{ currentSection.description }}</p>
      </div>
      <button
        v-if="['overview', 'problems'].includes(section)"
        class="button"
        @click="add"
      >
        ＋ 添加题目
      </button>
    </div>
    <nav
      v-if="isOverview"
      class="section-tabs overview-tabs"
      aria-label="训练概览内容"
    >
      <RouterLink
        v-for="panel in overviewPanels"
        :key="panel.id"
        :to="{
          path: '/workspace/overview',
          query: panel.id === 'summary' ? {} : { view: panel.id },
        }"
        :class="{ 'is-active': overviewPanel === panel.id }"
        :aria-current="overviewPanel === panel.id ? 'page' : undefined"
      >
        {{ panel.label }}
      </RouterLink>
    </nav>
    <p v-if="error" role="alert" class="error">{{ error }}</p>
    <p v-if="success" role="status" class="success">{{ success }}</p>
    <p v-if="loading" role="status">正在读取训练数据…</p>
    <template v-else>
      <section
        v-if="section === 'overview'"
        class="role-overview overview-role"
        aria-label="当前账号权限"
      >
        <div>
          <h2>
            {{ auth.user?.role === "admin" ? "管理员工作台" : "成员训练空间" }}
          </h2>
          <p>
            {{
              auth.user?.role === "admin"
                ? "可管理成员权限、公告活动及首页内容；个人训练数据仍按账号隔离。"
                : "管理自己的题库、同步、计划与复盘，也可参与团队协作。"
            }}
          </p>
        </div>
        <div v-if="auth.user?.role === 'admin'" class="role-shortcuts">
          <RouterLink to="/workspace/admin">成员管理</RouterLink
          ><RouterLink to="/workspace/home">首页内容管理</RouterLink
          ><RouterLink to="/workspace/studio">管理公告活动</RouterLink>
        </div>
      </section>
      <p
        v-if="
          section === 'overview' &&
          accounts.some(
            (a) =>
              a.platform === 'codeforces' &&
              (!a.history_complete || a.sync_status === 'partial'),
          )
        "
        class="muted"
      >
        Codeforces
        仍有历史记录待扫描，当前统计仅含已导入数据。请在账号设置继续同步；控制权状态见账号设置。
      </p>
      <template v-if="section === 'overview'">
        <div v-if="stats" class="stat-strip overview-stats">
          <div>
            <span>累计 AC</span
            ><strong>{{ stats.total_ac }}<small>题</small></strong>
          </div>
          <div>
            <span>今日新增</span
            ><strong>{{ stats.today_ac }}<small>题</small></strong>
          </div>
          <div>
            <span>本周新增</span
            ><strong>{{ stats.week_ac }}<small>题</small></strong>
          </div>
          <div>
            <span>本月新增</span
            ><strong>{{ stats.month_ac }}<small>题</small></strong>
          </div>
        </div>
        <div class="overview-grid training-summary">
          <OverviewTodayTasks />
          <StatisticsExplorer />
        </div>
        <section
          class="continue-training"
          aria-labelledby="continue-training-title"
        >
          <h2 id="continue-training-title">继续解题</h2>
          <ul v-if="nextProblems.length">
            <li v-for="{ problem, url } in nextProblems" :key="problem.id">
              <a v-if="url" :href="url" target="_blank" rel="noreferrer">
                <span class="problem-key">{{ problem.original_id }}</span>
                {{ problem.title }} <span aria-hidden="true">↗</span>
              </a>
              <button
                v-else
                type="button"
                class="text-button"
                @click="editProblem(problem)"
              >
                <span class="problem-key">{{ problem.original_id }}</span>
                {{ problem.title }}
              </button>
            </li>
          </ul>
          <p v-else class="muted">暂无待核对的近期题目。</p>
          <RouterLink
            class="continue-library"
            to="/workspace/overview?view=problems"
            >查看题库</RouterLink
          >
        </section>
      </template>
      <TrainingHub v-if="section === 'training'" />
      <DailyProblem v-if="section === 'daily'" />
      <TeamsPanel v-if="section === 'teams'" />
      <StudioPosts v-if="section === 'studio'" />
      <ContestCalendar v-if="section === 'calendar'" />
      <details
        v-if="section === 'problems'"
        class="workspace-disclosure import-disclosure"
      >
        <summary>
          <span>从 Codeforces 导入题目</span
          ><span class="disclosure-hint">按比赛编号预览、选题导入</span>
        </summary>
        <ProblemImport @imported="refreshImportedProblems" />
      </details>
      <section v-if="section === 'problems'" class="panel">
        <div class="panel-heading">
          <div>
            <h2>我的题目</h2>
            <p class="muted">整理题目，再记录每一次通过。</p>
          </div>
          <form
            class="search"
            @submit.prevent="
              page = 1;
              load();
            "
          >
            <input
              v-model="q"
              aria-label="搜索题目"
              placeholder="搜索题目名称或编号"
            /><button class="secondary">搜索</button>
          </form>
        </div>
        <p class="muted">
          通过标记只取当前已验证账号的真实同步记录；手工 AC
          不计入。未匹配显示待核对。<RouterLink
            to="/workspace/profile?panel=sync"
            >同步 OJ 记录</RouterLink
          >后刷新题库。
        </p>
        <div class="library-filters">
          <label
            >题库平台<select
              v-model="libraryPlatform"
              aria-label="题库平台"
              :disabled="loading || saving"
            >
              <option value="">全部平台</option>
              <option v-for="value in platforms" :key="value" :value="value">
                {{ value }}
              </option>
            </select></label
          >
          <label
            >题目状态<select
              v-model="libraryState"
              aria-label="题目状态"
              :disabled="loading || saving"
            >
              <option value="all">全部状态</option>
              <option value="open">待核对</option>
              <option value="solved">已通过</option>
            </select></label
          >
          <p class="muted">
            显示本人该平台的全部题目，不限于某次同步。选题可直接打开已有计划；新计划需明确创建。
          </p>
        </div>
        <div v-if="!problems.length" class="empty">
          <h3>你的下一道题，从这里开始。</h3>
          <p>添加做过或准备挑战的题目，训练记录会在这里慢慢积累。</p>
          <button class="secondary" @click="add">添加第一道题</button>
        </div>
        <div v-else class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>题目</th>
                <th>算法标签</th>
                <th>难度</th>
                <th>状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <template v-for="p in problems" :key="p.id"
                ><tr>
                  <td>
                    <button class="problem-title" @click="editProblem(p)">
                      {{ p.title }}</button
                    ><small class="problem-key">{{ p.key }}</small>
                  </td>
                  <td>{{ p.tags || "未标注" }}</td>
                  <td>{{ p.difficulty ?? "—" }}</td>
                  <td>
                    <span
                      :class="['status', p.solved ? 'accepted' : 'pending']"
                      >{{ p.solved ? "已通过" : "待核对" }}</span
                    >
                  </td>
                  <td class="problem-operations">
                    <RouterLink
                      :to="{
                        path: '/workspace/training',
                        query: { problem: String(p.id) },
                      }"
                      :aria-label="`安排训练（${p.key}）`"
                      >安排训练</RouterLink
                    >
                    <button
                      class="text-button"
                      :disabled="saving"
                      @click="beginSubmission(p, $event)"
                    >
                      手工练习记录
                    </button>
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
        <form
          v-if="manualTarget"
          class="manual-submission"
          @submit.prevent="saveSubmission(manualTarget)"
        >
          <h3>记录手工提交 · {{ manualTarget.title }}</h3>
          <p>
            {{ manualTarget.key }} · 时间由服务器记录。手工记录不代表 OJ
            认证成绩，也不会将题库、题单或计划标记为已通过。
          </p>
          <label
            >提交结果<select
              ref="manualSelect"
              v-model="manualVerdict"
              aria-label="提交结果"
              :disabled="saving"
            >
              <option value="WA">WA · 答案错误</option>
              <option value="TLE">TLE · 超出时间限制</option>
              <option value="RE">RE · 运行错误</option>
              <option value="AC">AC · 通过</option>
            </select></label
          >
          <p v-if="manualError" role="alert" class="error">
            {{ manualError }}
          </p>
          <div class="manual-actions">
            <button class="button" :disabled="saving">
              {{ saving ? "正在保存…" : "保存手工提交" }}</button
            ><button
              type="button"
              class="secondary"
              :disabled="saving"
              @click="cancelSubmission"
            >
              取消记录
            </button>
          </div>
        </form>
      </section>
      <section v-if="section === 'submissions'" class="panel">
        <div class="panel-heading">
          <h2>提交记录</h2>
          <button class="secondary" :disabled="loading" @click="load">
            刷新记录
          </button>
        </div>
        <p class="muted">
          按时间查看手工练习和已同步的真实提交，来源逐条标明。洛谷公开快照没有提交时间，只用于题库过题核对，不会生成提交记录。
        </p>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>题目</th>
                <th>结果</th>
                <th>提交时间（北京时间）</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in records" :key="r.id">
                <td>
                  {{ r.title }}<small class="problem-key">{{ r.key }}</small>
                  <small class="problem-key">{{
                    r.source === "codeforces"
                      ? `Codeforces 公开导入 · ${r.external_verdict}`
                      : r.source === "atcoder_problems"
                        ? `AtCoder Problems 第三方导入 · ${r.external_verdict}`
                        : r.source === "nowcoder_public"
                          ? `牛客公开练习页导入（非正式API） · ${r.external_verdict}`
                          : r.source === "qoj_public"
                            ? `QOJ 公开提交来源（非正式API） · ${r.external_verdict}`
                            : r.source === "manual"
                              ? "手动记录"
                              : r.source
                  }}</small>
                </td>
                <td>
                  <span
                    :class="[
                      'status',
                      r.verdict === 'AC' ? 'accepted' : 'pending',
                    ]"
                    >{{ r.verdict }}</span
                  >
                </td>
                <td>
                  {{
                    new Date(r.submitted_at * 1000).toLocaleString("zh-CN", {
                      timeZone: "Asia/Shanghai",
                    })
                  }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="!records.length" class="empty">
          暂无提交。可在个人题库保存手工练习记录，也可在账号设置同步 Codeforces
          或 AtCoder Problems 第三方公开数据。
        </p>
      </section>
      <section v-if="section === 'leaderboard'" class="panel">
        <h2>一起向前</h2>
        <p class="muted">
          累计榜需公开资料，日／周／月榜需额外开启阶段榜公开。按每题最早 AC
          去重，重复 AC 不增加本期成绩；包含手工、Codeforces 官方及 AtCoder
          Problems 第三方公开导入，控制权状态见账号设置。
        </p>
        <label
          >排行周期<select
            v-model="rankPeriod"
            :disabled="loading"
            aria-label="排行周期"
            @change="
              page = 1;
              load();
            "
          >
            <option value="all">累计</option>
            <option value="day">今日</option>
            <option value="week">本周</option>
            <option value="month">本月</option>
          </select></label
        >
        <p v-if="rankingMeta" class="muted">
          北京时间 ·
          {{
            rankPeriod === "all"
              ? "全部已记录历史"
              : `${new Date(rankingMeta.start! * 1000).toLocaleDateString("zh-CN", { timeZone: "Asia/Shanghai" })} 起，至 ${new Date(rankingMeta.end! * 1000 - 1).toLocaleDateString("zh-CN", { timeZone: "Asia/Shanghai" })} 止`
          }}
          · 同分并列，后续名次跳位。
        </p>
        <RankList :data="ranks" :period="rankPeriod" />
        <p class="muted">
          排名组件改编自
          <a
            href="https://github.com/WUSTACM/WUST-Algo-Frontend/blob/d7cdc0767bf6ff1a2f4cda9dc165b5aab43e1a7b/src/components/Rank.vue"
            target="_blank"
            rel="noopener noreferrer"
            >WUST-Algo-Frontend</a
          >
          ·
          <a
            :href="rankingLicenseUrl"
            target="_blank"
            rel="noopener"
            >MIT 许可</a
          >
        </p>
      </section>
      <nav
        v-if="section === 'profile'"
        class="section-tabs"
        aria-label="账号设置分类"
      >
        <RouterLink
          v-for="panel in profilePanels"
          :key="panel.id"
          :to="{ path: '/workspace/profile', query: { panel: panel.id } }"
          :class="{ 'is-active': profilePanel === panel.id }"
          :aria-current="profilePanel === panel.id ? 'page' : undefined"
          >{{ panel.label }}</RouterLink
        >
      </nav>
      <div v-if="section === 'profile'" class="settings-content">
        <div v-show="profilePanel === 'security'" class="settings-security">
          <AccountSecurityPanel />
        </div>
        <section
          v-show="profilePanel === 'personal'"
          class="panel settings-personal"
        >
          <h2>个人资料</h2>
          <p class="muted">选择如何展示自己，以及是否参与公开排行。</p>
          <form
            @submit.prevent="
              action(
                () => request('/users/me', 'PATCH', profile),
                '个人资料已保存',
              )
            "
          >
            <label
              >显示名称<input
                v-model="profile.display_name"
                required
                maxlength="64" /></label
            ><label class="checkbox"
              ><input
                v-model="profile.public_profile"
                type="checkbox"
              />公开显示名称和 AC 总数，参与累计榜</label
            ><label class="checkbox"
              ><input
                v-model="profile.public_activity"
                type="checkbox"
                :disabled="!profile.public_profile"
              />额外公开日／周／月 AC，参与阶段榜</label
            >
            <p class="muted">
              阶段榜默认关闭。关闭公开资料会同时退出累计榜和阶段榜。
            </p>
            <button class="button" :disabled="saving">保存资料</button>
          </form>
        </section>
        <AccountBindings
          v-show="profilePanel === 'accounts'"
          :accounts="accounts"
          @changed="loadAccounts"
        />
        <div v-show="profilePanel === 'sync'" class="settings-sync">
          <AccountSync :accounts="accounts" @changed="loadAccounts" />
          <details class="workspace-disclosure">
            <summary>
              <span>每日自动同步</span
              ><span class="disclosure-hint"
                >按账号设置 · 默认关闭</span
              >
            </summary>
            <DailySync :accounts="accounts" />
          </details>
        </div>
        <div
          v-show="profilePanel === 'verification'"
          class="settings-verification"
        >
          <AccountVerification :accounts="accounts" @changed="loadAccounts" />
        </div>
      </div>
      <MemberManagement v-if="section === 'admin'" />
      <StudioHomeManager v-if="section === 'home'" />
      <div
        v-if="
          total > 20 &&
          ['problems', 'submissions', 'leaderboard'].includes(section)
        "
        class="pagination"
      >
        <button
          class="secondary"
          :disabled="page <= 1 || loading"
          @click="turn(-1)"
        >
          上一页</button
        ><span>第 {{ page }} 页 / 共 {{ total }} 条</span
        ><button
          class="secondary"
          :disabled="page * 20 >= total || loading"
          @click="turn(1)"
        >
          下一页
        </button>
      </div>
    </template>
    <div
      v-if="showForm"
      class="modal-backdrop"
      @click.self="showForm = false"
      @keydown.esc="showForm = false"
    >
      <section
        class="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="form-title"
      >
        <div class="panel-heading">
          <h2 id="form-title">{{ edit ? "编辑题目" : "添加题目" }}</h2>
          <button
            class="text-button"
            aria-label="关闭"
            @click="showForm = false"
          >
            关闭
          </button>
        </div>
        <form @submit.prevent="save">
          <div v-if="!edit" class="form-row">
            <label
              >平台<select v-model="form.platform">
                <option v-for="p in platforms" :key="p">{{ p }}</option>
              </select></label
            ><label
              >原始题号<input
                v-model="form.original_id"
                required
                maxlength="80"
                placeholder="例如 4A"
                pattern="[A-Za-z0-9_.:/-]+"
            /></label>
          </div>
          <label
            >题目名称<input
              v-model="form.title"
              required
              maxlength="160"
              autofocus
          /></label>
          <div v-if="!edit" class="form-row">
            <label
              >难度（可选）<input
                v-model="form.difficulty"
                type="number"
                min="0"
                max="10000"
                @change="
                  form.difficulty = Number(form.difficulty) || null
                " /></label
            ><label
              >标签（英文逗号分隔）<input
                v-model="form.tags"
                maxlength="300"
                placeholder="数学,贪心"
            /></label>
          </div>
          <label
            >解题笔记<textarea
              v-model="form.notes"
              maxlength="4000"
              rows="3"
            ></textarea>
          </label>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
          <button class="button" :disabled="saving">
            {{ saving ? "正在保存…" : "保存题目" }}
          </button>
        </form>
      </section>
    </div>
  </WorkspaceLayout>
</template>
<style scoped>
.overview-greeting {
  white-space: pre-line;
  overflow-wrap: anywhere;
}
.library-filters {
  display: flex;
  align-items: end;
  flex-wrap: wrap;
  gap: 12px;
  margin: 16px 0;
}
.overview-tabs {
  margin-bottom: 24px;
}
.overview-role {
  margin-bottom: 0;
  padding-block-end: 17px;
  border-bottom: 0;
}
.overview-stats {
  padding-block: 18px;
  margin-bottom: 20px;
}
.overview-stats strong {
  margin-top: 4px;
}
.training-summary {
  grid-template-columns: minmax(0, 2fr) minmax(278px, 1fr);
  grid-template-areas: "trend today";
  gap: 14px;
  margin-bottom: 18px;
}
.continue-training {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px 18px;
  border-block-start: 1px solid var(--line);
  padding-block-start: 12px;
  margin-block-end: 24px;
  font-size: 13px;
}
.continue-training h2 {
  margin: 0;
  font: 400 17px/1.6 var(--font-display);
}
.continue-training :is(ul, p) {
  margin: 0;
}
.continue-training ul {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
  list-style: none;
  padding: 0;
  min-width: 0;
}
.continue-training li {
  min-width: 0;
  overflow-wrap: anywhere;
}
.continue-training .problem-key {
  display: inline;
  margin: 0;
  font-variant-numeric: tabular-nums;
}
.continue-library {
  margin-inline-start: auto;
}
@media (max-width: 1050px) {
  .training-summary {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: "today" "trend";
  }
}
@media (max-width: 600px) {
  .page-heading:has(> .button) {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 10px 12px;
  }
  .page-heading:has(> .button) > div {
    display: contents;
  }
  .page-heading:has(> .button) h1 {
    grid-area: 1 / 1;
    margin: 0;
  }
  .page-heading > .button {
    grid-area: 1 / 2;
  }
  .page-heading:has(> .button) p:last-child {
    grid-area: 2 / 1 / auto / -1;
    max-width: none;
    margin: 0;
  }
  .overview-stats {
    gap: 14px 0;
  }
  .overview-tabs {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    width: 100%;
    gap: 4px;
  }
  .overview-tabs a {
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 0;
    min-height: 44px;
    padding: 10px 4px;
    margin: 0;
    font-size: 12px;
    white-space: nowrap;
  }
}
.library-filters label {
  flex: 0 1 200px;
}
.library-filters select {
  display: block;
  width: 100%;
  margin-top: 6px;
}
.library-filters p {
  flex: 1 1 260px;
  margin: 0;
}
.problem-operations {
  white-space: nowrap;
}
.problem-operations .text-button {
  white-space: nowrap;
}
.manual-submission {
  max-width: 65ch;
  white-space: normal;
  padding: 12px 0;
}
.manual-submission h3 {
  margin: 0 0 12px;
}
.manual-submission p {
  overflow-wrap: anywhere;
}
.manual-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
</style>
