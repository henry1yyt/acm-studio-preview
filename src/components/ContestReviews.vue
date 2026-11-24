<script setup lang="ts">
import {
  nextTick,
  onMounted,
  onActivated,
  onUnmounted,
  ref,
  computed,
  watch,
} from "vue";
import { useRoute } from "vue-router";
import {
  request,
  type ContestReview,
  type ReviewOfficialState,
} from "../api/client";
import ReviewAnalysisPanel from "./ReviewAnalysisPanel.vue";
import ReviewOfficialPanel from "./ReviewOfficialPanel.vue";
import ReviewStandingPanel from "./ReviewStandingPanel.vue";
import ProblemLinksEditor from "./ProblemLinksEditor.vue";
import TrainingActionDialog from "./TrainingActionDialog.vue";
import { serializeProblemLinks } from "../utils/problemImport";
const formBaseline = ref("");
const editorKey = ref(0);
const route = useRoute();
const toolsOpened = ref(new Set<number>()),
  toolModes = ref<Record<number, string>>({});
const reviewTools = [
  {
    id: "association",
    label: "关联官方比赛",
    component: ReviewOfficialPanel,
    props: {},
  },
  {
    id: "standing",
    label: "官方榜单对照",
    component: ReviewStandingPanel,
    props: {},
  },
  {
    id: "official-analysis",
    label: "按官方题单分析",
    component: ReviewAnalysisPanel,
    props: { official: true },
  },
  {
    id: "local-analysis",
    label: "按个人记录分析",
    component: ReviewAnalysisPanel,
    props: { official: false },
  },
];
const selectedTool = (id: number) =>
  reviewTools.find((t) => t.id === toolModes.value[id]) || reviewTools[0]!;
function expandTools(event: Event, id: number) {
  if ((event.target as HTMLDetailsElement).open) {
    toolsOpened.value.add(id);
    toolModes.value[id] ??= "association";
  }
}
const rows = ref<ContestReview[]>([]),
  total = ref(0),
  page = ref(1);
const status = ref("active"),
  platform = ref("all"),
  q = ref("");
const ownBusy = ref(false),
  linksBusy = ref(false),
  analyzing = ref(new Set<number>());
const busy = computed({
  get: () => ownBusy.value || linksBusy.value || analyzing.value.size > 0,
  set: (value: boolean) => {
    ownBusy.value = value;
  },
});
function analysisBusy(id: number, value: boolean) {
  if (value) analyzing.value.add(id);
  else analyzing.value.delete(id);
}
function officialChanged(before: number, state: ReviewOfficialState) {
  // Only this explicit association changed: retain all text/link drafts.
  for (const row of [...rows.value, ...(form.value ? [form.value] : [])]) {
    if (row.id === state.review_id && row.version === before) {
      row.version = state.version;
      row.updated_at = state.updated_at;
    }
  }
}
const error = ref(""),
  message = ref("");
const form = ref<ContestReview | null>(null),
  titleInput = ref<HTMLInputElement | null>(null);
const platforms = [
  "codeforces",
  "atcoder",
  "luogu",
  "nowcoder",
  "qoj",
  "manual",
];
const today = () =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
let generation = 0,
  disposed = false;
