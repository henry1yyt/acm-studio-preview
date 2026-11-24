<script setup lang="ts">
import {
  computed,
  inject,
  nextTick,
  onActivated,
  onUnmounted,
  ref,
  watch,
} from "vue";
import { useRoute, useRouter } from "vue-router";
import { request, type Problem, type TrainingTask } from "../api/client";
import TrainingBatchDialog from "./TrainingBatchDialog.vue";
import TrainingCalendar from "./TrainingCalendar.vue";
import TrainingAddDialog from "./TrainingAddDialog.vue";
import TrainingActionDialog from "./TrainingActionDialog.vue";
import { problemOrigin } from "../utils/problemOrigin";
import {
  beijingDate,
  type PlanResult,
  type TrainingCalendarData,
} from "../api/training-planner";
type Choice = Pick<Problem, "id" | "key" | "title" | "solved">;
const route = useRoute();
const router = useRouter();
const when = ref("day"),
  scopedTopic = ref<{ id: number; title: string } | null>(null);
const day = ref(beijingDate()),
  month = ref(day.value.slice(0, 7));
const calendar = ref<TrainingCalendarData | null>(null);
const calendarOpen = ref(false),
  calendarToggle = ref<HTMLButtonElement | null>(null);
function closeMobileCalendar() {
  calendarOpen.value = false;
  if (window.matchMedia("(max-width: 860px)").matches)
    nextTick(() => calendarToggle.value?.focus());
}
const topicFilter = computed(() => String(route.query.topic || ""));
const batchOpen = ref(false),
  batchBusy = ref(false);
const topics = ref<{ id: number; title: string }[]>([]);
const ranges = [
  { id: "day", label: "所选日期" },
  { id: "all", label: "全部日期" },
  { id: "week", label: "未来7天" },
  { id: "overdue", label: "已逾期" },
  { id: "unscheduled", label: "待排期" },
];
async function openBatch() {
  if (batchOpen.value) {
    batchOpen.value = false;
    return;
  }
  adding.value = false;
  batchBusy.value = true;
  try {
    const result = await request<{ id: number; title: string }[]>(
      "/training-topics?size=100",
    );
    if (disposed) return;
    topics.value = result.data;
    batchOpen.value = true;
  } catch (e) {
    if (!disposed) error.value = (e as Error).message;
  } finally {
    if (!disposed) batchBusy.value = false;
  }
}
function planned(result: PlanResult) {
  batchOpen.value = false;
  status.value = "open";
  q.value = "";
  page.value = 1;
  when.value = "day";
  const focusDay = result.focus_day || beijingDate();
  day.value = focusDay;
  month.value = focusDay.slice(0, 7);
  message.value = "排期已保存，日历中可以查看每一天的安排。";
  if (
    topicFilter.value === String(result.topic_id) &&
    route.query.day === focusDay
  )
    refresh();
  else
    router.push({
      path: "/workspace/training",
      query: {
        panel: result.arranged ? "plans" : "topics",
        topic: result.topic_id,
        day: focusDay,
      },
    });
}
function dateLabel(value: string | null) {
  if (!value) return "待排期";
  const today = beijingDate();
  return value === today
    ? `${value} · 今天`
    : `${value}${value < today ? " · 已逾期" : ""}`;
}
const adding = ref(false);
const addBusy = ref(false);
const refreshSignal = inject("training-refresh", ref(0));
let appliedRevision = refreshSignal.value;
async function added(value: string | null) {
  adding.value = false;
  status.value = "all";
  when.value = value ? "day" : "unscheduled";
  day.value = value || beijingDate();
  month.value = day.value.slice(0, 7);
  if (topicFilter.value)
    await router.replace({
      path: "/workspace/training",
      query: { panel: "plans", day: day.value },
    });
  status.value = "all";
  when.value = value ? "day" : "unscheduled";
  await refresh();
  message.value = "已加入训练计划，通过状态由真实记录核对。";
}
const draft = ref({ due_date: "", notes: "" });
function setDeadline(days: number) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  const date = new Date(
    `${part("year")}-${part("month")}-${part("day")}T00:00:00Z`,
  );
  date.setUTCDate(date.getUTCDate() + days);
  draft.value.due_date = date.toISOString().slice(0, 10);
}
const focused = computed(() => route.query.problem !== undefined);
const focusedId = computed(() => {
  const text = String(route.query.problem || "");
  return /^[1-9]\d*$/.test(text) && Number.isSafeInteger(Number(text))
    ? Number(text)
    : 0;
});
const rows = ref<TrainingTask[]>([]),
  problems = ref<Choice[]>([]),
  selected = ref(0);
