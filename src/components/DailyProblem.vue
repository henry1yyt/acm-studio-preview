<script setup lang="ts">
import SyncHint from "./SyncHint.vue";
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { request, type SyncBatch } from "../api/client";
import { useAuth } from "../stores/auth";
import { onBeforeRouteLeave, onBeforeRouteUpdate } from "vue-router";
import { codeInsertion, luoguLink } from "../utils/dailyEditor";

type Progress = {
  status: "cached" | "unavailable";
  problem: { platform: string; original_id: string } | null;
  source: string | null;
  matched_member_count: number | null;
  unique_account_count: number | null;
  bound_member_count: number | null;
  my_passed: boolean | null;
  checked_at: number;
  message: string;
  page?: number;
  members?: {
    user_id: number;
    username: string;
    display_name: string;
    handle: string;
    binding_verified: boolean;
    passed_at: number | null;
    observed_at: number | null;
    last_sync_at: number | null;
  }[];
};
type Meta = {
  today: string;
  month?: string;
  server_time: number;
  next_refresh_at: number;
  timezone: string;
};
type Draft = {
  title: string;
  problem_url: string;
  problem_text: string;
  solution: string;
  enabled: boolean;
  version: number;
};
type DuplicateCheck = {
  from_day: string;
  through_day: string;
  matches: { day: string; title: string }[];
};
import DailyProblemCalendar from "./DailyProblemCalendar.vue";
import DailyProblemReader from "./DailyProblemReader.vue";
import SolutionContent from "./SolutionContent.vue";
import type { Daily } from "./DailyProblem.types";
import DialogClose from "./DialogClose.vue";
const props = defineProps<{ preview?: boolean; initialDay?: string }>();
const solutionEditor = ref<HTMLTextAreaElement | null>(null);
const codeLanguage = ref("cpp");
const livePreview = ref(false);
const statementPreview = ref(false);
const renderPreview = ref(true);
const focusWriting = ref(false);
async function toggleWriting() {
  focusWriting.value = !focusWriting.value;
  editorPanel.value = "solution";
  await nextTick();
  solutionEditor.value?.focus();
}
async function revealInvalid(event: Event) {
  if (!focusWriting.value) return;
  event.preventDefault();
  focusWriting.value = false;
  await nextTick();
  (event.target as HTMLInputElement).reportValidity();
}
async function insertOutline() {
  if (!form.value || busy.value) return;
  const input = solutionEditor.value;
  const start = input?.selectionStart ?? form.value.solution.length;
  const end = input?.selectionEnd ?? start;
  const prefix =
    (start && form.value.solution[start - 1] !== "\n" ? "\n" : "") +
    "解题思路\n";
  const outline =
    prefix +
    form.value.solution.slice(start, end) +
    "\n\n算法步骤\n\n复杂度分析\n时间：\n空间：\n";
  const next =
    form.value.solution.slice(0, start) +
    outline +
    form.value.solution.slice(end);
  if (next.length > 20000) {
    error.value = "题解最多20000字，请缩短内容后再插入模板。";
    return;
  }
  form.value.solution = next;
  await nextTick();
  input?.focus();
  input?.setSelectionRange(start + prefix.length, start + prefix.length);
}
async function insertCode() {
  if (!form.value || busy.value) return;
  const input = solutionEditor.value;
  const start = input?.selectionStart ?? form.value.solution.length;
  const end = input?.selectionEnd ?? start;
  const next = codeInsertion(
    form.value.solution,
    start,
    end,
    codeLanguage.value,
  );
  if (next.text.length > 20000) {
    error.value = "题解最多20000字，请缩短内容后再插入代码框。";
    return;
  }
  form.value.solution = next.text;
  await nextTick();
  input?.focus();
  input?.setSelectionRange(next.start, next.end);
}
const auth = useAuth();
const admin = computed(() => auth.user?.role === "admin" && !props.preview);
const base = computed(() =>
  admin.value ? "/admin/daily-problems" : "/daily-problems",
);
const month = ref(""),
  day = ref(""),
  rows = ref<Daily[]>([]),
  selected = ref<Daily | null>(null);
const meta = ref<Meta | null>(null),
  form = ref<Draft | null>(null),
  saved = ref("");
const loading = ref(false),
  saving = ref(false),
  error = ref(""),
  message = ref("");
const busy = computed(() => loading.value || saving.value);
const duplicateResult = ref<DuplicateCheck | null>(null);
const duplicatePending = ref(false);
const duplicateFailed = ref(false);
const duplicateRetry = ref(0);
const hasDuplicates = computed(() => !!duplicateResult.value?.matches.length);
watch(
  [
    admin,
    day,
    () => form.value?.title.trim(),
    () => form.value?.problem_url.trim(),
    duplicateRetry,
  ],
  ([isAdmin, targetDay, title, link], previous, onCleanup) => {
    duplicateResult.value = null;
    duplicatePending.value = false;
    duplicateFailed.value = false;
    if (
      (targetDay !== previous[1] ||
        title !== previous[2] ||
        link !== previous[3]) &&
      error.value.startsWith("题目重复")
    )
      error.value = "";
    if (!isAdmin || !targetDay || (!title && !link)) return;
    if (link && !/^https:\/\/[^\s/]+/i.test(link)) return;
    let current = true;
    duplicatePending.value = true;
    const timeout = setTimeout(async () => {
      try {
        const response = await request<DuplicateCheck>(
          `/admin/daily-problems/${targetDay}/duplicate-check`,
          "POST",
          { title, problem_url: link },
        );
        if (current) duplicateResult.value = response.data;
      } catch {
        if (current) duplicateFailed.value = true;
      } finally {
        if (current) duplicatePending.value = false;
      }
    }, 320);
    onCleanup(() => {
      current = false;
      clearTimeout(timeout);
    });
  },
);
type LuoguImport = {
  problem_id: string;
  title: string;
  problem_text: string;
  problem_url: string;
  truncated: boolean;
  fetched_at: number;
  progress: Progress;
};
const imported = ref<LuoguImport | null>(null);
const importBusy = ref(false),
  importError = ref(""),
  importMessage = ref("");
