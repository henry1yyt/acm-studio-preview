<script setup lang="ts">
import {
  computed,
  onActivated,
  onDeactivated,
  onMounted,
  onUnmounted,
  ref,
  watch,
} from "vue";
import { request } from "../api/client";
import TrainingScheduleCalendar from "./TrainingScheduleCalendar.vue";
import ProblemImportInput from "./ProblemImportInput.vue";
import type { ProblemImportEntry } from "../utils/problemImport";
import {
  beijingDate,
  type PlanDraft,
  type PlanPreview,
  type PlanResult,
  type PlanSource,
} from "../api/training-planner";

const props = defineProps<{ source: PlanSource }>();
const emit = defineEmits<{
  done: [result: PlanResult];
  close: [];
  busy: [busy: boolean];
}>();
const title = ref("我的训练题单"),
  entries = ref<ProblemImportEntry[]>([]);
const existingDates = ref<"preserve" | "replace">(
  props.source.kind === "topic" ? "replace" : "preserve",
);
function addEntries(values: ProblemImportEntry[]) {
  const seen = new Set(
    entries.value.map((p) => p.platform + ":" + p.original_id),
  );
  const fresh = values.filter(
    (p) => !seen.has(p.platform + ":" + p.original_id),
  );
  if (entries.value.length + fresh.length > 100) {
    error.value = "每份题单最多100题，请减少导入数量。";
    return;
  }
  entries.value.push(...fresh);
  selection.value = undefined;
}
const arrange = ref(true),
  start = ref(beijingDate()),
  rate = ref("1/1");
const count = ref(1),
  days = ref(1),
  selection = ref<string[] | undefined>();
const trainingDates = ref<string[]>([]),
  dailyCount = ref(1);
const preview = ref<PlanPreview | null>(null),
  signature = ref("");
const busy = ref(false),
  error = ref(""),
  completed = ref<PlanResult | null>(null);
const requestId = ref(crypto.randomUUID().replaceAll("-", ""));
const rates = [
  { id: "1/1", label: "每天一道" },
  { id: "2/1", label: "每天两道" },
  { id: "1/2", label: "两天一道" },
  { id: "3/7", label: "每周三道" },
  { id: "custom", label: "自定义" },
  { id: "calendar", label: "日历选训练日" },
];
const draft = computed<PlanDraft>(() => {
  const cadence =
    rate.value === "custom"
      ? [count.value, days.value]
      : rate.value.split("/").map(Number);
  return {
    ...props.source,
    ...(props.source.kind === "quick"
      ? {
          title: title.value,
          problem_entries: entries.value,
        }
      : {}),
    schedule: arrange.value
      ? rate.value === "calendar"
        ? {
            start_date: trainingDates.value[0] || start.value,
            count: dailyCount.value,
            days: 1,
            training_dates: trainingDates.value,
          }
        : { start_date: start.value, count: cadence[0]!, days: cadence[1]! }
      : null,
    existing_dates: arrange.value ? existingDates.value : "preserve",
    ...(selection.value ? { selection: selection.value } : {}),
  };
});
const serialized = computed(() => JSON.stringify(draft.value));
const dirty = computed(() => serialized.value !== signature.value);
const canPreview = computed(
  () =>
    !busy.value &&
    (!arrange.value ||
      rate.value !== "calendar" ||
      trainingDates.value.length > 0) &&
    (props.source.kind !== "quick" ||
      (!!entries.value.length && !!title.value.trim())),
);
const states: Record<string, string> = {
  schedule: "将安排",
  reschedule: "将调整日期",
  dated: "保留原日期",
  archived: "保留归档",
  solved: "真实已通过",
  unselected: "未选择",
  collect: "仅收藏",
};
let active = true,
  disposed = false;
