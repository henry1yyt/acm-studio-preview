<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from "vue";
import { request } from "../api/client";
import TrainingActionDialog from "./TrainingActionDialog.vue";
type Preview = {
  tasks: number;
  topics: number;
  rounds: number;
  topic_problems: number;
  preview_token: string;
};
const emit = defineEmits<{ close: []; done: [] }>();
const includeArchived = ref(false),
  busy = ref(false),
  stage = ref(1),
  confirmation = ref("");
const preview = ref<Preview | null>(null),
  error = ref("");
let alive = true;
onUnmounted(() => {
  alive = false;
});
async function load() {
  busy.value = true;
  preview.value = null;
  stage.value = 1;
  confirmation.value = "";
  error.value = "";
  try {
    const result = await request<Preview>(
      `/training/clear-preview?include_archived=${includeArchived.value}`,
    );
    if (alive) preview.value = result.data;
  } catch (e) {
    if (alive) error.value = (e as Error).message;
  } finally {
    if (alive) busy.value = false;
  }
}
async function clear() {
  if (
    busy.value ||
    !preview.value ||
    stage.value !== 2 ||
    confirmation.value !== "清空"
  )
    return;
  busy.value = true;
  error.value = "";
  try {
    await request("/training/clear", "POST", {
      include_archived: includeArchived.value,
      preview_token: preview.value.preview_token,
      consent: true,
    });
    if (alive) {
      busy.value = false;
      emit("done");
    }
  } catch (e) {
    if (!alive) return;
    const message = (e as Error).message;
    await load();
    if (alive)
      error.value = message + "；请重新核对当前数量，不会自动重试删除。";
  } finally {
    if (alive) busy.value = false;
  }
}
watch(includeArchived, load);
onMounted(load);
</script>
<template>
  <TrainingActionDialog
    :title="stage === 1 ? '清空训练安排和个人题单' : '再次确认清空'"
    :busy="busy"
    @close="emit('close')"
  >
    <p>只处理当前登录账号的数据，不受当前日期、题单或搜索筛选限制。</p>
    <label v-if="stage === 1" class="clear-option"
      ><input
        v-model="includeArchived"
        type="checkbox"
        :disabled="busy"
      />同时删除已归档的训练安排和个人题单</label
    >
    <p v-else class="muted">
      {{
        includeArchived
          ? "范围包含已归档内容。"
          : "已归档的训练安排和题单将保留。"
      }}
    </p>
    <p v-if="busy" role="status">
      {{ preview ? "正在清空，请稍候…" : "正在核对清空范围…" }}
    </p>
    <p v-if="error" role="alert" class="error">{{ error }}</p>
    <template v-if="preview">
      <dl class="clear-counts">
        <div>
          <dt>训练安排</dt>
          <dd>{{ preview.tasks }} 项</dd>
        </div>
        <div>
          <dt>个人题单</dt>
          <dd>{{ preview.topics }} 份</dd>
        </div>
        <div>
          <dt>题单关联专题轮次</dt>
          <dd>{{ preview.rounds }} 轮</dd>
        </div>
      </dl>
      <p>
        题单内的逐题备注、关联专题训练轮次和导入标记也会删除。个人题库、题目笔记、真实提交/过题记录、平台绑定、比赛复盘和团队共享题单均保留。
      </p>
      <p class="clear-warning">
        删除后无法从此页面恢复。当前未保存的训练草稿也会关闭。
      </p>
      <button
        v-if="stage === 1"
        type="button"
        class="button"
        :disabled="busy || (!preview.tasks && !preview.topics)"
        @click="stage = 2"
      >
        继续核对，进入二次确认
      </button>
      <form v-else @submit.prevent="clear">
        <label
          >输入“清空”确认操作<input
            v-model="confirmation"
            aria-label="输入清空确认"
            autocomplete="off"
            :disabled="busy"
        /></label>
        <div class="clear-buttons">
          <button
            type="button"
            class="secondary"
            :disabled="busy"
            @click="
              stage = 1;
              confirmation = '';
            "
          >
            返回核对</button
          ><button
            class="button clear-final"
            :disabled="busy || confirmation !== '清空'"
          >
            确认清空所列内容
          </button>
        </div>
      </form>
    </template>
    <button v-if="!preview && !busy" class="secondary" @click="load">
      重新核对
    </button>
  </TrainingActionDialog>
</template>
<style scoped>
.clear-option {
  display: flex;
  flex-direction: row;
  align-items: start;
  gap: 10px;
  margin: 22px 0;
}
.clear-option input {
  width: auto;
  flex: none;
  margin: 4px 0 0;
}
.clear-counts {
  margin: 24px 0;
  border-block: 1px solid var(--line);
}
.clear-counts div {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  padding: 12px 0;
}
.clear-counts dd {
  margin: 0;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}
.clear-warning {
  color: var(--ink);
  font-weight: 650;
}
.clear-buttons {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 20px;
}
.clear-final {
  background: #913b3b;
  color: #fff;
}
.clear-final:hover:not(:disabled) {
  background: #752c2c;
}
</style>