const currentLuoguLink = computed(() =>
  luoguLink(form.value?.problem_url || ""),
);
let importGeneration = 0,
  importTimer: ReturnType<typeof setTimeout> | undefined;
function resetImport() {
  clearTimeout(importTimer);
  importGeneration++;
  importBusy.value = false;
  imported.value = null;
  importError.value = "";
  importMessage.value = "";
}
function queueImport() {
  resetImport();
  if (currentLuoguLink.value)
    importTimer = setTimeout(() => void readLuogu(), 650);
}
async function readLuogu() {
  clearTimeout(importTimer);
  if (!admin.value || busy.value || !form.value || !currentLuoguLink.value)
    return;
  const target = form.value,
    raw = target.problem_url,
    targetDay = day.value,
    id = ++importGeneration;
  importBusy.value = true;
  importError.value = "";
  imported.value = null;
  importMessage.value = "";
  try {
    const result = await request<LuoguImport>(
      `/admin/daily-problem-imports/luogu?problem_url=${encodeURIComponent(currentLuoguLink.value)}`,
    );
    if (
      !alive ||
      id !== importGeneration ||
      form.value !== target ||
      day.value !== targetDay ||
      target.problem_url !== raw
    )
      return;
    imported.value = result.data;
    const filled: string[] = [];
    if (!target.title.trim()) {
      target.title = result.data.title;
      filled.push("题目标题");
    }
    if (!target.problem_text.trim()) {
      target.problem_text = result.data.problem_text;
      filled.push("题目说明");
    }
    importMessage.value = filled.length
      ? `已补全${filled.join("、")}，保存后生效。`
      : "已读取，保留现有编辑。";
  } catch (e) {
    if (
      alive &&
      id === importGeneration &&
      form.value === target &&
      target.problem_url === raw
    )
      importError.value = (e as Error).message;
  } finally {
    if (alive && id === importGeneration) importBusy.value = false;
  }
}
function replaceImported() {
  if (
    !form.value ||
    !imported.value ||
    busy.value ||
    currentLuoguLink.value !== imported.value.problem_url
  )
    return;
  const { title, problem_text } = imported.value;
  if (
    ((form.value.title.trim() && form.value.title !== title) ||
      (form.value.problem_text.trim() &&
        form.value.problem_text !== problem_text)) &&
    !window.confirm("替换当前标题与题目说明？题解保持不变，保存后生效。")
  )
    return;
  form.value.title = title;
  form.value.problem_text = problem_text;
  importMessage.value = "已替换标题与题目说明，题解保持不变。保存后生效。";
}
const progress = ref<Progress | null>(null),
  progressBusy = ref(false),
  progressError = ref("");
const syncing = ref(false),
  syncMessage = ref("");
let syncTimer: ReturnType<typeof setTimeout> | undefined;
const dirty = computed(
  () => !!form.value && JSON.stringify(form.value) !== saved.value,
);
const editorPanel = ref<"problem" | "solution">("problem");
const calendarOpen = ref(false);
const personalDay = computed(() =>
  rows.value.find((row) => row.day === day.value),
);
const missingFields = computed(() => {
  if (!form.value) return [];
  return [
    !form.value.title.trim() && "题目标题",
    !form.value.problem_url.trim() &&
      !form.value.problem_text.trim() &&
      "原题链接或题目内容",
    !form.value.solution.trim() && "题解",
  ].filter(Boolean);
});
const editorState = computed(() =>
  dirty.value
    ? "有未保存修改"
    : !selected.value
      ? "尚未安排"
      : selected.value.enabled === false
        ? "已停用"
        : "已保存",
);
function closeOnBackdrop(event: MouseEvent) {
  const dialog = event.currentTarget as HTMLDialogElement;
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (
    event.clientX < box.left ||
    event.clientX > box.right ||
    event.clientY < box.top ||
    event.clientY > box.bottom
  )
    dialog.close();
}
let alive = true,
  generation = 0,
  progressGeneration = 0,
  timer: ReturnType<typeof setTimeout> | undefined;
