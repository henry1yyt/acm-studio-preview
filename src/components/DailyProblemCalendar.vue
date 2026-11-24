<script setup lang="ts">
import { computed } from "vue";
import type { Daily } from "./DailyProblem.types";
const props = defineProps<{
  month: string;
  day: string;
  today?: string;
  rows: Daily[];
  admin: boolean;
  busy: boolean;
}>();
const emit = defineEmits<{
  choose: [day: string];
  month: [month: string];
  reload: [];
}>();
const stateLabels = { empty: "未编辑", draft: "未完成", complete: "已编辑" };
const stateShortLabels = { empty: "空", draft: "草稿", complete: "齐全" };
const progressLabels = {
  passed: "通过",
  attempted: "未通过",
  not_started: "未做",
  unknown: "待核对",
};
const progressShortLabels = {
  passed: "通过",
  attempted: "未过",
  not_started: "未做",
  unknown: "核对",
};
function memberState(value: string) {
  return byDay.value.get(value)?.my_state || "unknown";
}
function memberLabel(value: string) {
  return byDay.value.has(value) ? progressLabels[memberState(value)] : "未安排";
}
function hint(value: string) {
  const row = byDay.value.get(value);
  return row
    ? `${row.title} · ${memberLabel(value)}。${row.my_state_note || "请重新读取日历核对。"}${row.my_checked_at ? " 最近成功同步：" + new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", dateStyle: "short", timeStyle: "short", hour12: false }).format(row.my_checked_at * 1000) : ""}`
    : "尚无已公布题目";
}
const byDay = computed(() => new Map(props.rows.map((row) => [row.day, row])));
const cells = computed(() => {
  if (!/^\d{4}-\d{2}$/.test(props.month)) return [];
  const first = new Date(props.month + "-01T00:00:00Z"),
    end = new Date(first);
  end.setUTCMonth(end.getUTCMonth() + 1);
  end.setUTCDate(0);
  return [
    ...Array.from({ length: (first.getUTCDay() + 6) % 7 }, () => ""),
    ...Array.from(
      { length: end.getUTCDate() },
      (_, i) => `${props.month}-${String(i + 1).padStart(2, "0")}`,
    ),
  ];
});
function choose(day: string) {
  emit("choose", day);
}
function changeDate(event: Event) {
  const value = (event.target as HTMLInputElement).value;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) emit("choose", value);
}
function changeMonth(event: Event) {
  const value = (event.target as HTMLInputElement).value;
  if (/^\d{4}-\d{2}$/.test(value)) emit("month", value);
}
function shiftMonth(delta: number) {
  const date = new Date(props.month + "-01T00:00:00Z");
  date.setUTCMonth(date.getUTCMonth() + delta);
  const value = date.toISOString().slice(0, 7);
  if (/^\d{4}-\d{2}$/.test(value)) emit("month", value);
}
</script>
<template>
  <section class="panel daily-calendar">
    <h2>每日一题日历</h2>
    <label
      >查看月份<input
        type="month"
        aria-label="每日一题月份"
        :value="month"
        :disabled="busy"
        @change="changeMonth"
    /></label>
    <div class="daily-calendar-tools">
      <button
        class="secondary"
        :disabled="busy || !month || month === '0001-01'"
        @click="shiftMonth(-1)"
      >
        上个月
      </button>
      <button
        class="secondary"
        :disabled="busy || !today"
        @click="today && choose(today)"
      >
        今天
      </button>
      <button
        class="secondary"
        :disabled="busy || !month || month === '9999-12'"
        @click="shiftMonth(1)"
      >
        下个月
      </button>
    </div>
    <div class="daily-grid" role="group" aria-label="每日一题日期">
      <span
        v-for="name in ['一', '二', '三', '四', '五', '六', '日']"
        :key="name"
        class="daily-weekday"
        aria-hidden="true"
        >{{ name }}</span
      >
      <template
        v-for="(value, index) in cells"
        :key="value || 'blank-' + index"
      >
        <span v-if="!value" aria-hidden="true"></span>
        <button
          v-else
          :aria-label="`选择每日一题 ${value}，${admin ? stateLabels[byDay.get(value)?.editing_state || 'empty'] : memberLabel(value)}`"
          :title="admin ? undefined : hint(value)"
          :data-progress="
            !admin && byDay.has(value) ? memberState(value) : undefined
          "
          :aria-pressed="day === value"
          :disabled="busy || (!admin && !!today && value > today)"
          :class="{
            selected: day === value,
            scheduled: byDay.has(value),
            today: value === today,
            'edit-empty':
              admin &&
              (!byDay.get(value)?.editing_state ||
                byDay.get(value)?.editing_state === 'empty'),
            'edit-draft': admin && byDay.get(value)?.editing_state === 'draft',
            'edit-complete':
              admin && byDay.get(value)?.editing_state === 'complete',
          }"
          @click="choose(value)"
        >
          <span>{{ Number(value.slice(-2)) }}</span>
          <small v-if="admin || byDay.has(value)">{{
            byDay.get(value)?.enabled === false
              ? "停用"
              : admin
                ? stateShortLabels[byDay.get(value)?.editing_state || "empty"]
                : progressShortLabels[memberState(value)]
          }}</small>
        </button>
      </template>
    </div>
    <p v-if="admin" class="daily-legend" aria-label="日历编辑状态图例">
      <span class="legend-empty">红：未编辑</span
      ><span class="legend-draft">蓝：未完成</span
      ><span class="legend-complete">绿：已编辑</span>
    </p>
    <p v-if="admin" class="muted">
      标题、原题链接或题目内容、题解齐全后标绿；颜色表示已保存状态，停用单独标注。
    </p>
    <p v-if="!admin" class="daily-legend" aria-label="日历过题状态图例">
      <span class="legend-complete">绿：通过</span
      ><span class="legend-empty">红：未通过</span
      ><span class="legend-draft">蓝：未做</span><span>灰：待核对</span>
    </p>
    <p v-if="!admin" class="muted">
      按本人已验证账号的已同步记录核对。灰色表示暂不能判断；洛谷过题快照不能区分未做与未通过。同步记录后可重新读取日历。
    </p>
    <label class="daily-jump"
      >跳转日期<input
        type="date"
        aria-label="跳转每日一题日期"
        :value="day"
        :max="admin ? undefined : today"
        :disabled="busy"
        @change="changeDate"
    /></label>
    <p class="muted">
      {{
        admin
          ? "可直接输入日期，编辑任意一天的安排。"
          : "点击有题日期查看历史题目与已公布题解。"
      }}
    </p>
    <button class="secondary" :disabled="busy" @click="$emit('reload')">
      重新读取
    </button>
  </section>
