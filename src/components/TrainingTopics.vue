<script setup lang="ts">
import {
  nextTick,
  onMounted,
  onActivated,
  onUnmounted,
  ref,
  computed,
  watch,
  inject,
} from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  request,
  type TrainingTopic,
  type TopicDetail,
  type ReviewProblem,
  type TopicProblem,
} from "../api/client";
import TopicRoundsPanel from "./TopicRoundsPanel.vue";
import ProblemLinksEditor from "./ProblemLinksEditor.vue";
import TrainingBatchDialog from "./TrainingBatchDialog.vue";
import type { PlanResult } from "../api/training-planner";
import { problemOrigin } from "../utils/problemOrigin";
import { serializeProblemLinks } from "../utils/problemImport";
import TrainingActionDialog from "./TrainingActionDialog.vue";
const refreshSignal = inject("training-refresh", ref(0));
let appliedRevision = refreshSignal.value;
const batchOpen = ref(false);
const viewOpen = ref(false),
  formBaseline = ref(""),
  linksBusy = ref(false);
function planned(result: PlanResult) {
  batchOpen.value = false;
  viewOpen.value = false;
  router.push({
    path: "/workspace/training",
    query: {
      panel: "plans",
      topic: result.topic_id,
      ...(result.focus_day ? { day: result.focus_day } : {}),
    },
  });
}
const router = useRouter();
const route = useRoute();
const rows = ref<TrainingTopic[]>([]),
  total = ref(0),
  page = ref(1),
  status = ref("active"),
  q = ref("");
const ownBusy = ref(false),
  roundBusy = ref(false);
const busy = computed({
  get: () => ownBusy.value || roundBusy.value || linksBusy.value,
  set: (value: boolean) => {
    ownBusy.value = value;
  },
});
const error = ref(""),
  message = ref("");
const selected = ref<TopicDetail | null>(null);
const form = ref<{
  id: number;
  title: string;
  description: string;
  archived: boolean;
  version: number;
  problems: ReviewProblem[];
} | null>(null);
watch([refreshSignal, busy, form], () => {
  if (refreshSignal.value === appliedRevision || busy.value || form.value)
    return;
  appliedRevision = refreshSignal.value;
  if (selected.value) read(selected.value.id, viewOpen.value);
  else load();
});
const titleInput = ref<HTMLInputElement | null>(null),
  editorKey = ref(0);