const status = ref("open"),
  q = ref(""),
  page = ref(1),
  total = ref(0);
const loading = ref(false),
  saving = ref(false),
  error = ref(""),
  message = ref("");
const busy = computed(
  () => loading.value || saving.value || batchBusy.value || addBusy.value,
);
const edit = ref<{
  id: number;
  version: number;
  notes: string;
  due_date: string;
  archived: boolean;
} | null>(null);
const editBaseline = ref("");
const editDirty = computed(() => !!edit.value && JSON.stringify(edit.value) !== editBaseline.value);
const editTask = computed(() => rows.value.find((task) => task.id === edit.value?.id));
watch([refreshSignal, busy, adding, batchOpen, edit], () => {
  if (refreshSignal.value === appliedRevision) return;
  if (edit.value) {
    message.value = "过题同步已更新。当前编辑已保留，保存或取消后会刷新计划。";
  } else if (!busy.value && !adding.value && !batchOpen.value) {
    appliedRevision = refreshSignal.value;
    refresh();
  }
});
function canChange() {
  return (
    !busy.value &&
    (!editDirty.value ||
      window.confirm("当前计划有未保存的修改，放弃修改并切换查看？"))
  );
}
function openAdd(event: MouseEvent) {
  if (!canChange()) return;
  edit.value = null;
  const menu = (event.currentTarget as HTMLElement).closest("details");
  if (menu) menu.open = false;
  adding.value = true;
}
function chooseDay(value: string) {
  if (when.value === "day" && value === day.value) {
    closeMobileCalendar();
    return;
  }
  if (!canChange()) return;
  closeMobileCalendar();
  message.value = "";
  day.value = value;
  month.value = value.slice(0, 7);
  when.value = "day";
  change();
}
function chooseMonth(value: string) {
  if (canChange()) {
    month.value = value;
    refresh();
  }
}
function chooseRange(event: Event) {
  const select = event.target as HTMLSelectElement;
  if (!canChange()) {
    select.value = when.value;
    return;
  }
  when.value = select.value;
  change();
}
const dateHeading = computed(() =>
  when.value === "day"
    ? `${day.value}${day.value === (calendar.value?.today || beijingDate()) ? " · 今天" : ""}`
    : ranges.find((r) => r.id === when.value)?.label || "训练安排",
);
let generation = 0,
  disposed = false;