onUnmounted(() => {
  disposed = true;
  generation++;
});
async function load() {
  const id = ++generation;
  busy.value = true;
  error.value = "";
  rows.value = [];
  total.value = 0;
  form.value = null;
  const params = new URLSearchParams({
    status: status.value,
    q: q.value,
    page: String(page.value),
  });
  if (platform.value !== "all") params.set("platform", platform.value);
  try {
    const result = await request<ContestReview[]>(`/contest-reviews?${params}`);
    if (id === generation) {
      rows.value = result.data;
      total.value = result.meta!.total;
    }
  } catch (e) {
    if (id === generation) error.value = (e as Error).message;
  } finally {
    if (id === generation) busy.value = false;
  }
}
function open(row?: ContestReview) {
  error.value = "";
  message.value = "";
  form.value = row
    ? { ...row, problems: row.problems.map((p) => ({ ...p })) }
    : {
        id: 0,
        version: 0,
        title: "",
        platform: "manual",
        contest_ref: "",
        held_on: today(),
        summary: "",
        lessons: "",
        next_steps: "",
        problems: [],
        archived: false,
        created_at: 0,
        updated_at: 0,
      };
  editorKey.value++;
  formBaseline.value = JSON.stringify(form.value);
  nextTick(() => titleInput.value?.focus());
}
async function save() {
  if (busy.value || !form.value) return;
  busy.value = true;
  error.value = "";
  message.value = "";
  const row = { ...form.value };
  const data = {
    title: row.title,
    platform: row.platform,
    contest_ref: row.contest_ref,
    held_on: row.held_on,
    summary: row.summary,
    lessons: row.lessons,
    next_steps: row.next_steps,
    problems: serializeProblemLinks(row.problems),
    ...(row.id ? { version: row.version, archived: row.archived } : {}),
  };
  try {
    await request(
      row.id ? `/contest-reviews/${row.id}` : "/contest-reviews",
      row.id ? "PUT" : "POST",
      data,
    );
    if (disposed) return;
    if (!row.id) {
      q.value = "";
      platform.value = "all";
      status.value = "all";
      page.value = 1;
    }
    message.value = "复盘已保存。归档内容可在归档列表中查看并恢复。";
    await load();
  } catch (e) {
    if (!disposed)
      error.value = `${(e as Error).message}；草稿已保留。刷新会放弃未保存内容；网络异常时请先确认列表，再决定重试。`;
  } finally {
    if (!disposed) busy.value = false;
  }
}
function filter() {
  page.value = 1;
  message.value = "";
  load();
}
function turn(delta: number) {
  page.value += delta;
  load();
}
let ready = false,
  linkedReview = "";
