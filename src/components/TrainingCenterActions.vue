<script setup lang="ts">
import SyncHint from "./SyncHint.vue";
import { onUnmounted, onDeactivated, ref } from "vue";
import { request, type SyncBatch } from "../api/client";
import TrainingClearDialog from "./TrainingClearDialog.vue";
const emit = defineEmits<{ refresh: []; cleared: [] }>();
const syncing = ref(false),
  clearOpen = ref(false),
  message = ref(""),
  error = ref("");
let alive = true,
  timer: ReturnType<typeof setTimeout> | undefined,
  started = 0,
  observed = "",
  generation = 0;
function stop() {
  generation++;
  clearTimeout(timer);
  syncing.value = false;
}
onUnmounted(() => {
  alive = false;
  stop();
});
onDeactivated(stop);
async function poll(batch: SyncBatch, id: number) {
  if (!alive || id !== generation) return;
  const snapshot = JSON.stringify(
    batch.tasks.map((t) => [t.imported, t.updated, t.status]),
  );
  if (snapshot !== observed) {
    observed = snapshot;
    emit("refresh");
  }
  const active = batch.tasks.some((t) =>
    ["queued", "running"].includes(t.status),
  );
  if (!active || Date.now() - started > 240000) {
    syncing.value = false;
    message.value = active
      ? "任务仍在服务端继续，可到账号同步页查看；已读取当前结果。"
      : batch.status === "succeeded"
        ? "同步完成，训练进度与日历已刷新。"
        : "本次同步未全部完成，已保留并刷新已有结果。";
    if (!active && batch.status !== "succeeded")
      error.value = batch.tasks
        .map((t) => t.error)
        .filter(Boolean)
        .join("；");
    emit("refresh");
    return;
  }
  timer = setTimeout(async () => {
    try {
      await poll(
        (await request<SyncBatch>(`/sync-batches/${batch.id}`)).data,
        id,
      );
    } catch (e) {
      if (alive && id === generation) {
        stop();
        error.value =
          "读取进度失败：" +
          (e as Error).message +
          "。任务仍可能继续，请到账号同步页查看。";
        emit("refresh");
      }
    }
  }, 2000);
}
async function sync() {
  if (syncing.value) return;
  syncing.value = true;
  message.value = "正在同步本人已验证绑定账号，按增量机制读取…";
  error.value = "";
  started = Date.now();
  observed = "";
  const id = ++generation;
  try {
    await poll(
      (
        await request<SyncBatch>("/sync-batches", "POST", {
          scope: "all_bound",
          full: false,
        })
      ).data,
      id,
    );
  } catch (e) {
    if (alive && id === generation) {
      stop();
      error.value = (e as Error).message;
      message.value = "";
    }
  }
}
function cleared() {
  clearOpen.value = false;
  message.value = "所选范围已清空，题库、提交和比赛复盘已保留。";
  error.value = "";
  emit("cleared");
}
</script>
<template>
  <section class="training-center-actions" aria-label="训练中心操作">
    <div class="center-action-buttons">
      <button class="secondary" :disabled="syncing || clearOpen" @click="sync">
        {{ syncing ? "正在同步过题状态…" : "同步过题状态" }}
      </button>
      <details>
        <summary>数据管理</summary>
        <button
          class="text-button"
          :disabled="syncing || clearOpen"
          @click="clearOpen = true"
        >
          清空训练安排和个人题单
        </button>
      </details>
    </div>
    <SyncHint />
    <p v-if="message" role="status">{{ message }}</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <RouterLink v-if="message || error" to="/workspace/profile?panel=sync"
      >查看账号同步详情</RouterLink
    >
    <TrainingClearDialog
      v-if="clearOpen"
      @close="clearOpen = false"
      @done="cleared"
    />
  </section>
</template>
<style scoped>
.training-center-actions {
  margin: 0 0 24px;
  color: var(--muted);
  font-size: 13px;
}
.center-action-buttons {
  display: flex;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;
}
details[open] {
  display: flex;
  align-items: center;
  gap: 12px;
}
details button {
  margin: 10px 0 0;
}
p {
  margin: 10px 0;
}
</style>
