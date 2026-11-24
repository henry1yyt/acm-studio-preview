<script setup lang="ts">
import { computed, nextTick } from "vue";
import type { TrainingCalendarDay } from "../api/training-planner";
const props = defineProps<{
  month: string;
  day: string;
  today: string;
  rows: TrainingCalendarDay[];
  busy: boolean;
  available: boolean;
  archived: boolean;
  active: boolean;
}>();
const emit = defineEmits<{ choose: [day: string]; month: [month: string] }>();
const byDay = computed(() => new Map(props.rows.map((row) => [row.day, row])));
const cells = computed(() => {
  const first = new Date(props.month + "-01T00:00:00Z");
  if (!Number.isFinite(first.getTime())) return [];
  const n = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return [
    ...Array.from({ length: (first.getUTCDay() + 6) % 7 }, () => ""),
    ...Array.from(
      { length: n },
      (_, i) => `${props.month}-${String(i + 1).padStart(2, "0")}`,
    ),
  ];
});
function count(day: string) {
  const row = byDay.value.get(day);
  return row ? (props.archived ? row.archived : row.total) : 0;
}
function label(day: string) {
  if (!props.available) return "安排待重新读取";
  const row = byDay.value.get(day);
  return props.archived
    ? `已归档${count(day)}题`
    : `${count(day)}题，已通过${row?.solved || 0}题`;
}
function shift(delta: number) {
  const date = new Date(props.month + "-01T00:00:00Z");
  date.setUTCMonth(date.getUTCMonth() + delta);
  emit("month", date.toISOString().slice(0, 7));
}
function monthChanged(event: Event) {
  const value = (event.target as HTMLInputElement).value;
  if (/^\d{4}-\d{2}$/.test(value) && value >= "2000-01" && value <= "2100-12")
    emit("month", value);
  nextTick(() => {
    (event.target as HTMLInputElement).value = props.month;
  });
}
</script>
<template>
  <aside class="training-calendar" aria-label="训练安排日历">
    <div class="calendar-top">
      <h3>训练日历</h3>
      <button
        type="button"
        class="text-button"
        :disabled="busy"
        @click="emit('choose', today)"
      >
        回到今天
      </button>
    </div>
    <div class="calendar-month-controls">
      <button
        type="button"
        class="secondary calendar-arrow"
        :disabled="busy || month <= '2000-01'"
        aria-label="上个月训练安排"
        @click="shift(-1)"
      >
        <svg
          viewBox="0 0 20 20"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          aria-hidden="true"
        >
          <path d="m12 4-6 6 6 6" />
        </svg>
      </button>
      <label
        ><span class="calendar-month-label">查看月份</span
        ><input
          type="month"
          :value="month"
          min="2000-01"
          max="2100-12"
          :disabled="busy"
          aria-label="训练安排月份"
          @change="monthChanged"
      /></label>
      <button
        type="button"
        class="secondary calendar-arrow"
        :disabled="busy || month >= '2100-12'"
        aria-label="下个月训练安排"
        @click="shift(1)"
      >
        <svg
          viewBox="0 0 20 20"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          aria-hidden="true"
        >
          <path d="m8 4 6 6-6 6" />
        </svg>
      </button>
    </div>
    <div
      class="training-calendar-grid"
      role="group"
      aria-label="按日期选择训练安排"
    >
      <span
        v-for="name in ['一', '二', '三', '四', '五', '六', '日']"
        :key="name"
        class="calendar-weekday"
        aria-hidden="true"
        >{{ name }}</span
      >
      <template v-for="(value, i) in cells" :key="value || `blank-${i}`">
        <button
          v-if="value"
          type="button"
          :disabled="busy"
          :aria-label="`选择训练安排 ${value}，${label(value)}`"
          :aria-pressed="active && value === day"
          :title="label(value)"
          :class="{
            today: value === today,
            scheduled: count(value) > 0,
            complete:
              !archived && count(value) > 0 && byDay.get(value)?.open === 0,
          }"
          @click="emit('choose', value)"
        >
          <span>{{ Number(value.slice(-2)) }}</span
          ><small>{{
            count(value)
              ? archived
                ? `${count(value)}题`
                : `${byDay.get(value)?.solved || 0}/${count(value)}`
              : ""
          }}</small></button
        ><span v-else aria-hidden="true"></span>
      </template>
    </div>
    <p class="calendar-legend">
      {{
        !available
          ? busy
            ? "正在读取日历安排…"
            : "日历暂未读取，请刷新重试。"
          : archived
            ? "角标显示已归档题数。"
            : "角标为未归档的已通过 / 安排题数。绿色表示当天全部通过。"
      }}
    </p>
    <p class="calendar-legend">点击日期查看安排；日期按北京时间计算。</p>
  </aside>
</template>
<style scoped>
.training-calendar {
  min-width: 0;
  padding-right: 24px;
  border-right: 1px solid var(--line);
}
.calendar-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}
.calendar-top h3 {
  margin: 0;
  font-size: 18px;
}
.calendar-top button {
  padding: 8px 0;
  font-size: 13px;
}
.calendar-month-controls {
  display: flex;
  align-items: end;
  gap: 8px;
  margin-bottom: 20px;
}
.calendar-month-controls label {
  min-width: 0;
  flex: 1;
  margin: 0;
}
.calendar-month-label {
  font-size: 12px;
}
.calendar-month-controls input {
  width: 100%;
  min-width: 0;
  padding: 8px;
  font-size: 14px;
}
.calendar-arrow {
  display: grid;
  place-items: center;
  padding: 10px;
  min-height: 40px;
}
.training-calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 3px;
}
.calendar-weekday {
  text-align: center;
  color: var(--muted);
  font-size: 12px;
  margin-bottom: 8px;
}
.training-calendar-grid button {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 0;
  min-height: 48px;
  padding: 4px 0;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}
.training-calendar-grid button:hover:not(:disabled) {
  border-color: var(--line-strong);
  background: var(--surface-muted);
}
.training-calendar-grid button.scheduled {
  background: var(--accent-soft);
}
.training-calendar-grid button.complete {
  background: var(--daily-good-bg, #e3f3eb);
  color: var(--daily-good, #237351);
}
.training-calendar-grid button.today {
  border-color: var(--teal);
}
.training-calendar-grid button[aria-pressed="true"] {
  background: var(--ink);
  color: var(--surface);
}
.training-calendar-grid small {
  min-height: 14px;
  font-size: 10px;
}
.calendar-legend {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.7;
  margin: 16px 0 0;
}
@media (max-width: 860px) {
  .training-calendar {
    border-right: 0;
    border-bottom: 1px solid var(--line);
    padding: 0 0 22px;
  }
}
</style>