onUnmounted(() => {
  generation++;
  disposed = true;
});
async function refresh(openFocused = false) {
  const id = ++generation;
  loading.value = true;
  error.value = "";
  rows.value = [];
  calendar.value = null;
  scopedTopic.value = null;
  edit.value = null;
  if (focused.value) {
    problems.value = [];
    selected.value = 0;
  }
  try {
    if (focused.value) {
      if (!focusedId.value)
        throw new Error(
          "题目链接无效，请返回完整训练计划或从本人题库重新选择。",
        );
      const result = await request<{
        problem: Choice;
        task: TrainingTask | null;
      }>(`/problems/${focusedId.value}/training-context`);
      if (id === generation) {
        problems.value = [result.data.problem];
        selected.value = result.data.problem.id;
        rows.value = result.data.task ? [result.data.task] : [];
        total.value = rows.value.length;
        if (openFocused && result.data.task) begin(result.data.task);
      }
      return;
    }
    const scope: Record<string, string> = topicFilter.value
      ? { topic_id: topicFilter.value }
      : {};
    const [result, monthResult] = await Promise.all([
      request<TrainingTask[]>(
        `/training-tasks?${new URLSearchParams({ status: status.value, q: q.value, page: String(page.value), when: when.value === "day" ? "all" : when.value, ...(when.value === "day" ? { day: day.value } : {}), ...scope })}`,
      ),
      request<TrainingCalendarData>(
        `/training-tasks/calendar?${new URLSearchParams({ month: month.value, ...scope })}`,
      ),
    ]);
    if (id === generation) {
      rows.value = result.data;
      total.value = result.meta!.total;
      calendar.value = monthResult.data;
      scopedTopic.value = (
        result.meta as unknown as {
          topic: { id: number; title: string } | null;
        }
      ).topic;
    }
  } catch (e) {
    if (id === generation) {
      total.value = 0;
      error.value = (e as Error).message;
    }
  } finally {
    if (id === generation) loading.value = false;
  }
}
async function add() {
  if (busy.value || !selected.value || (focused.value && rows.value.length))
    return;
  saving.value = true;
  error.value = "";
  message.value = "";
  try {
    await request("/training-tasks", "POST", {
      problem_id: selected.value,
      due_date: draft.value.due_date || null,
      notes: draft.value.notes,
    });
    if (disposed) return;
    status.value = "all";
    page.value = 1;
    q.value = "";
    adding.value = false;
    draft.value = { due_date: "", notes: "" };
    message.value = "已加入训练计划。目标日期只是提醒，不会自动改变过题状态。";
    await refresh();
  } catch (e) {
    if (!disposed) error.value = (e as Error).message;
  } finally {
    if (!disposed) saving.value = false;
  }
}
async function save() {
  if (busy.value || !edit.value) return;
  saving.value = true;
  error.value = "";
  message.value = "";
  const value = { ...edit.value };
  try {
    await request(`/training-tasks/${value.id}`, "PUT", {
      version: value.version,
      notes: value.notes,
      due_date: value.due_date || null,
      archived: value.archived,
    });
    if (disposed) return;
    message.value = "计划已保存。归档项可在归档列表查看并恢复。";
    await refresh();
  } catch (e) {
    if (!disposed) error.value = (e as Error).message;
  } finally {
    if (!disposed) saving.value = false;
  }
}
function change() {
  page.value = 1;
  refresh();
}
function turn(delta: number) {
  page.value += delta;
  refresh();
}
function begin(t: TrainingTask) {
  error.value = "";
  edit.value = {
    id: t.id,
    version: t.version,
    notes: t.notes,
    due_date: t.due_date || "",
    archived: t.archived,
  };
  editBaseline.value = JSON.stringify(edit.value);
}
onActivated(() => {
  if (!busy.value && !edit.value) refresh();
});
watch(
  [() => route.query.problem, topicFilter, () => route.query.day],
  async () => {
    status.value = focused.value ? "all" : "open";
    page.value = 1;
    when.value = "day";
    const requested = String(route.query.day || "");
    day.value =
      /^\d{4}-\d{2}-\d{2}$/.test(requested) &&
      requested >= "2000-01-01" &&
      requested <= "2100-12-31"
        ? requested
        : beijingDate();
    month.value = day.value.slice(0, 7);
    batchOpen.value = false;
    message.value = "";
    await refresh(true);
  },
  { immediate: true },
);
</script>
<template>
  <section class="panel training-plans" :aria-busy="busy">
    <div class="plan-heading">
      <div>
        <h2>{{ focused ? "为所选题目安排训练" : "训练安排" }}</h2>
      </div>
      <div class="plan-controls">
        <button
          v-if="!focused"
          class="button"
          :disabled="busy"
          @click="openBatch"
        >
          批量安排
        </button>
        <details v-if="!focused" class="plan-more">
          <summary>更多操作</summary>
          <div>
            <button
              v-if="!focused"
              class="secondary"
              :disabled="busy"
              @click="openAdd"
            >
              添加训练题目
            </button>
            <button
              class="secondary"
              :disabled="busy"
              @click="canChange() && refresh()"
            >
              刷新计划
            </button>
            <RouterLink to="/workspace/training?panel=presets"
              >浏览预设题单</RouterLink
            >
          </div>
        </details>
      </div>
    </div>
    <div v-if="!focused && scopedTopic" class="plan-topic-scope">
      <strong>当前题单：{{ scopedTopic.title }}</strong
      ><RouterLink
        :to="{ path: '/workspace/training', query: { panel: 'plans' } }"
        >查看所有训练</RouterLink
      >
    </div>
    <TrainingBatchDialog
      v-if="!focused && batchOpen"
      :topics="topics"
      @busy="batchBusy = $event"
      @close="batchOpen = false"
      @done="planned"
    />
    <TrainingAddDialog
      v-if="adding && !focused"
      :day="when === 'day' ? day : ''"
      @busy="addBusy = $event"
      @close="adding = false"
      @done="added"
    />
    <div v-if="focused" class="plan-add-area">
      <p v-if="focused">
        已定位本人题库中的这道题。已有计划（含归档）直接读取，不自动创建或恢复。<RouterLink
          to="/workspace/training"
          >查看全部训练计划</RouterLink
        >
      </p>
      <p>
        从本人题库添加计划。完成状态依据已验证账号的真实同步记录自动计算，手工
        AC 不计入；设置目标日期、备注或归档不会新增解题成绩。
      </p>
      <form class="plan-controls" @submit.prevent="add">
        <p class="problem-choice" aria-label="计划题目">
          {{ problems.find((p) => p.id === selected)?.key }} ·
          {{ problems.find((p) => p.id === selected)?.title }}
        </p>
        <div v-if="!focused || !rows.length" class="plan-draft-fields">
          <label
            >目标日期（可选）<input
              v-model="draft.due_date"
              aria-label="新计划目标日期"
              type="date"
              min="2000-01-01"
              max="2100-12-31"
              :disabled="busy"
          /></label>
          <div class="deadline-shortcuts" aria-label="快捷设置目标日期">
            <button
              type="button"
              class="secondary"
              :disabled="busy"
              @click="setDeadline(0)"
            >
              今天
            </button>
            <button
              type="button"
              class="secondary"
              :disabled="busy"
              @click="setDeadline(7)"
            >
              一周后
            </button>
            <button
              type="button"
              class="text-button"
              :disabled="busy || !draft.due_date"
              @click="draft.due_date = ''"
            >
              暂不设日期
            </button>
          </div>
          <label class="plan-draft-notes"
            >给自己的提醒（可选）<textarea
              v-model="draft.notes"
              aria-label="新计划备注"
              maxlength="2000"
              rows="2"
              placeholder="例如：先独立思考 30 分钟，再看提示"
              :disabled="busy"
            ></textarea>
          </label>
        </div>
        <button
          class="button"
          :disabled="busy || !selected || (focused && rows.length > 0)"
        >
          {{ focused && rows.length ? "该题已有计划" : "加入训练计划" }}
        </button>
      </form>
      <p v-if="!focused" class="plan-help">
        搜索最多展示 20 题，请缩小关键词选择；每题一项计划，最多 1000
        项，已归档计划可复用。没有题目时先到
        <RouterLink to="/workspace/overview?view=problems"
          >训练概览的个人题库</RouterLink
        >添加，或选择
        <RouterLink to="/workspace/training?panel=presets">预设题单</RouterLink
        >。
      </p>
    </div>
    <div :class="{ 'plan-calendar-layout': !focused }">
      <section
        v-if="!focused"
        class="plan-calendar-wrapper"
        :class="{ 'mobile-open': calendarOpen }"
      >
        <button
          ref="calendarToggle"
          type="button"
          class="secondary mobile-calendar-toggle"
          :aria-expanded="calendarOpen"
          aria-controls="training-browse-calendar"
          :disabled="busy"
          @click="calendarOpen = !calendarOpen"
        >
          <svg
            viewBox="0 0 20 20"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            aria-hidden="true"
          >
            <path d="M4 3v4m12-4v4M3 8h14M3 5h14v12H3z" />
          </svg>
          {{ calendarOpen ? "收起训练日历" : "选择训练日期" }}
        </button>
        <div id="training-browse-calendar" class="plan-calendar-pane">
          <TrainingCalendar
            :month="month"
            :day="day"
            :today="calendar?.today || beijingDate()"
            :rows="calendar?.days || []"
            :busy="busy"
            :available="!!calendar"
            :archived="status === 'archived'"
            :active="when === 'day'"
            @choose="chooseDay"
            @month="chooseMonth"
          />
        </div>
      </section>
      <div class="plan-day-content">
        <header v-if="!focused" class="plan-day-heading">
          <h3>{{ dateHeading }}</h3>
          <p v-if="!loading && !error">
            {{
              status === "open"
                ? "待完成"
                : status === "solved"
                  ? "已通过"
                  : status === "archived"
                    ? "已归档"
                    : "共"
            }}
            {{ total }} 项
          </p>
        </header>
        <label v-if="!focused" class="plan-view"
          >查看范围<select
            :value="when"
            aria-label="训练安排查看范围"
            :disabled="busy"
            @change="chooseRange"
          >
            <option v-for="range in ranges" :key="range.id" :value="range.id">
              {{ range.label }}
            </option>
          </select></label
        >
        <details v-if="!focused" class="plan-filters">
          <summary>搜索与状态筛选</summary>
          <form class="plan-controls" @submit.prevent="change">
            <label
              >计划状态<select
                v-model="status"
                aria-label="计划状态"
                :disabled="busy"
                @change="change"
              >
                <option value="open">待完成</option>
                <option value="solved">已通过</option>
                <option value="archived">已归档</option>
                <option value="all">全部</option>
              </select></label
            >
            <label
              >筛选计划<input
                v-model="q"
                aria-label="筛选计划"
                maxlength="100"
                :disabled="busy"
                placeholder="题名或原题号" /></label
            ><button class="secondary" :disabled="busy">筛选计划</button>
          </form>
        </details>
        <details class="plan-help">
          <summary>日期、进度与编辑说明</summary>
          <p>
            目标日期按北京时间判断。完成状态来自当前已验证账号的真实 OJ
            记录，手工 AC 不计入。
            刷新或切换列表会放弃未保存的计划编辑；其他客户端更新后需刷新再编辑。
          </p>
        </details>
        <p v-if="loading" role="status">正在读取计划…</p>
        <p v-if="message" class="success" role="status">{{ message }}</p>
        <p v-if="error && !edit" class="error" role="alert">{{ error }}</p>
        <div v-if="!loading && !rows.length && !error" class="plan-empty">
          <h3>
            {{
              focused
                ? "这道题还没有训练安排"
                : q
                  ? "没有找到符合条件的计划"
                  : status === "open"
                    ? "还没有待完成的训练"
                    : "当前范围暂无计划"
            }}
          </h3>
          <p>
            {{
              focused
                ? "选好目标日期和提醒，点击上方加入训练计划。"
                : "可以调整筛选，或挑选一份预设题单。导入时可选择同时创建训练计划。"
            }}
          </p>
          <RouterLink v-if="!focused" to="/workspace/training?panel=presets"
            >挑选预设题单</RouterLink
          >
        </div>
        <ul class="plan-list">
          <template v-for="(t, index) in rows" :key="t.id"
            ><li
              v-if="
                (focused || when !== 'day') &&
                (index === 0 || t.due_date !== rows[index - 1]?.due_date)
              "
              class="plan-date-heading"
            >
              {{ dateLabel(t.due_date) }}
            </li>
            <li class="plan-row" :data-task-id="t.id">
              <div class="plan-row-heading">
                <div>
                  <strong :title="t.notes">{{ t.title }}</strong>
                  <p class="plan-key">
                    {{ t.key }}
                    <a
                      v-if="problemOrigin(t.key.split(':')[0]!, t.key)"
                      :href="problemOrigin(t.key.split(':')[0]!, t.key)!"
                      target="_blank"
                      rel="noopener noreferrer"
                      :aria-label="`前往原题（${t.key}）`"
                      >前往原题
                      <svg
                        viewBox="0 0 20 20"
                        width="14"
                        height="14"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.5"
                        aria-hidden="true"
                      >
                        <path d="M5 15 15 5M5 5h10v10" /></svg
                    ></a>
                  </p>
                </div>
                <span
                  >{{ t.archived ? "已归档 · " : ""
                  }}{{ t.solved ? "已通过" : "待核对" }}</span
                ><button
                  class="text-button"
                  :aria-label="`编辑计划（${t.key}）`"
                  aria-haspopup="dialog"
                  :disabled="busy"
                  @click="begin(t)"
                >
                  调整安排
                </button>
              </div>
              <details v-if="t.notes && edit?.id !== t.id">
                <summary>计划备注</summary>
                <p class="plan-notes">{{ t.notes }}</p>
              </details>
            </li></template
          >
        </ul>
        <div
          v-if="!focused && total > 20"
          class="plan-controls plan-pagination"
        >
          <span>第 {{ page }} 页 · 共 {{ total }} 项</span
          ><button
            class="secondary"
            :disabled="busy || page === 1"
            @click="turn(-1)"
          >
            上一页计划</button
          ><button
            class="secondary"
            :disabled="busy || page * 20 >= total"
            @click="turn(1)"
          >
            下一页计划
          </button>
        </div>
      </div>
    </div>
    <TrainingActionDialog
      v-if="edit"
      title="调整安排"
      :busy="busy"
      :dirty="editDirty"
      @close="edit = null; error = ''"
    >
      <p v-if="editTask" class="muted">{{ editTask.title }} · {{ editTask.key }}</p>
      <form id="plan-edit-form" class="plan-edit" @submit.prevent="save">
        <label>目标日期<input
          v-model="edit.due_date"
          aria-label="目标日期"
          type="date"
          min="2000-01-01"
          max="2100-12-31"
          :disabled="busy"
        /></label>
        <label>计划备注<textarea
          v-model="edit.notes"
          aria-label="计划备注"
          maxlength="2000"
          rows="4"
          :disabled="busy"
        ></textarea></label>
        <label class="checkbox"><input
          v-model="edit.archived"
          type="checkbox"
          :disabled="busy"
        />归档此计划</label>
      </form>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <template #footer="{ close }">
        <button type="button" class="secondary" :disabled="busy" @click="close">取消编辑</button>
        <button type="submit" form="plan-edit-form" class="button" :disabled="busy">保存计划</button>
      </template>
    </TrainingActionDialog>
  </section>