let disposed = false;
onUnmounted(() => {
  disposed = true;
});
function updateRoundTopic(topic: TopicDetail) {
  selected.value = topic;
  rows.value = rows.value.map((r) => (r.id === topic.id ? topic : r));
}
async function load(keep?: TopicDetail) {
  busy.value = true;
  error.value = "";
  rows.value = [];
  total.value = 0;
  selected.value = null;
  form.value = null;
  try {
    const result = await request<TrainingTopic[]>(
      `/training-topics?${new URLSearchParams({ status: status.value, q: q.value, page: String(page.value) })}`,
    );
    if (disposed) return;
    rows.value = result.data;
    total.value = result.meta!.total;
    selected.value = keep || null;
  } catch (e) {
    if (!disposed) error.value = (e as Error).message;
  } finally {
    if (!disposed) busy.value = false;
  }
}
async function read(id: number, open = true) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  message.value = "";
  selected.value = null;
  form.value = null;
  try {
    const result = await request<TopicDetail>(`/training-topics/${id}`);
    if (!disposed) {
      selected.value = result.data;
      viewOpen.value = open;
      rows.value = rows.value.map((r) =>
        r.id === id
          ? {
              ...r,
              total_problems: result.data.total_problems,
              solved_problems: result.data.solved_problems,
            }
          : r,
      );
    }
  } catch (e) {
    if (!disposed)
      error.value = `${(e as Error).message}；旧详情已清空，可重新查看。`;
  } finally {
    if (!disposed) busy.value = false;
  }
}
function edit(row?: TopicDetail) {
  viewOpen.value = false;
  if (!row) selected.value = null;
  form.value = row
    ? { ...row, problems: row.problems.map((p) => ({ ...p })) }
    : {
        id: 0,
        title: "",
        description: "",
        archived: false,
        version: 0,
        problems: [],
      };
  editorKey.value++;
  formBaseline.value = JSON.stringify(form.value);
  error.value = "";
  message.value = "";
  nextTick(() => titleInput.value?.focus());
}
async function save() {
  if (busy.value || !form.value) return;
  busy.value = true;
  error.value = "";
  message.value = "";
  const row = form.value;
  try {
    const result = await request<TopicDetail>(
      row.id ? `/training-topics/${row.id}` : "/training-topics",
      row.id ? "PUT" : "POST",
      {
        title: row.title,
        description: row.description,
        problems: serializeProblemLinks(row.problems),
        ...(row.id ? { version: row.version, archived: row.archived } : {}),
      },
    );
    if (disposed) return;
    if (!row.id) {
      page.value = 1;
      q.value = "";
      status.value = "all";
    }
    message.value = "专题已保存。完成进度来自系统已有AC记录。";
    await load(result.data);
    viewOpen.value = true;
  } catch (e) {
    if (!disposed)
      error.value = `${(e as Error).message}；草稿已保留。刷新会放弃未保存内容，网络异常时先查看列表再决定重试。`;
  } finally {
    if (!disposed) busy.value = false;
  }
}
async function addPlan(p: TopicProblem) {
  if (
    busy.value ||
    !selected.value ||
    selected.value.archived ||
    p.solved ||
    p.plan_id
  )
    return;
  const topicId = selected.value.id;
  busy.value = true;
  error.value = "";
  message.value = "";
  try {
    await request("/training-tasks", "POST", { problem_id: p.problem_id });
    if (disposed) return;
    selected.value = (
      await request<TopicDetail>(`/training-topics/${topicId}`)
    ).data;
    message.value = "已加入训练计划，可到训练计划设置目标日期。";
  } catch (e) {
    if (!disposed)
      error.value = `${(e as Error).message}；网络异常可能已创建计划，请重新查看专题确认，已有归档计划不会自动恢复。`;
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
async function openLinkedTopic() {
  if (route.query.panel !== "topics" || busy.value) return;
  const id = Number(route.query.topic);
  if (Number.isSafeInteger(id) && id > 0 && selected.value?.id !== id)
    await read(id);
}
onMounted(async () => {
  await load();
  await openLinkedTopic();
});
onActivated(async () => {
  if (busy.value) return;
  if (route.query.topic) await openLinkedTopic();
  else if (!form.value && !selected.value) await load();
});
watch(() => route.query.topic, openLinkedTopic);
</script>
<template>
  <section class="panel training-topics" :aria-busy="busy">
    <div class="topic-heading">
      <div>
        <h2>按专题组织个人训练</h2>
        <p class="muted">
          每人最多100个专题（含归档），每个最多100题。完成状态只取当前已验证账号的真实同步过题记录，手工AC不计入，保存专题不会创建成绩。
        </p>
      </div>
      <button class="button" :disabled="busy" @click="edit()">新建专题</button>
    </div>
    <form class="topic-filters" @submit.prevent="filter">
      <label
        >状态<select
          v-model="status"
          aria-label="专题状态"
          :disabled="busy"
          @change="filter"
        >
          <option value="active">未归档</option>
          <option value="archived">已归档</option>
          <option value="all">全部</option>
        </select></label
      >
      <label
        >查找专题<input
          v-model="q"
          aria-label="查找专题"
          maxlength="100"
          placeholder="专题标题"
          :disabled="busy"
      /></label>
      <button class="secondary" :disabled="busy">筛选专题</button
      ><button type="button" class="secondary" :disabled="busy" @click="load()">
        刷新专题
      </button>
    </form>
    <p class="muted">
      个人私有内容。刷新、查看其他专题或切换列表会放弃未保存草稿。专题备注与题库笔记、训练计划备注独立。
    </p>
    <p v-if="error && !form && !viewOpen" role="alert" class="error">
      {{ error }}
    </p>
    <p v-if="message" role="status" class="success">{{ message }}</p>
    <TrainingActionDialog
      v-if="form"
      :title="form.id ? '编辑专题' : '新建专题'"
      :busy="busy"
      wide
      split
      :count="form.problems.length"
      :dirty="JSON.stringify(form) !== formBaseline"
      @close="
        form = null;
        viewOpen = false;
      "
    >
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <form id="topic-edit-form" class="topic-editor" @submit.prevent="save">
        <div class="topic-editor-fields">
          <label
            >专题标题<input
              ref="titleInput"
              v-model="form.title"
              aria-label="专题标题"
              maxlength="120"
              required
              :disabled="busy"
          /></label>
          <label
            >专题说明<textarea
              v-model="form.description"
              aria-label="专题说明"
              maxlength="2000"
              rows="3"
              :disabled="busy"
            ></textarea>
          </label>
          <label v-if="form.id" class="checkbox"
            ><input
              v-model="form.archived"
              type="checkbox"
              :disabled="busy"
            />归档专题</label
          >
          <p class="muted">
            题目导入与表单一起保存，已有题库标题和笔记保留。取消不会创建题目。
          </p>
        </div>
        <div class="topic-editor-problems">
          <ProblemLinksEditor
            :key="editorKey"
            v-model="form.problems"
            :disabled="busy"
            :max-count="100"
            notes-label="逐题备注"
            context-label="专题"
            allow-import
            @busy="linksBusy = $event"
            @error="error = $event"
          />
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
          取消专题编辑</button
        ><button class="button" form="topic-edit-form" :disabled="busy">
          保存专题
        </button></template
      >
    </TrainingActionDialog>
    <p v-if="busy" role="status">正在读取或保存专题…</p>
    <p v-else-if="!error && !rows.length" class="empty">
      当前范围暂无专题。新建一个专题，从个人题库选择想要集中训练的题目。
    </p>
    <ul class="topic-list">
      <li v-for="row in rows" :key="row.id" :data-topic-id="row.id">
        <div>
          <h3>{{ row.title }}</h3>
          <p class="muted">
            {{ row.archived ? "已归档" : "未归档" }} · 已通过{{
              row.solved_problems
            }}
            / {{ row.total_problems }}题{{
              !row.total_problems ? " · 尚未选题" : ""
            }}
          </p>
        </div>
        <button
          class="secondary"
          :disabled="busy"
          :aria-label="`查看专题（${row.id}）`"
          @click="read(row.id)"
        >
          查看专题
        </button>
      </li>
    </ul>
    <TrainingActionDialog
      v-if="selected && viewOpen && !form && !batchOpen"
      title="查看专题"
      :busy="busy"
      wide
      :count="selected.total_problems"
      @close="viewOpen = false"
    >
      <section class="topic-detail" aria-label="专题详情">
        <div class="topic-heading">
          <div>
            <h3>{{ selected.title }}</h3>
            <p>
              已通过{{ selected.solved_problems }} /
              {{ selected.total_problems }}题 ·
              {{ selected.archived ? "已归档" : "未归档" }}
            </p>
          </div>
          <button class="secondary" :disabled="busy" @click="edit(selected)">
            编辑专题
          </button>
          <button
            v-if="!selected.archived && selected.problems.length"
            class="button"
            :disabled="busy"
            @click="
              batchOpen = true;
              viewOpen = false;
            "
          >
            批量安排训练
          </button>
        </div>
        <p class="topic-text">
          {{ selected.description || "尚未填写专题说明" }}
        </p>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <p v-if="!selected.problems.length" class="empty">
          此专题尚未选题，可编辑后从个人题库关联。
        </p>
        <TopicRoundsPanel
          :key="selected.id"
          :topic="selected"
          :disabled="busy"
          @busy="roundBusy = $event"
          @updated="updateRoundTopic"
        />
        <ol class="topic-problems">
          <li
            v-for="p in selected.problems"
            :key="p.problem_id"
            :data-topic-problem="p.problem_id"
          >
            <div class="topic-problem-copy">
              <h4>{{ p.platform }} · {{ p.key }} · {{ p.title }}</h4>
              <div class="topic-problem-meta">
                <a
                  v-if="problemOrigin(p.platform, p.key)"
                  :href="problemOrigin(p.platform, p.key)!"
                  target="_blank"
                  rel="noopener noreferrer"
                  >前往原题</a
                >
                <span>
                  {{ p.solved ? "已通过" : "待核对"
                  }}<span v-if="p.plan_id">
                    ·
                    {{
                      p.plan_archived
                        ? "已有归档计划，需到训练计划切换已归档查看"
                        : "已有训练计划"
                    }}</span
                  >
                </span>
              </div>
              <details v-if="p.notes" class="topic-row-notes">
                <summary>逐题备注</summary>
                <p class="topic-text">{{ p.notes }}</p>
              </details>
            </div>
            <button
              v-if="!p.solved && !p.plan_id && !selected.archived"
              class="secondary"
              :disabled="busy"
              :aria-label="`加入计划（${p.problem_id}）`"
              @click="addPlan(p)"
            >
              加入训练计划
            </button>
          </li>
        </ol>
        <button
          class="secondary"
          :disabled="busy"
          @click="router.push('/workspace/training')"
        >
          查看训练计划
        </button>
      </section>
    </TrainingActionDialog>
    <TrainingBatchDialog
      v-if="batchOpen && selected && !selected.archived"
      :key="selected.id"
      :source="{ kind: 'topic', topic_id: selected.id }"
      @close="
        batchOpen = false;
        viewOpen = true;
      "
      @busy="roundBusy = $event"
      @done="planned"
    />
    <div v-if="total > 20" class="pagination">
      <span>第{{ page }}页 · 共{{ total }}个专题</span
      ><button
        class="secondary"
        :disabled="busy || page <= 1"
        @click="turn(-1)"
      >
        上一页专题</button
      ><button
        class="secondary"
        :disabled="busy || page * 20 >= total"
        @click="turn(1)"
      >
        下一页专题
      </button>
    </div>
  </section>
</template>
<style scoped>
.topic-heading,
.topic-filters,
.topic-actions {
  display: flex;
  gap: 1rem;
  align-items: flex-start;
}
.topic-heading {
  justify-content: space-between;
}
.topic-heading button {
  flex-shrink: 0;
}
h2,
h3 {
  margin: 0 0 0.5rem;
}
.topic-heading p {
  max-width: 65ch;
}
.topic-filters {
  flex-wrap: wrap;
  align-items: end;
  margin: 1.5rem 0;
}
.topic-filters label {
  margin: 0;
}
.topic-editor {
  display: grid;
  grid-template-columns: minmax(240px, 0.85fr) minmax(0, 1.4fr);
  gap: 28px;
}
.topic-editor-fields,
.topic-editor-problems {
  min-width: 0;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  padding-right: 6px;
}
.topic-editor-fields > label:first-child {
  margin-top: 0;
}
.topic-editor-fields > p {
  font-size: 13px;
  line-height: 1.7;
}
textarea {
  width: 100%;
  resize: vertical;
}
.topic-list {
  list-style: none;
  padding: 0;
}
.topic-list > li {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  border-top: 1px solid var(--line);
  padding: 1.5rem 0;
  overflow-wrap: anywhere;
}
.topic-list button {
  flex-shrink: 0;
  align-self: start;
}
.topic-text {
  white-space: pre-wrap;
  max-width: 70ch;
  overflow-wrap: anywhere;
}
.topic-detail {
  padding: 0;
}
.topic-problems li {
  border-top: 1px solid var(--line);
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: 12px;
  padding: 14px 0;
}
.topic-problem-copy {
  min-width: 0;
}
.topic-problem-meta {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 13px;
  margin-top: 8px;
}
.topic-row-notes summary {
  font-size: 12px;
  color: var(--muted);
  cursor: pointer;
  padding: 8px 0 0;
}
.topic-problems {
  list-style: none;
  padding: 0;
}
.topic-problems > li > button {
  font-size: 12px;
  padding: 8px 12px;
  min-height: 36px;
}
.topic-problems h4 {
  font:
    600 14px "Segoe UI",
    "Microsoft YaHei",
    sans-serif;
  margin: 0 0 8px;
}
.topic-problems p {
  font-size: 13px;
  margin: 6px 0;
}
.topic-detail .topic-heading {
  flex-wrap: wrap;
}
.topic-detail .topic-heading > div {
  flex: 1;
  min-width: 220px;
}
.topic-problems {
  padding-left: 1.5rem;
}
.topic-problems li {
  padding-block: 1rem;
  overflow-wrap: anywhere;
}
.pagination {
  flex-wrap: wrap;
}
@media (max-width: 600px) {
  .topic-editor-fields,
  .topic-editor-problems {
    overflow: visible;
    padding-right: 0;
  }
  .topic-problems li {
    grid-template-columns: minmax(0, 1fr);
  }
  .topic-problems > li > button {
    justify-self: start;
  }
  .topic-editor {
    grid-template-columns: minmax(0, 1fr);
    gap: 20px;
  }
  .topic-heading,
  .topic-actions {
    flex-wrap: wrap;
  }
  .topic-filters label {
    min-width: 0;
    flex: 1 1 130px;
  }
  .topic-list > li {
    flex-wrap: wrap;
  }
  .pagination > span {
    flex-basis: 100%;
  }
}
</style>
