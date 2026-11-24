<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { request } from "../api/client";
const wait = ref(0);
let remainingUntil = 0;
const remaining = computed(
  () =>
    `${Math.floor(wait.value / 60)}分${String(wait.value % 60).padStart(2, "0")}秒`,
);
function update(event: Event) {
  const detail = (event as CustomEvent).detail;
  if (typeof detail?.retry_after === "number") {
    remainingUntil = Date.now() + detail.retry_after * 1000;
    tick();
  }
}
function tick() {
  wait.value = Math.max(0, Math.ceil((remainingUntil - Date.now()) / 1000));
}
let timer: ReturnType<typeof setInterval> | undefined;
let disposed = false;
onMounted(async () => {
  window.addEventListener("acm-sync-feedback", update);
  timer = setInterval(tick, 1000);
  try {
    const result = await request<{ retry_after: number }>("/sync-status");
    if (!disposed)
      update(new CustomEvent("acm-sync-feedback", { detail: result.data }));
  } catch {
    /* Failed hints do not prevent reading stored records. */
  }
});
onUnmounted(() => {
  disposed = true;
  clearInterval(timer);
  window.removeEventListener("acm-sync-feedback", update);
});
</script>
<template>
  <p class="sync-delay-note muted">
    刚通过的题目可能尚未出现在 OJ
    的公开页面或接口中，本站需等平台更新后才能同步到。手动同步每5分钟一次，各入口共用间隔；查看已有记录不受影响。
    <span v-if="wait" class="sync-wait">下次可同步：{{ remaining }}后</span>
  </p>
</template>
<style scoped>
.sync-delay-note {
  max-width: 75ch;
  font-size: 0.875rem;
  line-height: 1.7;
  margin-block: 0.75rem;
}
.sync-wait {
  display: block;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}
</style>
