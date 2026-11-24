<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
const message = ref("");
let timer: ReturnType<typeof setTimeout> | undefined;
function show(event: Event) {
  const text = (event as CustomEvent).detail?.message;
  if (!text) return;
  message.value = text;
  clearTimeout(timer);
  timer = setTimeout(() => (message.value = ""), 9000);
}
onMounted(() => window.addEventListener("acm-sync-feedback", show));
onUnmounted(() => {
  clearTimeout(timer);
  window.removeEventListener("acm-sync-feedback", show);
});
</script>
<template>
  <aside v-if="message" class="sync-toast" aria-label="同步提示">
    <p role="status">{{ message }}</p>
    <button
      type="button"
      class="icon-button"
      aria-label="关闭同步提示"
      @click="message = ''"
    >
      <svg
        viewBox="0 0 24 24"
        width="20"
        height="20"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        aria-hidden="true"
      >
        <path d="m6 6 12 12M18 6 6 18" />
      </svg>
    </button>
  </aside>
</template>
<style scoped>
.sync-toast {
  position: fixed;
  z-index: 1500;
  inset: auto 1.25rem 1.25rem auto;
  max-width: min(29rem, calc(100vw - 2.5rem));
  display: flex;
  align-items: start;
  gap: 0.75rem;
  padding: 1rem 1.25rem;
  background: var(--surface, #fffdf7);
  color: var(--ink, #254650);
  box-shadow: var(--shadow-dialog);
  border-radius: 12px;
}
p {
  margin: 0;
  line-height: 1.65;
}
button {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  padding: 0;
  color: inherit;
}
</style>