function arm(clock: Meta) {
  clearTimeout(timer);
  timer = setTimeout(
    automaticRefresh,
    Math.max(300, (clock.next_refresh_at - clock.server_time) * 1000 + 150),
  );
}
function draft(row: Daily | null): Draft {
  return {
    title: row?.title || "",
    problem_url: row?.problem_url || "",
    problem_text: row?.problem_text || "",
    solution: row?.solution || "",
    enabled: row?.enabled ?? true,
    version: row?.version || 0,
  };
}
function mayLeave() {
  return (
    !dirty.value || window.confirm("当前日期有未保存的修改，确定放弃并切换吗？")
  );
}
async function load(
  targetMonth = month.value,
  targetDay = day.value,
  automatic = false,
) {
  if (busy.value) return;
  resetImport();
  const id = ++generation,
    path = base.value,
    previousToday = meta.value?.today;
  loading.value = true;
  progressGeneration++;
  progress.value = null;
  error.value = "";
  try {
    let result = await request<Daily[], Meta>(
      path + (targetMonth ? `?month=${encodeURIComponent(targetMonth)}` : ""),
    );
    if (!alive || id !== generation) return;
    const clock = result.meta!;
    if (
      automatic &&
      previousToday &&
      targetDay === previousToday &&
      previousToday !== clock.today
    ) {
      targetDay = clock.today;
      targetMonth = clock.today.slice(0, 7);
      result = await request<Daily[], Meta>(`${path}?month=${targetMonth}`);
    }
    if (!alive || id !== generation) return;
    meta.value = result.meta!;
    rows.value = result.data;
    month.value = result.meta!.month!;
    day.value =
      targetDay && targetDay.startsWith(month.value)
        ? targetDay
        : meta.value.today.startsWith(month.value)
          ? meta.value.today
          : month.value + "-01";
    selected.value = null;
    form.value = null;
    saved.value = "null";
    const detail = await request<Daily | null, Meta>(`${path}/${day.value}`);
    if (!alive || id !== generation) return;
    selected.value = detail.data;
    meta.value = { ...detail.meta!, month: month.value };
    form.value = admin.value ? draft(detail.data) : null;
    saved.value = JSON.stringify(form.value);
    arm(meta.value);
    if (detail.data) await loadProgress();
  } catch (e) {
    if (alive && id === generation) {
      error.value = (e as Error).message;
      clearTimeout(timer);
      timer = setTimeout(automaticRefresh, 60000);
    }
  } finally {
    if (alive && id === generation) loading.value = false;
  }
}
async function loadProgress(page = 1, refreshCalendar = false) {
  const target = day.value,
    path = base.value,
    id = ++progressGeneration;
  progressBusy.value = true;
  progressError.value = "";
  try {
    const result = await request<Progress | null>(
      `${path}/${target}/progress${admin.value ? `?page=${page}` : ""}`,
    );
    if (alive && id === progressGeneration && day.value === target) {
      progress.value = result.data;
      if (refreshCalendar) {
        const shownMonth = month.value;
        const listing = await request<Daily[]>(`${path}?month=${shownMonth}`);
        if (alive && id === progressGeneration && month.value === shownMonth)
          rows.value = listing.data;
        // Refresh the history dialog too, without reloading an administrator's draft.
        if (alive && historyMonth.value) await loadHistory(historyMonth.value);
      }
    }
  } catch (e) {
    if (alive && id === progressGeneration) {
      progress.value = null;
      progressError.value = (e as Error).message;
    }
  } finally {
    if (alive && id === progressGeneration) progressBusy.value = false;
  }
}
async function syncProgress() {
  if (syncing.value || busy.value || progressBusy.value) return;
  syncing.value = true;
  syncMessage.value = "正在请求同步本人账号；其他成员数据按其最近同步统计。";
  try {
    const batch = (
      await request<SyncBatch>(`/daily-problems/${day.value}/sync`, "POST")
    ).data;
    if (alive) await pollSync(batch, Date.now());
  } catch (e) {
    if (!alive) return;
    syncing.value = false;
    syncMessage.value = (e as Error).message;
    await loadProgress(1, true);
  }
}
async function pollSync(batch: SyncBatch, started: number) {
  if (!alive) return;
  const active = batch.tasks.some((t) =>
    ["queued", "running"].includes(t.status),
  );
  if (!active || Date.now() - started > 240000) {
    syncing.value = false;
    syncMessage.value = active
      ? "任务仍在队列中，可到账号同步页查看；当前已重新读取已落库结果。"
      : batch.status === "succeeded"
        ? "本人账号同步完成，已刷新过题情况与日历。其他成员以其最近同步为准。"
        : `同步未全部成功：${batch.tasks.map((t) => t.error || t.status).join("；")}。保留并重新读取已有结果。`;
    await loadProgress(1, true);
    return;
  }
  syncMessage.value = "正在同步本人账号，完成后自动更新过题情况和日历…";
  syncTimer = setTimeout(async () => {
    try {
      const latest = (await request<SyncBatch>(`/sync-batches/${batch.id}`))
        .data;
      await pollSync(latest, started);
    } catch (e) {
      if (!alive) return;
      syncing.value = false;
      syncMessage.value = `读取同步进度失败：${(e as Error).message}。任务可能继续，请到账号同步页确认。`;
      await loadProgress(1, true);
    }
  }, 2000);
}
function automaticRefresh() {
  if (!alive) return;
  if (busy.value || dirty.value) {
    timer = setTimeout(automaticRefresh, 60000);
    return;
  }
  void load(month.value, day.value, true);
}
if (!props.preview) {
  onBeforeRouteLeave(() => mayLeave());
  onBeforeRouteUpdate((to) => to.params.section === "daily" || mayLeave());
}
function choose(target: string) {
  if (!busy.value && mayLeave()) {
    calendarOpen.value = false;
    message.value = "";
    void load(target.slice(0, 7), target);
  }
}
function changeMonth(value: string) {
  if (/^\d{4}-\d{2}$/.test(value) && mayLeave()) {
    message.value = "";
    void load(value, "");
  }
}
async function save() {
  if (busy.value || !form.value || hasDuplicates.value) return;
  resetImport();
  saving.value = true;
  error.value = "";
  message.value = "";
  try {
    const result = await request<Daily, Meta>(
      `${base.value}/${day.value}`,
      "PUT",
      { ...form.value },
    );
    if (!alive) return;
    selected.value = result.data;
    form.value = draft(result.data);
    saved.value = JSON.stringify(form.value);
    rows.value = [
      ...rows.value.filter((r) => r.day !== day.value),
      result.data,
    ];
    meta.value = { ...result.meta!, month: month.value };
    arm(meta.value);
    message.value = result.data.enabled
      ? result.data.editing_state === "complete"
        ? "已保存，题目与题解齐全，将按北京时间公布。"
        : "已保存未完成草稿。标题及题目内容（或链接）齐全后，题目才会按日期公布。"
      : "已保存并停用这一天，成员暂不可见。";
    await loadProgress();
  } catch (e) {
    if (alive) {
      error.value = (e as Error).message + "；编辑内容已保留。";
      if ((e as Error).message.startsWith("题目重复")) duplicateRetry.value++;
    }
  } finally {
    if (alive) saving.value = false;
  }
}
function stamp(value: number) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    dateStyle: "medium",
    timeStyle: "short",
    hour12: false,
  }).format(value * 1000);
}
function visibility() {
  if (document.visibilityState === "visible") automaticRefresh();
}
function beforeLeave(event: BeforeUnloadEvent) {
  if (dirty.value) {
    event.preventDefault();
    event.returnValue = "";
  }
}
onMounted(() => {
  void load(props.initialDay?.slice(0, 7) || "", props.initialDay || "");
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("beforeunload", beforeLeave);
});
onUnmounted(() => {
  alive = false;
  generation++;
  progressGeneration++;
  clearTimeout(timer);
  clearTimeout(syncTimer);
  document.removeEventListener("visibilitychange", visibility);
  window.removeEventListener("beforeunload", beforeLeave);
});