</template>
<style scoped>
.training-plans p {
  line-height: 1.7;
  overflow-wrap: anywhere;
}
.plan-calendar-layout {
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr);
  gap: 28px;
  margin-top: 28px;
  align-items: start;
}
.plan-day-content {
  min-width: 0;
}
.plan-calendar-wrapper {
  min-width: 0;
}
.mobile-calendar-toggle {
  display: none;
}
.plan-day-heading {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: space-between;
  margin-bottom: 20px;
}
.plan-day-heading h3 {
  margin: 0;
  font-size: 20px;
}
.plan-day-heading p {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
}
.plan-view {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  font-size: 13px;
}
.plan-view select {
  width: auto;
  margin: 0;
}
.plan-more {
  position: relative;
}
.plan-more summary {
  cursor: pointer;
  padding: 12px;
  font-size: 14px;
}
.plan-more > div {
  position: absolute;
  right: 0;
  min-width: 200px;
  display: grid;
  gap: 12px;
  z-index: 4;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 16px;
}
@media (max-width: 860px) {
  .plan-calendar-layout {
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
  }
  .mobile-calendar-toggle {
    display: inline-flex;
    align-items: center;
    gap: 10px;
  }
  .plan-calendar-pane {
    display: none;
  }
  .mobile-open .plan-calendar-pane {
    display: block;
    margin-top: 20px;
  }
}
.plan-topic-scope {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  margin: 20px 0;
  font-size: 14px;
}
.plan-topic-scope strong {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.plan-ranges {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin: 20px 0 12px;
}
.plan-ranges button {
  padding: 10px 12px;
  min-height: 44px;
  border-radius: 8px;
}
.plan-ranges button[aria-pressed="true"] {
  background: var(--surface-muted);
  color: var(--ink);
  font-weight: 650;
}
.plan-refresh {
  margin-left: auto;
}
.plan-date-heading {
  padding: 20px 0 8px;
  font-size: 14px;
  font-weight: 650;
}
.plan-row {
  padding: 16px 0;
}
.plan-heading h2 {
  margin-bottom: 6px;
}
.plan-heading .plan-help {
  margin: 0;
}
.plan-draft-fields {
  flex-basis: 100%;
  display: flex;
  align-items: end;
  flex-wrap: wrap;
  gap: 12px;
}
.deadline-shortcuts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding-bottom: 4px;
}
.plan-draft-notes {
  flex-basis: 100%;
}
.plan-draft-notes textarea {
  width: 100%;
}
.plan-empty {
  padding: 28px 0;
}
.plan-empty h3 {
  margin: 0 0 8px;
}
.plan-empty p {
  color: var(--muted);
  max-width: 65ch;
}
.plan-controls,
.plan-heading,
.plan-row-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.plan-controls {
  margin: 16px 0;
  align-items: end;
}
.plan-controls label {
  margin: 0;
  min-width: 140px;
}
.problem-choice {
  flex: 1;
  min-width: 0 !important;
}
.plan-heading {
  margin-top: 0;
  justify-content: space-between;
}
.plan-heading > .plan-controls {
  margin: 0;
}
.plan-add-area {
  margin: 20px 0;
  padding: 20px;
  background: var(--surface-muted);
  border-radius: 10px;
}
.plan-key,
.plan-help {
  color: var(--muted);
  font-size: 13px;
}
.plan-key {
  margin: 4px 0;
}
.plan-list {
  list-style: none;
  padding: 0;
}
.plan-row {
  padding: 16px 0;
  border-top: 1px solid var(--line);
}
.plan-row-heading > div {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.plan-overdue {
  color: #9e3131;
}
.plan-notes {
  white-space: pre-wrap;
}
.plan-pagination {
  justify-content: end;
}
summary {
  cursor: pointer;
  color: var(--ink);
  padding: 8px 0;
}
@media (max-width: 600px) {
  .plan-controls .problem-choice {
    flex-basis: 100%;
  }
  .plan-controls > label {
    flex: 1;
  }
  .plan-row-heading {
    align-items: start;
  }
  .plan-row-heading > div {
    flex-basis: 100%;
  }
}
</style>