</template>
<style scoped>
.daily-calendar {
  min-width: 0;
  padding: 22px;
}
.daily-calendar h2 {
  margin: 0 0 22px;
  font-size: 18px;
}
.daily-calendar-tools {
  display: flex;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 18px;
}
.daily-calendar-tools .secondary {
  padding: 8px 10px;
}
.daily-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 3px;
}
.daily-weekday {
  text-align: center;
  font-size: 12px;
  color: var(--muted);
  padding-bottom: 8px;
}
.daily-grid button {
  min-height: 50px;
  padding: 4px 1px;
  border-radius: 6px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-size: 14px;
}
.daily-grid
  button.scheduled:not(
    .edit-empty,
    .edit-draft,
    .edit-complete,
    [data-progress]
  ) {
  background: var(--surface-muted);
}
.daily-grid
  button.selected:not(
    .edit-empty,
    .edit-draft,
    .edit-complete,
    [data-progress]
  ) {
  background: var(--navy);
  color: var(--surface);
}
.daily-grid button.today {
  box-shadow: inset 0 0 0 1px var(--teal);
}
.daily-grid small {
  font-size: 11px;
}
.daily-grid button.edit-empty,
.daily-grid button[data-progress="attempted"] {
  background: #fef2f2;
  color: #a92525;
}
.daily-grid button.edit-draft,
.daily-grid button[data-progress="not_started"] {
  background: #eaf2ff;
  color: #224b92;
}
.daily-grid button.edit-complete,
.daily-grid button[data-progress="passed"] {
  background: #e8f5ea;
  color: #176339;
}
.daily-grid button[data-progress="unknown"] {
  background: var(--surface-muted);
  color: #526477;
}
.daily-grid
  button.selected:is(
    .edit-empty,
    .edit-draft,
    .edit-complete,
    [data-progress]
  ) {
  outline: 2px solid var(--navy);
  outline-offset: -2px;
}
.daily-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
  margin-top: 16px;
}
.legend-empty {
  color: #a92525;
}
.legend-draft {
  color: #224b92;
}
.legend-complete {
  color: #176339;
}
.daily-jump {
  margin-top: 22px;
}
.daily-calendar .muted {
  font-size: 13px;
  line-height: 1.8;
}
</style>