async function openLinkedReview() {
  const id = String(route.query.review || "");
  if (
    !ready ||
    route.query.panel !== "reviews" ||
    id === linkedReview ||
    !/^[1-9]\d{0,9}$/.test(id) ||
    disposed ||
    busy.value
  )
    return;
  linkedReview = id;
  busy.value = true;
  try {
    const saved = (await request<ContestReview>(`/contest-reviews/${id}`)).data;
    if (!disposed) open(saved);
  } catch (e) {
    if (!disposed) error.value = (e as Error).message;
  } finally {
    if (!disposed) busy.value = false;
  }
}
onMounted(async () => {
  await load();
  ready = true;
  await openLinkedReview();
});
onActivated(openLinkedReview);
watch(() => route.query.review, openLinkedReview);
</script>
<template>
  <section class="panel contest-reviews" :aria-busy="busy">
    <div class="review-heading">
      <div>
        <h2>比赛复盘</h2>
        <p class="muted">私人记录比赛后的思考，不会生成提交或解题成绩。</p>
      </div>
      <button class="button" :disabled="busy" @click="open()">新建复盘</button>
    </div>
    <form class="review-filters" @submit.prevent="filter">
      <label
        >状态<select
          v-model="status"
          aria-label="复盘状态"
          :disabled="busy"
          @change="filter"
        >
          <option value="active">未归档</option>
          <option value="archived">已归档</option>
          <option value="all">全部</option>
        </select></label
      >
      <label
        >平台<select
          v-model="platform"
          aria-label="复盘平台筛选"
          :disabled="busy"
          @change="filter"
        >
          <option value="all">全部平台</option>
          <option v-for="p in platforms" :key="p" :value="p">{{ p }}</option>
        </select></label
      >
      <label
        >查找复盘<input
          v-model="q"
          aria-label="查找复盘"
          maxlength="100"
          placeholder="标题或赛事标识"
          :disabled="busy"
      /></label>
      <button class="secondary" :disabled="busy">筛选复盘</button
      ><button type="button" class="secondary" :disabled="busy" @click="load">
        刷新复盘
      </button>
    </form>
    <p class="muted">
      日期按北京时间填写，不能晚于今天。刷新或切换列表会放弃未保存草稿，其他客户端更新后请刷新再编辑。
    </p>
    <p v-if="error && !form" role="alert" class="error">{{ error }}</p>
    <p v-if="message" role="status" class="success">{{ message }}</p>
    <TrainingActionDialog
      v-if="form"
      :title="form.id ? '编辑复盘' : '新建复盘'"
      :busy="busy"
      wide
      split
      :count="form.problems.length"
      :dirty="JSON.stringify(form) !== formBaseline"
      @close="form = null"
    >
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <form id="review-edit-form" class="review-editor" @submit.prevent="save">
        <div class="review-editor-fields">
          <label
            >比赛标题<input
              ref="titleInput"
              v-model="form.title"
              aria-label="比赛标题"
              required
              maxlength="120"
              :disabled="busy"
          /></label>
          <div class="review-fields">
            <label
              >比赛平台<select
                v-model="form.platform"
                aria-label="比赛平台"
                :disabled="busy"
              >
                <option v-for="p in platforms" :key="p" :value="p">
                  {{ p }}
                </option>
              </select></label
            ><label
              >比赛日期<input
                v-model="form.held_on"
                aria-label="比赛日期"
                type="date"
                required
                min="2000-01-01"
                :max="today()"
                :disabled="busy"
            /></label>
          </div>
          <label
            >赛事标识（可选）<input
              v-model="form.contest_ref"
              aria-label="赛事标识"
              maxlength="120"
              placeholder="例如比赛编号；不会自动读取平台数据"
              :disabled="busy"
          /></label>
          <label
            >比赛总结<textarea
              v-model="form.summary"
              aria-label="比赛总结"
              maxlength="2000"
              rows="2"
              placeholder="哪些安排有效，哪些题目或时间分配需要回顾"
              :disabled="busy"
            ></textarea>
          </label>
          <label
            >经验与不足<textarea
              v-model="form.lessons"
              aria-label="经验与不足"
              maxlength="2000"
              rows="2"
              placeholder="记录方法、边界条件和需要巩固的知识"
              :disabled="busy"
            ></textarea>
          </label>
          <label
            >后续行动<textarea
              v-model="form.next_steps"
              aria-label="后续行动"
              maxlength="2000"
              rows="2"
              placeholder="写下下一步；具体题目可另到训练计划安排"
              :disabled="busy"
            ></textarea>
          </label>
        </div>
        <div class="review-editor-problems">
          <ProblemLinksEditor
            :key="editorKey"
            v-model="form.problems"
            :disabled="busy"
            allow-import
            @busy="linksBusy = $event"
            @error="error = $event"
          />
          <label v-if="form.id" class="checkbox"
            ><input
              v-model="form.archived"
              type="checkbox"
              :disabled="busy"
            />归档复盘</label
          >
          <p class="muted">
            三项正文各最多 2000
            字，保存为纯文本。这里只记录个人反思，不认证比赛结果。
          </p>
        </div>
      </form>
      <template #footer="{ close }"
        ><span v-if="busy" role="status">正在处理…</span
        ><button
          type="button"
          class="secondary"
          :disabled="busy"
          @click="close"
        >
          取消编辑</button
        ><button class="button" form="review-edit-form" :disabled="busy">
          保存复盘
        </button></template
      >
    </TrainingActionDialog>
    <p v-if="busy" role="status">正在读取或保存复盘…</p>
    <p v-else-if="!error && !rows.length" class="empty">
      当前范围暂无复盘。可调整筛选，或新建一篇记录比赛后的思考。
    </p>
    <ul class="review-list">
      <li v-for="row in rows" :key="row.id" :data-review-id="row.id">
        <div class="review-heading">
          <div>
            <h3 :title="row.summary">{{ row.title }}</h3>
            <p class="muted">
              {{ row.platform }} · {{ row.held_on }}（北京时间） ·
              {{ row.archived ? "已归档" : "未归档" }}
            </p>
            <p v-if="row.summary" class="review-preview" :title="row.summary">
              {{ row.summary.slice(0, 100)
              }}{{ row.summary.length > 100 ? "…" : "" }}
            </p>
          </div>
          <button
            class="secondary"
            :aria-label="`编辑复盘（${row.id}）`"
            :disabled="busy"
            @click="open(row)"
          >
            编辑复盘
          </button>
        </div>
        <details>
          <summary>阅读复盘</summary>
          <h4>比赛总结</h4>
          <p class="review-text">{{ row.summary || "尚未填写" }}</p>
          <h4>经验与不足</h4>
          <p class="review-text">{{ row.lessons || "尚未填写" }}</p>
          <h4>后续行动</h4>
          <p class="review-text">{{ row.next_steps || "尚未填写" }}</p>
          <h4>关联题目（{{ row.problems.length }}）</h4>
          <div v-for="p in row.problems" :key="p.problem_id">
            <h4>{{ p.platform }} · {{ p.key }} · {{ p.title }}</h4>
            <p class="review-text">{{ p.notes || "尚未填写逐题反思" }}</p>
          </div>
        </details>
        <details class="review-tools" @toggle="expandTools($event, row.id)">
          <summary
            title="按需查看官方比赛关联、榜单对照或提交分析；不会自动获取比赛数据。"
          >
            赛事关联与进阶分析
          </summary>
          <template v-if="toolsOpened.has(row.id)"
            ><label
              >查看工具<select
                v-model="toolModes[row.id]"
                :aria-label="`复盘工具（${row.id}）`"
                :disabled="busy"
              >
                <option v-for="t in reviewTools" :key="t.id" :value="t.id">
                  {{ t.label }}
                </option>
              </select></label
            ><KeepAlive
              ><component
                :is="selectedTool(row.id).component"
                :key="selectedTool(row.id).id"
                v-bind="selectedTool(row.id).props"
                :review="row"
                :disabled="busy"
                @busy="analysisBusy(row.id, $event)"
                @changed="officialChanged" /></KeepAlive
          ></template>
        </details>
      </li>
    </ul>
    <div class="pagination">
      <span>第 {{ page }} 页 · 共 {{ total }} 篇</span
      ><button
        class="secondary"
        :disabled="busy || page <= 1"
        @click="turn(-1)"
      >
        上一页复盘</button
      ><button
        class="secondary"
        :disabled="busy || page * 20 >= total"
        @click="turn(1)"
      >
        下一页复盘
      </button>
    </div>
  </section>