onActivated(() => {
  active = true;
});
onDeactivated(() => {
  active = false;
});
onUnmounted(() => {
  disposed = true;
  emit("busy", false);
});
watch(busy, (value) => emit("busy", value));
watch(serialized, () => {
  requestId.value = crypto.randomUUID().replaceAll("-", "");
  error.value = "";
  completed.value = null;
});
function choose(key: string, checked: boolean) {
  const current = selection.value || preview.value!.rows.map((p) => p.key);
  selection.value = checked
    ? [...new Set([...current, key])]
    : current.filter((p) => p !== key);
}
async function readPreview() {
  if (!canPreview.value) return;
  busy.value = true;
  error.value = "";
  const data = draft.value,
    snapshot = serialized.value;
  try {
    const result = await request<PlanPreview>(
      "/training-batches/preview",
      "POST",
      data,
    );
    if (!disposed && snapshot === serialized.value) {
      preview.value = result.data;
      signature.value = snapshot;
    }
  } catch (e) {
    if (!disposed) error.value = (e as Error).message;
  } finally {
    if (!disposed) busy.value = false;
  }
}
async function apply() {
  if (busy.value || dirty.value || !preview.value) return;
  busy.value = true;
  error.value = "";
  try {
    const result = await request<PlanResult>(
      "/training-batches/apply",
      "POST",
      {
        ...draft.value,
        request_id: requestId.value,
        preview_token: preview.value.preview_token,
      },
    );
    if (!disposed) {
      completed.value = result.data;
      if (active) {
        busy.value = false;
        emit("done", {
          ...result.data,
          focus_day:
            preview.value?.rows.find((row) =>
              ["schedule", "reschedule"].includes(row.state),
            )?.due_date ||
            preview.value?.rows.find((row) => row.due_date)?.due_date ||
            undefined,
        });
      }
    }
  } catch (e) {
    if (!disposed)
      error.value = `${(e as Error).message}。草稿保留；网络中断可直接重试同一次确认。`;
  } finally {
    if (!disposed) busy.value = false;
  }
}
onMounted(() => {
  if (props.source.kind !== "quick") readPreview();
});
</script>

<template>
  <section class="batch-planner" aria-label="题单导入与排期" :aria-busy="busy">
    <header class="batch-heading">
      <div>
        <h3>
          {{
            props.source.kind === "quick"
              ? "整理题目，安排一份题单"
              : preview?.title || "为题单安排训练"
          }}
        </h3>
        <p>先预览，再保存。已归档和真实已过题保持；已有日期按下方选项处理。</p>
      </div>
    </header>
    <form @submit.prevent="readPreview">
      <fieldset :disabled="busy" class="batch-fields">
        <div v-if="props.source.kind === 'quick'" class="batch-quick">
          <label
            >题单名称<input
              v-model="title"
              maxlength="120"
              required
              aria-label="快速题单名称"
          /></label>
          <div class="batch-keys">
            <ProblemImportInput
              :disabled="busy"
              :max-count="100"
              platform-label="快速题单平台"
              @add="addEntries"
            />
            <p class="batch-entry-count" role="status">
              已加入 {{ entries.length }} / 100 题
            </p>
            <details v-if="entries.length">
              <summary>查看待导入题目（{{ entries.length }}题）</summary>
              <ul class="batch-entry-list">
                <li
                  v-for="(p, i) in entries"
                  :key="p.platform + ':' + p.original_id"
                >
                  <span
                    >{{ p.platform }}:{{ p.original_id }} · {{ p.title }}</span
                  ><button
                    type="button"
                    class="text-button"
                    @click="
                      entries.splice(i, 1);
                      selection = undefined;
                    "
                    :disabled="busy"
                  >
                    移除
                  </button>
                </li>
              </ul>
            </details>
          </div>
        </div>
        <label v-if="props.source.kind !== 'topic'" class="batch-toggle"
          ><input v-model="arrange" type="checkbox" />同时安排训练日期</label
        >
        <template v-if="arrange">
          <fieldset class="existing-date-options">
            <legend>已有训练日期</legend>
            <label
              ><input
                v-model="existingDates"
                type="radio"
                value="replace"
              />重新安排选中题目已有的日期</label
            ><label
              ><input
                v-model="existingDates"
                type="radio"
                value="preserve"
              />保留原日期，仅补未安排的题</label
            >
          </fieldset>
          <div class="batch-schedule-layout">
            <TrainingScheduleCalendar
              :start="start"
              :dates="trainingDates"
              :manual="rate === 'calendar'"
              :disabled="busy"
              :stale="dirty"
              :rows="preview?.rows || []"
              @start="start = $event"
              @dates="trainingDates = $event"
            />
            <div class="batch-schedule-settings">
              <label v-if="rate !== 'calendar'"
                >从哪天开始<input
                  v-model="start"
                  type="date"
                  min="2000-01-01"
                  max="2100-12-31"
                  required
                  aria-label="排期开始日期"
              /></label>
              <fieldset class="rate-options">
                <legend>训练节奏</legend>
                <div>
                  <button
                    v-for="option in rates"
                    :key="option.id"
                    type="button"
                    class="secondary"
                    :aria-pressed="rate === option.id"
                    @click="rate = option.id"
                  >
                    {{ option.label }}
                  </button>
                </div>
              </fieldset>
              <div v-if="rate === 'custom'" class="batch-custom">
                <label
                  >每几天<input
                    v-model.number="days"
                    type="number"
                    min="1"
                    max="30"
                    required
                    aria-label="自定义周期天数" /></label
                ><label
                  >安排几题<input
                    v-model.number="count"
                    type="number"
                    min="1"
                    max="10"
                    required
                    aria-label="自定义周期题数"
                /></label>
              </div>
              <label v-if="rate === 'calendar'"
                >每个训练日安排几题<input
                  v-model.number="dailyCount"
                  type="number"
                  min="1"
                  max="10"
                  required
                  aria-label="所选训练日每天题数"
              /></label>
              <p class="batch-help">
                {{
                  rate === "calendar"
                    ? "在日历勾选训练日，题目按先后日期和题单顺序分配。天数不够时会提示补选，不会自动排到其他日期。"
                    : "按题单顺序分配选中题目；已有日期按选项保留或重排。“每周三道”每7天3题，间隔2、2、3天。"
                }}日期均为北京时间。
              </p>
            </div>
          </div>
        </template>
        <p v-else class="batch-help">
          仅保存为个人题单，之后可随时批量安排。导入不会生成提交或过题成绩。
        </p>
      </fieldset>
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <div class="batch-actions">
        <button class="secondary" :disabled="!canPreview">
          {{
            busy ? "正在处理…" : preview ? "更新日期预览" : "预览安排"
          }}</button
        ><span v-if="preview && dirty" role="status" class="muted"
          >设置已修改，请更新预览后确认。</span
        >
      </div>
    </form>
    <div v-if="preview" class="batch-results">
      <div class="batch-summary">
        <strong>{{
          arrange
            ? `将安排 ${preview.scheduled} 题`
            : `收藏 ${preview.rows.length} 题`
        }}</strong
        ><span v-if="arrange"
          >新增 {{ preview.created_tasks }} 项计划 · 为
          {{ preview.updated_tasks }} 项已有计划更新日期</span
        >
      </div>
      <p class="batch-help">
        共
        {{ preview.rows.length }}
        题；下方勾选控制本次安排范围，已通过和归档项保持。{{
          existingDates === "replace"
            ? "原日期与新日期对照如下。"
            : "保留已有日期。"
        }}
      </p>
      <div class="batch-preview" :class="{ 'is-stale': dirty }">
        <table>
          <thead>
            <tr>
              <th>安排</th>
              <th>题目</th>
              <th>日期 / 状态</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in preview.rows" :key="p.key">
              <td>
                <input
                  type="checkbox"
                  :aria-label="`安排 ${p.key}`"
                  :checked="selection ? selection.includes(p.key) : true"
                  :disabled="busy || !arrange"
                  @change="
                    choose(p.key, ($event.target as HTMLInputElement).checked)
                  "
                />
              </td>
              <td>
                <span>{{ p.title }}</span
                ><small>{{ p.key }}</small>
              </td>
              <td>
                <del v-if="p.previous_due_date">{{ p.previous_due_date }}</del
                ><span>{{ p.due_date || "—" }}</span
                ><small>{{ states[p.state] || p.state }}</small>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="batch-confirm">
        <p>
          {{
            arrange
              ? "确认后直接进入这份题单的训练安排。"
              : "确认后进入个人专题查看题单。"
          }}
        </p>
        <button
          class="button"
          :disabled="busy || dirty || !!completed"
          @click="apply"
        >
          {{
            busy ? "正在保存…" : arrange ? "确认并查看训练安排" : "确认收藏题单"
          }}
        </button>
      </div>
    </div>
    <RouterLink
      v-if="completed"
      :to="{
        path: '/workspace/training',
        query: {
          panel: arrange ? 'plans' : 'topics',
          topic: completed.topic_id,
        },
      }"
      >已保存，查看结果</RouterLink
    >
  </section>
