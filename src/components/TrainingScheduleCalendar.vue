<script setup lang="ts">
import { computed, ref, watch } from "vue";
const props = defineProps<{
  start: string;
  dates: string[];
  manual: boolean;
  disabled: boolean;
  stale: boolean;
  rows: { due_date: string | null; state: string }[];
}>();
const emit = defineEmits<{
  start: [value: string];
  dates: [value: string[]];
}>();
const month = ref(props.start.slice(0, 7));
watch(
  () => props.start,
  (value) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) month.value = value.slice(0, 7);
  },
);
const cells = computed(() => {
  if (
    !/^\d{4}-\d{2}$/.test(month.value) ||
    month.value < "2000-01" ||
    month.value > "2100-12"
  )
    return [];
  const first = new Date(month.value + "-01T00:00:00Z");
  if (!Number.isFinite(first.getTime())) return [];
  const n = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return [
    ...Array.from({ length: (first.getUTCDay() + 6) % 7 }, () => ""),
    ...Array.from(
      { length: n },
      (_, i) => `${month.value}-${String(i + 1).padStart(2, "0")}`,
    ),
  ];
});
const planned = computed(() => {
  const result = new Map<string, number>();
  if (!props.stale)
    for (const row of props.rows)
      if (["schedule", "reschedule"].includes(row.state) && row.due_date)
        result.set(row.due_date, (result.get(row.due_date) || 0) + 1);
  return result;
});
function shift(delta: number) {
  if (!cells.value.length) {
    month.value = props.start.slice(0, 7);
    return;
  }
  const value = new Date(month.value + "-01T00:00:00Z");
  value.setUTCMonth(value.getUTCMonth() + delta);
  month.value = value.toISOString().slice(0, 7);
}
function choose(day: string) {
  if (props.disabled) return;
  if (!props.manual) emit("start", day);
  else
    emit(
      "dates",
      props.dates.includes(day)
        ? props.dates.filter((d) => d !== day)
        : [...props.dates, day].sort(),
    );
}
</script>
<template>
  <section class="schedule-calendar" aria-label="训练日期日历">
    <div class="calendar-month">
      <button
        type="button"
        class="secondary"
        aria-label="上个月训练日历"
        :disabled="disabled || month <= '2000-01'"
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
        >训练月份<input
          v-model="month"
          type="month"
          min="2000-01"
          max="2100-12"
          required
          aria-label="训练日历月份"
          :disabled="disabled"
      /></label>
      <button
        type="button"
        class="secondary"
        aria-label="下个月训练日历"
        :disabled="disabled || month >= '2100-12'"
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
    <div class="calendar-week" aria-hidden="true">
      <span v-for="d in ['一', '二', '三', '四', '五', '六', '日']" :key="d">{{
        d
      }}</span>
    </div>
    <div class="calendar-days">
      <template v-for="(day, i) in cells" :key="day || `empty-${i}`">
        <button
          v-if="day"
          type="button"
          :disabled="
            disabled || (manual && dates.length >= 100 && !dates.includes(day))
          "
          :aria-label="`${manual ? '选择训练日期' : '选择开始日期'} ${day}${planned.has(day) ? `，安排${planned.get(day)}题` : ''}`"
          :aria-pressed="manual ? dates.includes(day) : start === day"
          :class="{ planned: planned.has(day) }"
          @click="choose(day)"
        >
          <span>{{ Number(day.slice(-2)) }}</span
          ><small>{{
            planned.has(day)
              ? `${planned.get(day)}题`
              : manual && dates.includes(day)
                ? "已选"
                : ""
          }}</small></button
        ><span v-else></span>
      </template>
    </div>
    <p class="calendar-note">
      {{
        manual
          ? `已选 ${dates.length} 天，可跨月多选，再点取消。`
          : "点击日期设置开始日；更新预览后，日历会显示每天的题数。"
      }}
    </p>
    <button
      v-if="manual && dates.length"
      type="button"
      class="secondary"
      :disabled="disabled"
      @click="emit('dates', [])"
    >
      清空所选训练日
    </button>
  </section>
</template>
<style scoped>
.schedule-calendar {
  padding: 16px;
  background: var(--surface-muted);
  border-radius: 12px;
  min-width: 0;
}
.calendar-month {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.calendar-month > button {
  display: grid;
  place-items: center;
  min-width: 40px;
  padding: 10px;
}
.calendar-month label {
  min-width: 0;
  font-size: 12px;
}
.calendar-month input {
  width: 100%;
  min-width: 0;
  padding: 8px;
  font-size: 14px;
}
.calendar-week,
.calendar-days {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 3px;
}
.calendar-week {
  text-align: center;
  font-size: 12px;
  color: var(--muted);
  margin: 16px 0 8px;
}
.calendar-days button {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 0;
  min-height: 46px;
  padding: 3px 0;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}
.calendar-days button:hover:not(:disabled) {
  background: var(--surface);
  border-color: var(--line-strong);
}
.calendar-days button.planned {
  background: var(--accent-soft);
}
.calendar-days button[aria-pressed="true"] {
  background: var(--ink);
  color: var(--surface);
}
.calendar-days small {
  font-size: 10px;
  min-height: 13px;
}
.calendar-note {
  font-size: 12px;
  line-height: 1.7;
  color: var(--muted);
}
</style>
