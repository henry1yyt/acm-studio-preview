<script setup lang="ts">
defineProps<{ disabled?: boolean }>();
const emit = defineEmits<{ back: [] }>();
</script>
<template>
  <button
    class="form-back"
    type="button"
    :disabled="disabled"
    aria-label="返回海景主页"
    title="返回海景主页"
    @click="emit('back')"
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
      stroke-linejoin="round"
    >
      <path d="M20 12H4m7-7-7 7 7 7" />
    </svg>
  </button>
</template>
<style scoped>
.form-back {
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
.form-back:hover {
  background: var(--surface-muted);
  border-color: var(--ink);
}
.form-back:disabled {
  cursor: wait;
  opacity: 0.55;
}
.form-back:focus-visible {
  outline: 2px solid var(--focus);
  outline-offset: 3px;
}
</style>
