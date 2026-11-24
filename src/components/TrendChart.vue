<script setup lang="ts">
import { computed } from "vue";
const props = defineProps<{ daily: { date: string; count: number }[] }>();
const step = computed(() =>
  Math.max(1, Math.ceil(Math.max(0, ...props.daily.map((d) => d.count)) / 4)),
);
const toX = (i: number) => 46 + (i * 654) / Math.max(props.daily.length - 1, 1);
const toY = (count: number) => 168 - (count / (step.value * 4)) * 148;
const points = computed(() =>
  props.daily.map((d, i) => `${toX(i)},${toY(d.count)}`).join(" "),
);
const ticks = computed(() =>
  [0, 1, 2, 3, 4].map((value) => value * step.value),
);
const dates = computed(() =>
  [
    ...new Set(
      [0, 1, 2, 3, 4].map((value) =>
        Math.round(((props.daily.length - 1) * value) / 4),
      ),
    ),
  ]
    .map((index) => props.daily[index]?.date)
    .filter(Boolean),
);
const total = computed(() => props.daily.reduce((s, d) => s + d.count, 0));
</script>
<template>
  <div class="chart">
    <svg
      viewBox="0 0 716 174"
      role="img"
      :aria-label="`最近${daily.length}天新增AC ${total}题`"
    >
      <g v-for="tick in ticks" :key="tick" aria-hidden="true">
        <text x="36" :y="toY(tick) + 4" text-anchor="end">{{ tick }}</text>
        <line
          x1="46"
          x2="700"
          :y1="toY(tick)"
          :y2="toY(tick)"
          class="chart-rule"
          :stroke-dasharray="tick ? '4 5' : undefined"
        />
      </g>
      <polyline
        :points="points"
        fill="none"
        stroke="var(--teal)"
        stroke-width="2"
        stroke-linejoin="round"
      />
      <g v-for="(d, i) in daily" :key="d.date">
        <circle
          v-if="d.count"
          :cx="toX(i)"
          :cy="toY(d.count)"
          :r="daily.length <= 30 ? 3.2 : 2"
          fill="var(--teal)"
        >
          <title>{{ d.date }}：{{ d.count }}题</title>
        </circle>
      </g>
    </svg>
    <div class="chart-dates" aria-hidden="true">
      <span v-for="date in dates" :key="date">{{ date?.slice(5) }}</span>
    </div>
    <p v-if="!total" class="chart-empty">
      所选范围内没有新增 AC，可调整平台或时间范围。
    </p>
  </div>
</template>
<style scoped>
.chart {
  min-height: 0;
}
.chart-dates {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  color: var(--muted);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  padding-inline: 6.4% 2.3%;
}
.chart-rule {
  stroke: var(--line);
}
.chart text {
  font-size: 15px;
}
.chart-empty {
  color: var(--muted);
  margin-top: 12px;
}
</style>
