<script setup lang="ts">
import {
  computed,
  nextTick,
  onDeactivated,
  onMounted,
  onUnmounted,
  ref,
} from "vue";
import { onBeforeRouteLeave, onBeforeRouteUpdate } from "vue-router";
import type { PlanResult, PlanSource } from "../api/training-planner";
import DialogClose from "./DialogClose.vue";
import TrainingBatchPlanner from "./TrainingBatchPlanner.vue";

const props = defineProps<{
  source?: PlanSource;
  topics?: { id: number; title: string }[];
}>();
const emit = defineEmits<{
  close: [];
  busy: [value: boolean];
  done: [result: PlanResult];
}>();
const dialog = ref<HTMLDialogElement | null>(null);
const selected = ref<PlanSource | null>(props.source || null);
const busy = ref(false),
  search = ref("");
const choices = computed(() =>
  (props.topics || []).filter((topic) =>
    topic.title
      .toLocaleLowerCase()
      .includes(search.value.trim().toLocaleLowerCase()),
  ),
);
let opener: HTMLElement | null = null,
  previousOverflow = "",
  restored = false;
function restore() {
  if (restored) return;
  restored = true;
  dialog.value?.close();
  document.documentElement.style.overflow = previousOverflow;
  if (opener?.isConnected) opener.focus({ preventScroll: true });
}
function close() {
  if (!busy.value) {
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
function state(value: boolean) {
  busy.value = value;
  emit("busy", value);
}
function done(result: PlanResult) {
  state(false);
  restore();
  emit("done", result);
}
function changeSource() {
  if (
    !busy.value &&
    window.confirm("更换题单会清空本次尚未确认的排期设置，是否继续？")
  )
    selected.value = null;
}
onMounted(async () => {
  opener = document.activeElement as HTMLElement;
  previousOverflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = "hidden";
  await nextTick();
  dialog.value?.showModal();
});
onDeactivated(() => {
  restore();
  emit("close");
});
onUnmounted(() => {
  restore();
  emit("busy", false);
});
onBeforeRouteLeave(() => !busy.value);
onBeforeRouteUpdate(() => !busy.value);
</script>

<template>
  <Teleport to="body">
    <dialog
      ref="dialog"
      class="training-import-dialog"
      aria-labelledby="training-import-title"
      :aria-busy="busy"
      @cancel.prevent="close"
      @click="backdrop"
    >
      <header class="import-dialog-heading">
        <h2 id="training-import-title">预览题单并安排训练</h2>
        <DialogClose label="关闭题单导入" :disabled="busy" @close="close" />
      </header>
      <div class="import-dialog-body">
        <template v-if="!selected">
          <p class="muted">
            选择已有题单，或输入题号新建。预览不会保存任何改动。
          </p>
          <button class="secondary" @click="selected = { kind: 'quick' }">
            输入题号新建题单
          </button>
          <h3>我的题单</h3>
          <label
            >查找题单<input
              v-model="search"
              aria-label="查找待安排题单"
              placeholder="输入题单名称"
              maxlength="120"
          /></label>
          <ul class="import-topic-list" aria-label="可安排的题单">
            <li v-for="topic in choices" :key="topic.id">
              <button @click="selected = { kind: 'topic', topic_id: topic.id }">
                <span>{{ topic.title }}</span
                ><span>预览并安排</span>
              </button>
            </li>
          </ul>
          <p v-if="!choices.length" class="muted">
            没有匹配的题单。可输入题号新建，或先在预设题单中选择一份。
          </p>
        </template>
        <template v-else>
          <button
            v-if="!source"
            class="secondary"
            :disabled="busy"
            @click="changeSource"
          >
            更换题单或输入方式
          </button>
          <TrainingBatchPlanner
            :key="JSON.stringify(selected)"
            :source="selected"
            @close="close"
            @busy="state"
            @done="done"
          />
        </template>
      </div>
    </dialog>
  </Teleport>
</template>

<style scoped>
.training-import-dialog {
  width: min(1120px, calc(100% - 40px));
  max-height: calc(100dvh - 40px);
  padding: 0;
  border: 0;
  border-radius: 16px;
  background: var(--surface);
  color: var(--ink);
  box-shadow: var(--shadow-dialog);
  overflow: auto;
  overscroll-behavior: contain;
}
.training-import-dialog::backdrop {
  background: #06192d99;
}
.import-dialog-heading {
  position: sticky;
  top: 0;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 20px 28px;
  background: var(--surface);
  border-bottom: 1px solid var(--line);
}
.import-dialog-heading h2 {
  margin: 0;
  font-size: 22px;
}
.import-dialog-body {
  padding: 24px 28px;
}
.import-topic-list {
  list-style: none;
  padding: 0;
  margin: 16px 0 0;
}
.import-topic-list li {
  border-bottom: 1px solid var(--line);
}
.import-topic-list button {
  display: flex;
  width: 100%;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  background: transparent;
  color: var(--ink);
  border: 0;
  border-radius: 0;
  padding: 18px 4px;
  text-align: left;
}
.import-topic-list button:hover {
  background: var(--surface-muted);
}
.import-topic-list span:first-child {
  overflow-wrap: anywhere;
}
.import-topic-list span:last-child {
  flex-shrink: 0;
  font-size: 13px;
  color: var(--muted);
}
@media (max-width: 600px) {
  .training-import-dialog {
    width: calc(100% - 16px);
    max-height: calc(100dvh - 16px);
  }
  .import-dialog-heading {
    padding: 16px;
    gap: 12px;
  }
  .import-dialog-heading h2 {
    font-size: 19px;
  }
  .import-dialog-body {
    padding: 16px;
  }
  .import-topic-list button {
    flex-wrap: wrap;
  }
}
</style>