</template>

<style scoped>
.batch-planner {
  margin: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px 28px;
  align-items: start;
}
.batch-heading {
  grid-column: 1/-1;
}
.batch-planner > form,
.batch-results {
  min-width: 0;
  max-height: calc(100dvh - 240px);
  overflow: auto;
  overscroll-behavior: contain;
  padding-right: 6px;
}
.batch-results {
  position: sticky;
  top: 0;
}
.batch-results .batch-preview {
  max-height: calc(100dvh - 470px);
  min-height: 140px;
}
.batch-planner .batch-schedule-layout {
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
}
.batch-results .batch-summary {
  padding-top: 0;
}
.batch-results .batch-confirm {
  display: block;
}
.batch-results .batch-confirm button {
  width: 100%;
}
.batch-schedule-settings {
  min-width: 0;
}
.batch-heading,
.batch-cadence,
.batch-custom,
.batch-actions,
.batch-confirm,
.batch-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 20px;
}
.batch-heading {
  align-items: start;
  justify-content: space-between;
}
.batch-heading > div {
  flex: 1;
  min-width: 0;
}
.batch-heading h3 {
  margin: 0 0 8px;
  overflow-wrap: anywhere;
}
.batch-heading p,
.batch-help,
.batch-confirm p {
  color: var(--muted);
  font-size: 13px;
  line-height: 1.7;
  max-width: 75ch;
}
.batch-heading p {
  margin: 0;
}
.batch-schedule-layout {
  display: grid;
  grid-template-columns: minmax(280px, 340px) minmax(0, 1fr);
  gap: 28px;
  align-items: start;
}
.batch-schedule-settings > label {
  margin-bottom: 20px;
}
.batch-schedule-settings input {
  max-width: 220px;
}
.batch-fields {
  border: 0;
  padding: 0;
  margin: 20px 0;
  min-width: 0;
}
.batch-quick {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 12px 20px;
}
.batch-keys {
  grid-column: 1 / -1;
}
.batch-quick textarea {
  width: 100%;
  resize: vertical;
}
.batch-keys small {
  display: block;
  font-size: 12px;
  color: var(--muted);
  margin-top: 6px;
}
.batch-toggle {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
  margin: 12px 0 20px;
}
.batch-toggle input,
.batch-preview input {
  width: 18px;
  height: 18px;
  margin: 0;
  accent-color: var(--teal);
}
.batch-cadence {
  align-items: start;
}
.batch-cadence > label {
  min-width: 160px;
}
.rate-options {
  border: 0;
  margin: 0;
  padding: 0;
  min-width: 0;
  flex: 1;
}
.rate-options legend {
  font-size: 13px;
  margin-bottom: 8px;
}
.rate-options > div {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.rate-options button[aria-pressed="true"] {
  background: var(--ink);
  color: var(--surface);
}
.batch-custom input {
  max-width: 160px;
}
.batch-actions {
  margin: 12px 0;
}
.batch-summary {
  padding: 16px 0 0;
  font-size: 14px;
}
.batch-summary span {
  color: var(--muted);
  font-size: 13px;
}
.batch-preview {
  max-height: 260px;
  overflow: auto;
  border-block: 1px solid var(--line);
}
.batch-preview table {
  width: 100%;
  font-size: 13px;
  table-layout: fixed;
}
.batch-preview th {
  position: sticky;
  top: 0;
  background: var(--surface);
  z-index: 1;
}
.batch-preview th,
.batch-preview td {
  padding: 12px 8px;
}
.batch-preview small {
  display: block;
  color: var(--muted);
  margin-top: 4px;
}
.batch-preview td {
  overflow-wrap: anywhere;
}
.batch-preview th:first-child,
.batch-preview td:first-child {
  min-width: 0;
  width: 48px;
}
.batch-preview th:last-child,
.batch-preview td:last-child {
  width: 150px;
}
.batch-preview.is-stale {
  opacity: 0.65;
}
.batch-confirm {
  justify-content: space-between;
  margin-top: 16px;
  position: sticky;
  bottom: 0;
  z-index: 2;
  background: var(--surface);
  padding: 14px 0;
  border-top: 1px solid var(--line);
}
.existing-date-options {
  border: 0;
  padding: 0;
  margin: 16px 0;
}
.existing-date-options legend {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 8px;
}
.existing-date-options label {
  display: inline-flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  margin: 4px 20px 4px 0;
  font-size: 13px;
}
.existing-date-options input {
  width: auto;
  margin: 0;
}
.batch-entry-count {
  font-size: 13px;
  font-weight: 650;
}
.batch-entry-list {
  max-height: 180px;
  overflow: auto;
  list-style: none;
  padding: 0;
  font-size: 13px;
}
.batch-entry-list li {
  display: flex;
  gap: 12px;
  justify-content: space-between;
  padding: 8px 0;
  border-top: 1px solid var(--line);
}
.batch-entry-list span {
  overflow-wrap: anywhere;
}
.batch-entry-list button {
  flex: none;
}
.batch-preview del {
  display: block;
  color: var(--muted);
  font-size: 12px;
}
.batch-quick {
  grid-template-columns: minmax(0, 1fr);
}
@media (max-width: 950px) {
  .batch-planner {
    grid-template-columns: minmax(0, 1fr);
  }
  .batch-planner > form,
  .batch-results {
    max-height: none;
    overflow: visible;
    padding-right: 0;
  }
  .batch-results {
    position: static;
  }
  .batch-results .batch-preview {
    max-height: 280px;
  }
}
@media (max-width: 600px) {
  .batch-quick {
    grid-template-columns: minmax(0, 1fr);
  }
  .batch-schedule-layout {
    grid-template-columns: minmax(0, 1fr);
    gap: 20px;
  }
  .batch-cadence > label,
  .rate-options {
    flex-basis: 100%;
  }
  .batch-preview th:first-child,
  .batch-preview td:first-child {
    width: 38px;
  }
  .batch-preview th:last-child,
  .batch-preview td:last-child {
    width: 105px;
  }
  .batch-confirm .button {
    width: 100%;
  }
}
</style>
