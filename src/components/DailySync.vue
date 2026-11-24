<script setup lang="ts">
import { ref, reactive, onMounted, onUnmounted, watch } from "vue";
import {
  request,
  type PlatformAccount,
  type SyncSchedule,
} from "../api/client";
import { ojName } from "../ojPlatforms";
const props = defineProps<{ accounts: PlatformAccount[] }>();
const schedules = ref<SyncSchedule[]>([]),
  busy = ref(false),
  error = ref(""),
  message = ref("");
type Draft = {
  enabled: boolean;
  daily_time: string;
  version: number;
  dirty: boolean;
};
const drafts = reactive<Record<number, Draft>>({});
const labels: Record<string, string> = {
  never: "尚未启用",
  waiting: "等待计划时刻或重试",
  disabled: "计划已关闭",
  paused: "计划已暂停",
  queued: "已创建同步批次",
  reused: "已复用活动批次",
  failed: "当次入队失败",
  running: "同步中",
  succeeded: "同步完成",
  partial: "部分完成",
  cancelled: "已取消",
  skipped: "未同步",
};
const date = (t: number) =>
  new Date(t * 1000).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" });
let generation = 0,
  disposed = false,
  timer: ReturnType<typeof setTimeout> | undefined;
function unavailableReason(s: SyncSchedule) {
  if (!s.supported)
    return s.platform === "qoj"
      ? "QOJ 暂无可用的公开账号验证和同步，当前可手工记录。"
      : "该平台尚未接入每日自动同步。";
  const verified =
    s.account_verified ?? props.accounts.find((a) => a.id === s.account_id)?.verified;
  if (!verified) return "请先在账号验证中验证平台账号控制权。";
  if (!s.account_enabled) return "账号同步已停用，请先启用账号同步。";
  return "";
}
function apply(s: SyncSchedule, force = false) {
  const d = drafts[s.account_id];
  if (force || !d || !d.dirty || d.version !== s.binding_version)
    drafts[s.account_id] = {
      enabled: s.enabled,
      daily_time: s.daily_time,
      version: s.binding_version,
      dirty: false,
    };
}
async function load() {
  if (busy.value) return;
  const current = ++generation;
  try {
    const rows = (await request<SyncSchedule[]>("/sync-schedules")).data;
    if (disposed || current !== generation) return;
    rows.forEach((s) => apply(s));
    schedules.value = rows;
  } catch (e) {
    if (!disposed && current === generation) error.value = (e as Error).message;
  }
}
async function poll() {
  try {
    if (!document.hidden) await load();
  } finally {
    if (!disposed) timer = setTimeout(poll, 30000);
  }
}
onMounted(poll);
watch(
  () =>
    props.accounts.map((a) => `${a.id}:${a.binding_version}:${a.sync_ready}`).join(","),
  load,
);
onUnmounted(() => {
  disposed = true;
  generation++;
  if (timer) clearTimeout(timer);
});
async function save(s: SyncSchedule) {
  if (busy.value || unavailableReason(s)) return;
  busy.value = true;
  generation++;
  error.value = "";
  message.value = "";
  try {
    const d = drafts[s.account_id];
    const saved = (
      await request<SyncSchedule>(`/accounts/${s.account_id}/schedule`, "PUT", {
        enabled: d.enabled,
        daily_time: d.daily_time,
        binding_version: d.version,
      })
    ).data;
    if (disposed) return;
    apply(saved, true);
    schedules.value = schedules.value.map((row) =>
      row.account_id === saved.account_id ? saved : row,
    );
    message.value = saved.enabled
      ? "每日计划已保存，关闭页面后仍会调度。"
      : "每日计划已关闭，已排队任务不受影响。";
  } catch (e) {
    if (!disposed) error.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <section class="panel daily-panel">
    <h2>每日自动同步</h2>
    <p class="muted">
      Codeforces、AtCoder、洛谷和牛客均可按账号开启，默认关闭。每日按北京时间排队，首次从下一个计划时刻开始。需要立即同步时，可使用上方按钮。
    </p>
    <p class="muted">
      洛谷同步公开过题列表，牛客同步 ACM 练习提交。账号绑定或启用状态变化后，请重新确认计划。关闭计划会保留已排队任务。
    </p>
    <p v-if="!schedules.length" class="muted">
      尚无账号计划，请先绑定平台账号。
    </p>
    <article
      v-for="s in schedules"
      :key="s.account_id"
      class="schedule"
      :data-schedule-id="s.account_id"
    >
      <strong>{{ ojName(s.platform) }} · {{ s.handle }}</strong>
      <p class="muted">
        当前计划：{{ s.enabled ? "已开启" : "已关闭" }} ·
        {{ labels[s.last_result] || s.last_result }}
      </p>
      <p v-if="unavailableReason(s)" class="muted">
        {{ unavailableReason(s) }}
      </p>
      <form
        v-if="drafts[s.account_id]"
        @submit.prevent="save(s)"
        class="schedule-form"
      >
        <label class="checkbox"
          ><input
            v-model="drafts[s.account_id].enabled"
            type="checkbox"
            :aria-label="`启用每日同步（${ojName(s.platform)}：${s.handle}）`"
            :disabled="busy || !!unavailableReason(s)"
            @change="drafts[s.account_id].dirty = true"
          />每日同步</label
        >
        <label
          >北京时间<input
            v-model="drafts[s.account_id].daily_time"
            type="time"
            step="60"
            required
            :aria-label="`每日同步时间（${ojName(s.platform)}：${s.handle}）`"
            :disabled="busy || !!unavailableReason(s)"
            @input="drafts[s.account_id].dirty = true"
        /></label>
        <button
          class="secondary"
          :disabled="busy || !!unavailableReason(s)"
          :aria-label="`保存每日计划（${ojName(s.platform)}：${s.handle}）`"
        >
          保存每日计划
        </button>
      </form>
      <p v-if="drafts[s.account_id]?.dirty" class="muted">有尚未保存的修改。</p>
      <p v-if="s.next_run_at" class="muted">
        下次计划：{{ date(s.next_run_at) }}（北京时间）
      </p>
      <p v-if="s.retry_at" class="muted">
        入队重试：{{ date(s.retry_at) }}；当次最多尝试三次。
      </p>
      <p v-if="s.last_queued_at" class="muted">
        最近调度：{{ date(s.last_queued_at) }} ·
        {{
          s.last_batch_id
            ? `批次 #${s.last_batch_id}`
            : "批次历史已按保留规则清理"
        }}<span v-if="s.last_batch_status">
          · {{ labels[s.last_batch_status] || s.last_batch_status }}</span
        >
      </p>
      <p v-if="s.last_error" class="error">{{ s.last_error }}</p>
    </article>
    <p v-if="message" class="success" role="status">{{ message }}</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </section>
</template>
<style scoped>
.daily-panel {
  margin-top: 24px;
}
.schedule {
  padding: 20px 0;
  border-top: 1px solid var(--line);
  overflow-wrap: anywhere;
}
.schedule-form {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}
.schedule-form label {
  margin: 0;
}
.schedule-form input[type="time"] {
  width: auto;
  min-width: 120px;
}
</style>