</template>
<style scoped>
.review-preview {
  font-size: 13px;
  color: var(--muted);
  line-height: 1.8;
  max-width: 72ch;
}
.review-tools {
  margin-top: 16px;
}
.review-tools > summary {
  font-size: 13px;
  color: var(--muted);
  cursor: pointer;
}
.review-tools > label {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin: 20px 0;
  font-size: 13px;
}
.review-tools select {
  width: auto;
  min-width: 180px;
  margin: 0;
}
.review-heading,
.review-actions,
.review-fields,
.review-filters {
  display: flex;
  gap: 1rem;
  align-items: flex-start;
}
.review-heading {
  justify-content: space-between;
}
.review-heading h2,
.review-heading h3 {
  margin: 0 0 0.5rem;
}
.review-heading p {
  max-width: 65ch;
}
.review-heading > button {
  flex-shrink: 0;
}
.review-filters {
  flex-wrap: wrap;
  align-items: end;
  margin: 1.5rem 0;
}
.review-filters label {
  margin: 0;
}
.review-editor {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 28px;
}
.review-editor-fields,
.review-editor-problems {
  min-width: 0;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  padding-right: 6px;
}
.review-editor-fields > label:first-child {
  margin-top: 0;
}
@media (max-width: 760px) {
  .review-editor-fields,
  .review-editor-problems {
    overflow: visible;
    padding-right: 0;
  }
  .review-editor {
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
  }
}
.review-fields > label {
  flex: 1;
  min-width: 0;
}
.review-editor textarea {
  width: 100%;
  resize: vertical;
}
.review-list {
  list-style: none;
  padding: 0;
  margin: 1.5rem 0;
}
.review-list li {
  padding: 1.5rem 0;
  border-top: 1px solid var(--line);
  overflow-wrap: anywhere;
}
.review-text {
  white-space: pre-wrap;
  max-width: 70ch;
}
.review-problems {
  margin-block: 1.5rem;
  overflow-wrap: anywhere;
}
.problem-choices {
  list-style: none;
  padding: 0;
}
.problem-choices li {
  display: flex;
  gap: 1rem;
  align-items: center;
  justify-content: space-between;
  padding-block: 0.5rem;
}
.problem-choices button {
  flex-shrink: 0;
}
.linked-problem {
  border-top: 1px solid var(--line);
  margin-top: 1rem;
  padding-top: 0.5rem;
}
summary {
  cursor: pointer;
}
.pagination {
  flex-wrap: wrap;
}
.pagination > span,
.pagination button {
  white-space: nowrap;
}
@media (max-width: 600px) {
  .review-heading {
    flex-direction: column;
  }
  .review-fields,
  .review-actions {
    flex-wrap: wrap;
  }
  .review-fields > label {
    flex-basis: 100%;
  }
  .review-filters label {
    flex: 1 1 130px;
    min-width: 0;
  }
  .pagination > span {
    flex-basis: 100%;
    text-align: right;
  }
}
</style>
