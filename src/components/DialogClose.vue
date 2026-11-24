<script setup lang="ts">
defineProps<{ label: string; disabled?: boolean }>();
const emit = defineEmits<{ close: [] }>();
</script>
<template>
  <button
    class="dialog-close"
    type="button"
    :aria-label="label"
    :title="label"
    :disabled="disabled"
    @click="emit('close')"
  >
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
    >
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  </button>
</template>
<style scoped>
.dialog-close {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 1px solid var(--line-strong);
  border-radius: 50%;
  background: var(--surface);
  color: var(--ink);
  cursor: pointer;
}
.dialog-close:hover:not(:disabled) {
  background: var(--surface-muted);
  border-color: var(--ink);
}
.dialog-close:active:not(:disabled) {
  background: var(--accent-soft);
}
.dialog-close:focus-visible {
  outline: 2px solid var(--focus);
  outline-offset: 3px;
}
.dialog-close:disabled {
  opacity: 0.55;
  cursor: wait;
}
</style>
