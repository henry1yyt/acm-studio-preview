<script setup lang="ts">
import type { Daily } from "./DailyProblem.types";
defineProps<{ state?: Daily["my_state"] }>();
const labels = {
  passed: "已通过",
  attempted: "未通过",
  not_started: "未做",
  unknown: "待核对",
};
</script>
<template>
  <span class="daily-state" :data-state="state || 'unknown'">
    {{ labels[state || "unknown"] }}
  </span>
</template>
<style scoped>
.daily-state {
  display: inline-flex;
  align-items: center;
  border-radius: 6px;
  padding: 4px 9px;
  font: 500 12px/1.5 var(--font-ui);
  white-space: nowrap;
  background: var(--surface-muted);
  color: var(--muted);
}
.daily-state[data-state="passed"] {
  background: var(--daily-good-bg, #e8f5ea);
  color: var(--daily-good, #176339);
}
.daily-state[data-state="attempted"] {
  background: var(--daily-bad-bg, #fef2f2);
  color: var(--daily-bad, #a92525);
}
.daily-state[data-state="not_started"] {
  background: var(--daily-new-bg, #eaf2ff);
  color: var(--daily-new, #224b92);
}
</style>