const historyDialog = ref<HTMLDialogElement | null>(null),
  previewDialog = ref<HTMLDialogElement | null>(null);
const previewOpen = ref(false),
  previewDay = ref("");
const historyOpen = ref(false);
const historyMonth = ref(""),
  historyRows = ref<Daily[]>([]),
  historyBusy = ref(false),
  historyError = ref("");
let historyGeneration = 0;
async function loadHistory(value: string) {
  const id = ++historyGeneration;
  historyBusy.value = true;
  historyError.value = "";
  try {
    const result = await request<Daily[], Meta>(
      `/daily-problems?month=${encodeURIComponent(value)}`,
    );
    if (alive && id === historyGeneration) {
      historyRows.value = result.data;
      historyMonth.value = result.meta!.month!;
    }
  } catch (e) {
    if (alive && id === historyGeneration)
      historyError.value = (e as Error).message;
  } finally {
    if (alive && id === historyGeneration) historyBusy.value = false;
  }
}
async function openHistory() {
  historyOpen.value = true;
  await nextTick();
  historyDialog.value?.showModal();
  void loadHistory(day.value.slice(0, 7) || meta.value!.today.slice(0, 7));
}
function historyClosed() {
  historyOpen.value = false;
  historyGeneration++;
}
async function chooseHistory(target: string) {
  if (busy.value || historyBusy.value) return;
  await load(target.slice(0, 7), target);
  if (!error.value) historyDialog.value?.close();
}
async function openPreview() {
  previewDay.value = day.value;
  previewOpen.value = true;
  await nextTick();
  previewDialog.value?.showModal();
}
onUnmounted(() => {
  historyGeneration++;
  resetImport();
});
</script>
<template>
  <div
    class="daily-page"
    :class="{
      'daily-member': !admin,
      'daily-preview-content': props.preview,
      'is-writing': admin && focusWriting,
    }"
    :aria-busy="busy"
  >
    <div v-show="!focusWriting" class="daily-toolbar">
      <p class="muted">
        {{
          admin
            ? "安排每日练习，保存题目与题解。"
            : "查看所选日期的题目、题解和自己的过题记录。"
        }}
      </p>
      <div class="daily-actions">
        <template v-if="!admin"
          ><button
            v-if="day !== meta?.today"
            class="secondary"
            :disabled="busy || !meta"
            @click="meta && choose(meta.today)"
          >
            回到今天</button
          ><button
            class="button"
            :disabled="busy || !meta"
            @click="openHistory"
          >
            历史每日一题
          </button></template
        >
      </div>
    </div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="message" class="success" role="status">{{ message }}</p>
    <p v-if="loading" role="status">正在读取每日一题…</p>
    <div class="daily-layout" :class="{ 'daily-layout-member': !admin }">
      <aside
        v-if="admin"
        v-show="!focusWriting"
        class="daily-calendar-column"
        aria-label="选择编辑日期"
      >
        <button
          type="button"
          class="secondary daily-calendar-toggle"
          :aria-expanded="calendarOpen"
          aria-controls="daily-admin-calendar"
          @click="calendarOpen = !calendarOpen"
        >
          {{ calendarOpen ? "收起日历" : "选择编辑日期" }}
          <span>{{ day }}</span>
        </button>
        <div
          id="daily-admin-calendar"
          class="daily-calendar-region"
          :class="{ 'is-open': calendarOpen }"
        >
          <DailyProblemCalendar
            :month="month"
            :day="day"
            :today="meta?.today"
            :rows="rows"
            :admin="true"
            :busy="busy"
            @choose="choose"
            @month="changeMonth"
            @reload="mayLeave() && load()"
          />
        </div>
      </aside>
      <div class="daily-main">
        <DailyProblemReader
          v-if="!admin"
          :day="day"
          :today="meta?.today"
          :row="selected"
          :busy="loading"
          :progress-state="personalDay?.my_state"
          @history="openHistory"
        />
        <section v-if="admin && form" class="panel daily-editor">
          <div class="editor-heading">
            <h2>
              编辑每日一题 <span class="editor-date">{{ day }}</span>
            </h2>
            <span
              class="editor-state"
              :class="{ 'is-unsaved': dirty }"
              role="status"
              >{{ editorState }}</span
            >
          </div>
          <p class="muted">
            题解将于{{
              selected
                ? stamp(selected.solution_release_at)
                : "该日期的次日 04:00"
            }}公布。此编辑区仅管理员可见。
          </p>
          <form @submit.prevent="save" @invalid.capture="revealInvalid">
            <div v-show="!focusWriting" class="editor-basics">
              <label
                >题目标题<input
                  v-model="form.title"
                  aria-label="每日一题标题"
                  maxlength="160"
                  :disabled="busy"
              /></label>
              <label
                >原题链接<input
                  v-model="form.problem_url"
                  aria-label="每日一题原题链接"
                  type="url"
                  maxlength="500"
                  placeholder="粘贴洛谷题目链接，自动读取题名与题面"
                  :aria-describedby="
                    hasDuplicates ? 'daily-duplicate-warning' : undefined
                  "
                  :disabled="busy"
                  @input="queueImport"
              /></label>
            </div>
            <div
              v-if="hasDuplicates && duplicateResult"
              id="daily-duplicate-warning"
              class="duplicate-warning"
              role="alert"
            >
              <strong>题目重复，无法保存</strong>
              <p>
                {{ duplicateResult.from_day }} 至
                {{ duplicateResult.through_day }}已出过
                {{ duplicateResult.matches.length }} 次，请换题后再保存。
              </p>
              <ul>
                <li
                  v-for="match in duplicateResult.matches.slice(0, 4)"
                  :key="match.day"
                >
                  <time :datetime="match.day">{{ match.day }}</time> ·
                  {{ match.title }}
                </li>
              </ul>
              <button
                type="button"
                class="text-button"
                @click="duplicateRetry++"
              >
                重新查重
              </button>
            </div>
            <p
              v-else-if="duplicatePending"
              class="duplicate-status muted"
              role="status"
            >
              正在查重…
            </p>
            <p
              v-else-if="duplicateFailed"
              class="duplicate-status muted"
              role="status"
            >
              暂时无法预查，保存时会再次核对。
              <button
                type="button"
                class="text-button"
                @click="duplicateRetry++"
              >
                重试
              </button>
            </p>
            <div
              v-if="currentLuoguLink || importError"
              v-show="!focusWriting"
              class="luogu-import"
            >
              <div class="import-actions">
                <button
                  type="button"
                  class="secondary"
                  :disabled="busy || importBusy || !currentLuoguLink"
                  @click="readLuogu"
                >
                  {{ importBusy ? "正在读取洛谷…" : "读取洛谷题目" }}
                </button>
                <a
                  v-if="currentLuoguLink"
                  :href="currentLuoguLink"
                  target="_blank"
                  rel="noopener noreferrer"
                  >打开原题</a
                >
                <span v-if="!imported && !importError" class="muted"
                  >仅补空白，不覆盖已有编辑。</span
                >
              </div>
              <p v-if="importError" role="alert" class="error">
                {{ importError }}；草稿未被替换，可手动填写。
              </p>
              <div v-if="imported" class="import-result">
                <p role="status">{{ importMessage }}</p>
                <p>
                  <strong
                    >{{ imported.problem_id }} · {{ imported.title }}</strong
                  >
                  <button
                    type="button"
                    class="secondary"
                    :disabled="busy"
                    @click="replaceImported"
                  >
                    替换标题与题目说明
                  </button>
                </p>
                <p class="muted">
                  {{
                    imported.progress.status === "cached"
                      ? `本站已同步快照匹配 ${imported.progress.matched_member_count} 人通过`
                      : "暂无可核对的过题记录"
                  }}；不触发成员同步。保存后可在下方查看该题的完整名单。
                </p>
                <p v-if="imported.truncated" class="muted">
                  题面较长，已按编辑字数限制截取，请查看原题确认完整内容。
                </p>
              </div>
            </div>
            <div
              v-show="!focusWriting"
              class="editor-sections"
              role="group"
              aria-label="编辑内容分区"
            >
              <button
                type="button"
                :aria-pressed="editorPanel === 'problem'"
                @click="editorPanel = 'problem'"
              >
                题目说明
              </button>
              <button
                type="button"
                :aria-pressed="editorPanel === 'solution'"
                @click="editorPanel = 'solution'"
              >
                题解编写
              </button>
            </div>
            <div
              v-show="editorPanel === 'problem'"
              class="editor-body"
              role="group"
              aria-label="题目说明编辑区"
            >
              <label
                >题目内容<textarea
                  v-model="form.problem_text"
                  aria-label="每日一题题目内容"
                  rows="5"
                  maxlength="8000"
                  :disabled="busy"
                ></textarea>
              </label>
              <button
                type="button"
                class="secondary"
                :aria-expanded="statementPreview"
                @click="statementPreview = !statementPreview"
              >
                {{ statementPreview ? "收起题面预览" : "预览题面排版" }}
              </button>
              <p class="muted">
                支持 Markdown、$行内公式$、$$独立公式$$ 和常用 HTML
                排版。代码放在代码框内会保留原文；脚本和嵌入页面不展示。
              </p>
              <section
                v-if="statementPreview"
                aria-label="题面草稿预览"
                class="statement-draft-preview"
              >
                <SolutionContent
                  v-if="form.problem_text"
                  :text="form.problem_text"
                  rich
                />
                <p v-else class="muted">
                  填写或获取题目内容后，可在这里查看排版。
                </p>
              </section>
            </div>
            <div
              v-show="editorPanel === 'solution'"
              class="editor-body"
              role="group"
              aria-label="题解编辑区"
            >
              <div class="solution-editor-tools">
                <div class="solution-tool-group">
                  <label class="code-language-select"
                    >代码语言<select
                      v-model="codeLanguage"
                      aria-label="插入代码语言"
                      :disabled="busy"
                    >
                      <option value="cpp">C++</option>
                      <option value="c">C</option>
                      <option value="python">Python</option>
                      <option value="java">Java</option>
                      <option value="javascript">JavaScript</option>
                      <option value="text">纯文本</option>
                    </select></label
                  >
                  <button
                    type="button"
                    class="secondary"
                    :disabled="busy"
                    @click="insertCode"
                  >
                    插入代码框
                  </button>
                  <button
                    type="button"
                    class="secondary"
                    :disabled="busy"
                    @click="insertOutline"
                  >
                    思路模板
                  </button>
                </div>
                <div class="solution-tool-group solution-view-tools">
                  <button
                    type="button"
                    class="secondary"
                    :aria-pressed="livePreview"
                    @click="livePreview = !livePreview"
                  >
                    {{ livePreview ? "收起实时预览" : "实时预览" }}
                  </button>
                  <button
                    type="button"
                    class="secondary"
                    :aria-pressed="focusWriting"
                    @click="toggleWriting"
                  >
                    {{ focusWriting ? "退出专注" : "专注编写" }}
                  </button>
                  <button
                    type="button"
                    class="text-button"
                    :disabled="busy || !meta"
                    @click="openPreview"
                  >
                    预览成员界面
                  </button>
                </div>
              </div>
              <details class="editor-code-help solution-format-note">
                <summary>格式帮助与预览说明</summary>
                <p class="muted">
                  支持 Markdown 标题、列表和数学公式。选中代码后插入代码框，可高亮、复制及切换明暗配色。思路模板插入到光标处。实时预览读取当前编辑内容，成员预览读取已保存的题解。
                </p>
              </details>
              <div
                class="solution-workspace"
                :class="{ 'with-preview': livePreview }"
              >
                <label class="solution-source-label"
                  ><span class="solution-source-heading"
                    >对应题解
                    <small aria-hidden="true"
                      >{{ form.solution.length.toLocaleString() }} / 20,000
                      字</small
                    ></span
                  ><textarea
                    ref="solutionEditor"
                    v-model="form.solution"
                    aria-label="每日一题题解"
                    rows="10"
                    maxlength="20000"
                    placeholder="填写思路；选中代码后插入代码框。"
                    :disabled="busy"
                  ></textarea>
                </label>
                <section
                  v-if="livePreview"
                  class="solution-live-preview"
                  aria-label="题解实时预览"
                >
                  <div class="solution-preview-heading">
                    <strong>题解预览</strong
                    ><label
                      ><input
                        v-model="renderPreview"
                        type="checkbox"
                      />渲染代码框</label
                    >
                  </div>
                  <p v-if="!form.solution" class="muted">
                    在左侧或上方输入题解，排版会显示在这里。
                  </p>
                  <SolutionContent
                    v-else-if="renderPreview"
                    :text="form.solution"
                    rich
                  />
                  <pre v-else class="solution-raw-preview">{{
                    form.solution
                  }}</pre>
                </section>
              </div>
            </div>
            <div class="editor-footer">
              <label class="daily-enabled"
                ><input
                  v-model="form.enabled"
                  type="checkbox"
                  :disabled="busy"
                />启用这一天的每日一题</label
              >
              <p class="editor-completeness muted">
                {{
                  missingFields.length
                    ? `待补充：${missingFields.join("、")}。可以先保存草稿。`
                    : "题目与题解已填写，保存后以日历标记为准。"
                }}
              </p>
              <div class="editor-save-row">
                <button class="button" :disabled="busy || hasDuplicates">
                  {{ saving ? "正在保存…" : "保存每日一题" }}
                </button>
                <span v-if="dirty" class="muted daily-unsaved"
                  >有未保存的修改</span
                >
              </div>
            </div>
          </form>
        </section>
        <section
          v-if="selected"
          v-show="!focusWriting"
          class="panel daily-progress"
          aria-label="每日一题过题情况"
          :aria-busy="progressBusy"
        >
          <div class="daily-progress-heading">
            <h2>{{ admin ? "成员过题情况" : "过题记录同步" }}</h2>
            <div class="daily-progress-actions">
              <button
                class="secondary"
                :disabled="busy || progressBusy || syncing"
                @click="syncProgress"
              >
                {{ syncing ? "同步中…" : "同步本人并刷新" }}
              </button>
            </div>
            <button
              class="text-button"
              :disabled="busy || progressBusy"
              @click="loadProgress(1, true)"
            >
              重新读取过题情况
            </button>
          </div>
          <SyncHint />
          <p
            v-if="admin && form && form.problem_url !== selected.problem_url"
            class="muted"
          >
            当前草稿链接尚未保存。下方仍为已保存题目的过题记录。
          </p>
          <p v-if="syncMessage" role="status" class="muted">
            {{ syncMessage }}
          </p>
          <p v-if="progressError" role="alert" class="error">
            {{ progressError }}
          </p>
          <template v-if="progress">
            <p v-if="admin && progress.status === 'cached'">
              <strong
                >已同步 AC 匹配 {{ progress.matched_member_count }} 人</strong
              >
              · {{ progress.unique_account_count }} 个不同平台账号
            </p>
            <p v-else-if="admin"><strong>暂无法确认通过人数</strong></p>
            <p v-else class="personal-progress-note">
              {{
                personalDay?.my_state_note ||
                "状态以当前已验证绑定账号的记录为准；未匹配到记录时请先同步。"
              }}
            </p>
            <details class="daily-progress-notes">
              <summary>
                {{ admin ? "统计说明与本人状态" : "同步来源与工作室统计" }}
              </summary>
              <p v-if="!admin && progress.status === 'cached'" class="muted">
                工作室已同步 AC 匹配
                {{ progress.matched_member_count }} 人，来自
                {{ progress.unique_account_count }} 个不同平台账号。
              </p>
              <p v-if="progress.bound_member_count !== null" class="muted">
                本站有 {{ progress.bound_member_count }} 人绑定此平台。{{
                  progress.my_passed
                    ? "本人绑定账号已匹配 AC。"
                    : "本人是否通过暂未确认。"
                }}
              </p>
              <p class="muted">{{ progress.message }}</p>
              <p class="muted">
                核对时间：{{
                  stamp(progress.checked_at)
                }}（北京时间）。统计针对已保存的原题链接。
              </p>
              <RouterLink
                v-if="progress.status === 'cached'"
                to="/workspace/profile?panel=sync"
                >前往同步本人绑定账号</RouterLink
              >
            </details>
            <details v-if="admin && progress.status === 'cached'">
              <summary>
                查看已匹配过题成员（{{ progress.matched_member_count }} 人）
              </summary>
              <p class="muted">
                按站内成员去重，重复绑定同一平台账号会单独显示账号去重数；未验证绑定不证明本人控制该账号。
              </p>
              <div class="daily-member-table">
                <table>
                  <thead>
                    <tr>
                      <th>成员</th>
                      <th>绑定账号</th>
                      <th>通过记录 / 快照观察时间</th>
                      <th>最近同步</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      v-for="person in progress.members"
                      :key="person.user_id"
                    >
                      <td>
                        {{ person.display_name
                        }}<small>@{{ person.username }}</small>
                      </td>
                      <td>
                        {{ person.handle
                        }}<small>{{
                          person.binding_verified ? "绑定已验证" : "绑定未验证"
                        }}</small>
                      </td>
                      <td>
                        {{
                          person.passed_at
                            ? stamp(person.passed_at)
                            : person.observed_at
                              ? `快照 ${stamp(person.observed_at)}（非提交时间）`
                              : "提交时间未知"
                        }}
                      </td>
                      <td>
                        {{
                          person.last_sync_at
                            ? stamp(person.last_sync_at)
                            : "暂无同步时间"
                        }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p v-if="!progress.members?.length" class="muted">
                尚无符合来源和当前绑定的已同步 AC；不代表没有人通过。
              </p>
              <div class="daily-progress-paging">
                <button
                  class="secondary"
                  :disabled="
                    progressBusy || !progress.page || progress.page <= 1
                  "
                  @click="loadProgress((progress.page || 1) - 1)"
                >
                  上一页成员</button
                ><span>第 {{ progress.page }} 页</span
                ><button
                  class="secondary"
                  :disabled="
                    progressBusy ||
                    (progress.page || 1) * 50 >=
                      (progress.matched_member_count || 0)
                  "
                  @click="loadProgress((progress.page || 1) + 1)"
                >
                  下一页成员
                </button>
              </div>
            </details>
          </template>
        </section>
      </div>
    </div>
    <dialog
      ref="historyDialog"
      class="daily-dialog daily-history-dialog"
      aria-label="历史每日一题"
      @close="historyClosed"
      @click="closeOnBackdrop"
    >
      <div class="daily-dialog-heading">
        <div>
          <h2>历史每日一题</h2>
          <p class="muted">选一个日期，继续之前的练习。</p>
        </div>
        <DialogClose label="关闭历史日历" @close="historyDialog?.close()" />
      </div>
      <p v-if="historyError || error" class="error" role="alert">
        {{ historyError || error }}
      </p>
      <div v-if="historyOpen" class="daily-history-layout">
        <DailyProblemCalendar
          :month="historyMonth"
          :day="day"
          :today="meta?.today"
          :rows="historyRows"
          :admin="false"
          :busy="historyBusy || busy"
          @choose="chooseHistory"
          @month="loadHistory"
          @reload="loadHistory(historyMonth)"
        />
        <section class="daily-history-list" aria-label="历史题目列表">
          <h3>本月已公布 {{ historyRows.length }} 题</h3>
          <p v-if="historyBusy" role="status">正在读取历史题目…</p>
          <p v-else-if="!historyRows.length" class="muted">
            这个月还没有已公布的题目，可以切换月份看看。
          </p>
          <button
            v-for="row in historyRows"
            :key="row.day"
            :disabled="historyBusy || busy"
            :aria-pressed="day === row.day"
            @click="chooseHistory(row.day)"
          >
            <span
              >{{ row.day }}
              <small>{{
                row.solution_state === "available" ? "题解已公布" : "题解待公布"
              }}</small></span
            ><strong>{{ row.title }}</strong>
          </button>
        </section>
      </div>
    </dialog>
    <dialog
      v-if="admin"
      ref="previewDialog"
      class="daily-dialog daily-preview-dialog"
      aria-label="成员界面预览"
      @close="previewOpen = false"
      @click="closeOnBackdrop"
    >
      <div class="daily-dialog-heading">
        <div>
          <h2>成员界面预览</h2>
          <p class="muted">
            按已保存内容和实际公布时间显示，管理端草稿保持不变。
          </p>
        </div>
        <DialogClose label="返回编辑" @close="previewDialog?.close()" />
      </div>
      <DailyProblem v-if="previewOpen" preview :initial-day="previewDay" />
    </dialog>
  </div>
</template>
<style scoped>
.statement-draft-preview {
  padding: 20px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 12px;
}
.editor-heading,
.editor-save-row,
.daily-progress-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.editor-heading {
  justify-content: space-between;
  margin-bottom: 12px;
}
.editor-heading h2 {
  margin: 0;
}
.editor-state {
  font-size: 12px;
  color: var(--muted);
  background: var(--surface-muted);
  padding: 4px 9px;
  border-radius: 6px;
}
.editor-state.is-unsaved {
  color: var(--focus);
}
.editor-basics {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
}
.duplicate-warning {
  margin: 10px 0 16px;
  padding: 12px 16px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-control);
  background: var(--surface-muted);
  color: var(--ink);
  overflow-wrap: anywhere;
}
.duplicate-warning :is(p, ul) {
  margin: 5px 0;
}
.duplicate-warning ul {
  padding-inline-start: 20px;
}
.duplicate-warning time,
.duplicate-status {
  font-size: 13px;
}
.editor-sections {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  border-bottom: 1px solid var(--line);
  margin-bottom: 22px;
}
.editor-sections button {
  min-height: 44px;
  padding: 10px 15px;
  color: var(--muted);
  border-bottom: 2px solid transparent;
}
.editor-sections button[aria-pressed="true"] {
  color: var(--ink);
  border-bottom-color: var(--ink);
  font-weight: 600;
}
.editor-sections button:hover {
  background: var(--surface-muted);
}
.editor-body {
  min-width: 0;
}
.editor-footer {
  border-top: 1px solid var(--line);
  padding-top: 20px;
  margin-top: 22px;
}
.editor-code-help summary {
  cursor: pointer;
  color: var(--muted);
  padding: 10px 0;
}
.editor-code-help p {
  margin: 6px 0 0;
  max-width: 60ch;
}
.editor-completeness {
  font-size: 13px;
  margin-bottom: 16px;
}
.daily-calendar-column {
  min-width: 0;
}
.daily-calendar-toggle {
  display: none;
}
.personal-progress-note {
  color: var(--muted);
  font-size: 13px;
  line-height: 1.8;
  margin: 16px 0 0;
}
.solution-editor-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 18px;
  justify-content: space-between;
  margin: 8px 0 16px;
  font-size: 13px;
}
.solution-tool-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.solution-source-heading {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
}
.solution-source-heading small {
  font-size: 12px;
  font-weight: 400;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.is-writing .daily-layout {
  grid-template-columns: minmax(0, 1fr);
}
.is-writing .daily-editor {
  max-width: 1400px;
  width: 100%;
  margin-inline: auto;
  box-sizing: border-box;
}
.solution-editor-tools button[aria-pressed="true"] {
  background: var(--accent-soft);
  border-color: var(--line-strong);
}
.solution-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 20px;
  min-width: 0;
}
.solution-workspace > label {
  margin: 0;
  min-width: 0;
}
.solution-workspace textarea {
  min-height: 320px;
  resize: vertical;
  font-family: inherit;
  line-height: 1.8;
}
.solution-live-preview {
  min-width: 0;
  max-height: 580px;
  overflow: auto;
  padding: 16px;
  background: var(--surface-muted);
  border-radius: 12px;
}
.solution-preview-heading,
.import-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}
.solution-preview-heading {
  justify-content: space-between;
  margin-bottom: 18px;
}
.solution-preview-heading label {
  display: flex;
  flex-direction: row;
  gap: 8px;
  align-items: center;
  margin: 0;
  font-size: 13px;
}
.solution-preview-heading input {
  width: auto;
}
.solution-raw-preview {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font: inherit;
  line-height: 1.9;
  margin: 0;
}
.solution-format-note {
  font-size: 13px;
  line-height: 1.8;
  margin: 0 0 18px;
}
.code-language-select {
  display: flex;
  flex-direction: row;
  gap: 8px;
  align-items: center;
  margin: 0;
}
.code-language-select select {
  width: auto;
  margin: 0;
}
.luogu-import {
  margin: 0 0 22px;
  padding: 0 0 18px;
  border-bottom: 1px solid var(--line);
  font-size: 13px;
  line-height: 1.8;
  overflow-wrap: anywhere;
}
.import-result p {
  margin: 10px 0 0;
}
.import-result .secondary {
  margin-left: 8px;
}
.daily-editor {
  container-type: inline-size;
}
@container (min-width: 720px) {
  .solution-workspace.with-preview {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }
}
@media (max-width: 640px) {
  .solution-tool-group {
    gap: 8px;
  }
  .solution-editor-tools {
    gap: 14px;
  }
  .solution-workspace textarea {
    min-height: 240px;
  }
  .import-result .secondary {
    margin: 8px 0 0;
  }
}
.daily-toolbar,
.daily-actions,
.daily-dialog-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.daily-toolbar {
  margin-bottom: 24px;
}
.daily-toolbar p {
  margin: 0;
  font-size: 14px;
}
.daily-actions {
  gap: 10px;
}
.daily-layout {
  display: grid;
  grid-template-columns: minmax(280px, 310px) minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}
