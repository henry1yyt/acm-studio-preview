<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { request, type Problem } from "../api/client";
import { beijingDate } from "../api/training-planner";
import TrainingActionDialog from "./TrainingActionDialog.vue";
const props = defineProps<{ day: string }>();
const emit = defineEmits<{
  close: [];
  busy: [value: boolean];
  done: [day: string | null];
}>();
const rows = ref<Problem[]>([]),
  q = ref(""),
  page = ref(1),
  total = ref(0),
  selected = ref(0);
const due = ref(props.day || beijingDate()),
  notes = ref(""),
  busy = ref(false),
  error = ref("");
let alive = true;
onUnmounted(() => {
  alive = false;
  emit("busy", false);
});
function state(value: boolean) {
  busy.value = value;
  emit("busy", value);
}
async function search(reset = false) {
  if (busy.value) return;
  if (reset) page.value = 1;
  state(true);
  rows.value = [];
  selected.value = 0;
  error.value = "";
  try {
    const data = await request<Problem[]>(
      `/problems?${new URLSearchParams({ q: q.value, page: String(page.value), size: "20" })}`,
    );
    if (alive) {
      rows.value = data.data;
      total.value = data.meta!.total;
    }
  } catch (e) {
    if (alive) error.value = (e as Error).message;
  } finally {
    if (alive) state(false);
  }
}
async function add() {
  if (busy.value || !selected.value) return;
  state(true);
  error.value = "";
  try {
    await request("/training-tasks", "POST", {
      problem_id: selected.value,
      due_date: due.value || null,
      notes: notes.value,
    });
    if (alive) {
      state(false);
      emit("done", due.value || null);
    }
  } catch (e) {
    if (alive) error.value = (e as Error).message;
  } finally {
    if (alive) state(false);
  }
}
onMounted(() => search());
</script>
<template>
  <TrainingActionDialog
    title="添加训练题目"
    :busy="busy"
    @close="emit('close')"
  >
    <p class="muted">
      从自己的题库选择一道题，安排日期和提醒。通过状态由真实 OJ 记录同步。
    </p>
    <form class="add-search" @submit.prevent="search(true)">
      <label
        >查找题目<input
          v-model="q"
          aria-label="查找计划题目"
          maxlength="100"
          placeholder="题号或题名"
          :disabled="busy" /></label
      ><button class="secondary" :disabled="busy">搜索题目</button>
    </form>
    <p v-if="busy && !rows.length" role="status">正在读取题库…</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="!busy && !rows.length" class="muted">
      未找到题目，可以缩小关键词，或先在训练概览中添加到个人题库。
    </p>
    <ul class="add-choices" aria-label="可安排题目">
      <li v-for="p in rows" :key="p.id">
        <button
          type="button"
          :disabled="busy"
          :aria-pressed="selected === p.id"
          @click="selected = p.id"
        >
          <strong>{{ p.key }}</strong
          ><span>{{ p.title }}</span
          ><small>{{
            selected === p.id ? "已选择" : p.solved ? "已通过" : "选择"
          }}</small>
        </button>
      </li>
    </ul>
    <div v-if="total > 20" class="add-pages">
      <button
        class="secondary"
        :disabled="busy || page <= 1"
        @click="
          page--;
          search();
        "
      >
        上一页</button
      ><span>第 {{ page }} 页 · 共 {{ total }} 题</span
      ><button
        class="secondary"
        :disabled="busy || page * 20 >= total"
        @click="
          page++;
          search();
        "
      >
        下一页
      </button>
    </div>
    <form class="add-details" @submit.prevent="add">
      <label
        >目标日期（可选）<input
          v-model="due"
          type="date"
          aria-label="新计划目标日期"
          min="2000-01-01"
          max="2100-12-31"
          :disabled="busy"
      /></label>
      <div class="add-pages">
        <button
          type="button"
          class="secondary"
          :disabled="busy"
          @click="due = beijingDate()"
        >
          今天</button
        ><button
          type="button"
          class="secondary"
          :disabled="busy"
          @click="due = ''"
        >
          暂不排期
        </button>
      </div>
      <label
        >给自己的提醒<textarea
          v-model="notes"
          aria-label="新计划备注"
          rows="2"
          maxlength="2000"
          :disabled="busy"
        ></textarea></label
      ><button class="button" :disabled="busy || !selected">
        {{ busy ? "正在保存…" : "加入训练计划" }}
      </button>
    </form>
  </TrainingActionDialog>
</template>
<style scoped>
.add-search {
  display: flex;
  align-items: end;
  gap: 12px;
}
.add-search label {
  flex: 1;
  min-width: 0;
  margin: 0;
}
.add-choices {
  list-style: none;
  padding: 0;
  margin: 16px 0;
  max-height: 270px;
  overflow: auto;
  border-block: 1px solid var(--line);
}
.add-choices button {
  width: 100%;
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr) auto;
  gap: 12px;
  text-align: left;
  padding: 14px 8px;
  background: transparent;
  color: var(--ink);
  border: 0;
  border-radius: 0;
}
.add-choices button[aria-pressed="true"] {
  background: var(--accent-soft);
}
.add-choices button:hover {
  background: var(--surface-muted);
}
.add-choices span,
.add-choices strong {
  overflow-wrap: anywhere;
}
.add-choices small {
  color: var(--muted);
}
.add-pages {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
  margin: 12px 0;
}
.add-details {
  display: grid;
  gap: 14px;
  margin-top: 22px;
}
.add-details label {
  margin: 0;
}
@media (max-width: 600px) {
  .add-choices button {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .add-choices span {
    grid-row: 2;
  }
  .add-choices small {
    grid-column: 2;
    grid-row: 1;
  }
}
</style>
