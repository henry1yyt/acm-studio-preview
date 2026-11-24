<script setup lang="ts">
import { ref, nextTick, onMounted, onUnmounted, onDeactivated } from "vue";
import { onBeforeRouteLeave, onBeforeRouteUpdate } from "vue-router";
import DialogClose from "./DialogClose.vue";
const props = defineProps<{
  title: string;
  busy: boolean;
  wide?: boolean;
  count?: number;
  dirty?: boolean;
  split?: boolean;
  returnFocus?: HTMLElement | null;
}>();
const emit = defineEmits<{ close: [] }>();
const dialog = ref<HTMLDialogElement | null>(null);
let opener: HTMLElement | null = null,
  overflow = "",
  restored = false;
function restore() {
  if (restored) return;
  restored = true;
  dialog.value?.close();
  document.documentElement.style.overflow = overflow;
  if (opener?.isConnected) opener.focus({ preventScroll: true });
}
function close() {
  if (
    !props.busy &&
    (!props.dirty || window.confirm("当前有未保存的修改，放弃草稿并关闭？"))
  ) {
    restore();
    emit("close");
  }
}
function backdrop(event: MouseEvent) {
  if (event.target !== dialog.value || !dialog.value) return;
  const r = dialog.value.getBoundingClientRect();
  if (
    event.clientX < r.left ||
    event.clientX > r.right ||
    event.clientY < r.top ||
    event.clientY > r.bottom
  )
    close();
}
onMounted(async () => {
  opener = props.returnFocus ?? (document.activeElement as HTMLElement);
  overflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = "hidden";
  await nextTick();
  if (!restored) dialog.value?.showModal();
});
onUnmounted(restore);
onDeactivated(() => {
  restore();
  emit("close");
});
function canLeave() {
  return (
    !props.busy &&
    (!props.dirty || window.confirm("当前有未保存的修改，放弃草稿并离开？"))
  );
}
onBeforeRouteLeave(canLeave);
onBeforeRouteUpdate(canLeave);
</script>
<template>
  <Teleport to="body">
    <dialog
      ref="dialog"
      class="training-action-dialog"
      :class="{ 'is-wide': wide }"
      :aria-label="title"
      :aria-busy="busy"
      @cancel.prevent="close"
      @click="backdrop"
    >
      <header>
        <div class="dialog-title">
          <h2>{{ title }}</h2>
          <span v-if="count !== undefined" class="dialog-count"
            >共 {{ count }} 题</span
          >
        </div>
        <DialogClose :label="'关闭' + title" :disabled="busy" @close="close" />
      </header>
      <div class="training-action-body" :class="{ 'split-body': split }">
        <slot />
      </div>
      <footer v-if="$slots.footer" class="training-action-footer">
        <slot name="footer" :close="close" />
      </footer>
    </dialog>
  </Teleport>
</template>
<style scoped>
.training-action-dialog {
  width: min(760px, calc(100% - 32px));
  max-height: calc(100dvh - 32px);
  padding: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  overscroll-behavior: contain;
  border: 0;
  border-radius: 16px;
  background: var(--surface);
  color: var(--ink);
  box-shadow: var(--shadow-dialog);
}
.training-action-dialog:not([open]) {
  display: none;
}
.training-action-dialog.is-wide {
  width: min(1120px, calc(100% - 32px));
  height: min(820px, calc(100dvh - 32px));
}
.dialog-title {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px 16px;
  min-width: 0;
  overflow-wrap: anywhere;
}
.dialog-count {
  font-size: 13px;
  color: var(--muted);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.training-action-dialog::backdrop {
  background: #06192d99;
}
header {
  flex: none;
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  gap: 20px;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  background: var(--surface);
  border-bottom: 1px solid var(--line);
}
h2 {
  font-size: 22px;
  margin: 0;
}
.training-action-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  padding: 24px;
}
.training-action-footer {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: end;
  gap: 12px;
  padding: 16px 24px;
  border-top: 1px solid var(--line);
  flex: none;
}
.split-body {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.split-body :deep(> form) {
  flex: 1;
  min-height: 0;
}
@media (max-width: 760px) {
  .split-body {
    display: block;
    overflow: auto;
  }
  .split-body :deep(> form) {
    height: auto;
    min-height: 0;
  }
}
@media (max-width: 600px) {
  .training-action-dialog {
    width: calc(100% - 16px);
    max-height: calc(100dvh - 16px);
  }
  header,
  .training-action-body {
    padding: 16px;
  }
  h2 {
    font-size: 19px;
  }
}
</style>