.daily-layout-member {
  display: block;
  max-width: 1000px;
  margin: 0 auto;
}
.daily-main {
  min-width: 0;
  display: grid;
  gap: 24px;
}
.daily-progress-heading,
.daily-progress-paging {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.daily-progress-heading h2 {
  margin: 0;
  font-size: 18px;
}
.daily-member-table {
  overflow-x: auto;
}
.daily-member-table small {
  display: block;
  overflow-wrap: anywhere;
}
.daily-progress .muted {
  font-size: 13px;
  line-height: 1.8;
}
.daily-progress-notes {
  margin-top: 14px;
}
.daily-progress summary {
  cursor: pointer;
}
.daily-editor h2 {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  font-size: 20px;
}
.editor-date {
  color: var(--muted);
  font-size: 14px;
  font-weight: 400;
}
.daily-editor > .muted {
  font-size: 13px;
  margin-bottom: 24px;
}
.daily-enabled {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
.daily-enabled input {
  width: auto;
}
.daily-unsaved {
  margin-left: 12px;
}
.daily-dialog {
  scroll-padding-block: 110px 20px;
  width: min(900px, calc(100vw - 32px));
  max-height: 90dvh;
  overflow: auto;
  padding: 28px;
  border: 0;
  border-radius: 14px;
  color: var(--ink);
  background: var(--surface);
  box-shadow: var(--shadow-dialog);
}
.daily-dialog::backdrop {
  background: #15344899;
}
.daily-dialog-heading {
  position: sticky;
  top: 0;
  z-index: 2;
  background: var(--surface);
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line);
  align-items: flex-start;
  margin-bottom: 24px;
}
.daily-dialog-heading h2 {
  font-size: 23px;
  margin: 0 0 6px;
}
.daily-dialog-heading p {
  font-size: 13px;
  margin: 0;
}
.daily-history-layout {
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr);
  gap: 24px;
}
.daily-history-layout :deep(.daily-calendar) {
  padding: 0;
  border: 0;
  border-radius: 0;
}
.daily-history-list {
  min-width: 0;
}
.daily-history-list h3 {
  font-size: 15px;
  margin: 0 0 12px;
}
.daily-history-list button {
  width: 100%;
  display: block;
  text-align: left;
  padding: 16px 0;
  background: var(--surface);
  color: var(--navy);
  border: 0;
  border-bottom: 1px solid var(--line);
  border-radius: 0;
}
.daily-history-list button > span {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
  color: var(--muted);
}
.daily-history-list button strong {
  display: block;
  margin-top: 6px;
  overflow-wrap: anywhere;
}
.daily-history-list button[aria-pressed="true"] strong {
  text-decoration: underline;
  text-underline-offset: 4px;
}
.daily-preview-dialog {
  width: min(1100px, calc(100vw - 32px));
  background: var(--paper);
}
@media (max-width: 1050px) {
  .daily-calendar-toggle {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    width: 100%;
    justify-content: space-between;
  }
  .daily-calendar-region:not(.is-open) {
    display: none;
  }
  .daily-calendar-region.is-open {
    margin-top: 14px;
  }
  .editor-basics {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }
  .daily-layout {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 640px) {
  .daily-history-layout {
    grid-template-columns: 1fr;
  }
  .daily-dialog {
    padding: 20px;
  }
  .daily-toolbar {
    align-items: flex-start;
    gap: 14px;
  }
}
</style>
