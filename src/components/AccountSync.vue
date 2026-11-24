<script setup lang="ts">
import SyncHint from "./SyncHint.vue";
import { computed, ref, onMounted, onUnmounted } from "vue";
import { ojName } from "../ojPlatforms";
import { request, type PlatformAccount, type SyncBatch } from "../api/client";
const props = defineProps<{ accounts: PlatformAccount[] }>();
const emit = defineEmits<{ changed: [] }>();
const batches = ref<SyncBatch[]>([]),
  busy = ref(false),
  error = ref(""),
  message = ref("");
const names: Record<string, string> = {
  codeforces: "Codeforces",
  nowcoder: "牛客",
  luogu: "洛谷",
  atcoder: "AtCoder",
  qoj: "QOJ",
  manual: "手工",
};
const labels: Record<string, string> = {
  queued: "等待自动同步",
  running: "同步中",
  partial: "部分完成",
  succeeded: "同步完成",
  failed: "同步失败",
  cancelled: "已取消",
  skipped: "未同步",
};
const active = (b: SyncBatch) =>
  b.tasks.some((t) => ["queued", "running"].includes(t.status));
const readyCount = computed(
  () => props.accounts.filter((a) => a.sync_ready).length,
);
const orderedAccounts = computed(() =>
  [...props.accounts].sort((a, b) => a.id - b.id),
);
const date = (t: number) =>
  new Date(t * 1000).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" });
let timer: ReturnType<typeof setTimeout> | undefined,
  disposed = false;
async function refresh() {
  batches.value = (await request<SyncBatch[]>("/sync-batches?size=5")).data;
  emit("changed");
}
async function poll() {
  try {
    if (!document.hidden) await refresh();
  } catch {
    if (!disposed)
      error.value = "进度暂时无法读取，服务端任务仍会保留，请刷新重试。";
  } finally {
    if (!disposed) timer = setTimeout(poll, 3000);
  }
}
onMounted(poll);
onUnmounted(() => {
  disposed = true;
  if (timer) clearTimeout(timer);
});
async function action(fn: () => Promise<unknown>) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  message.value = "";
  try {
    await fn();
    message.value = "操作已保存，可离开此页。任务进度由服务端保存。";
    await refresh();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}
function single(a: PlatformAccount, full = false) {
  return action(() => request(`/accounts/${a.id}/sync`, "POST", { full }));
}
function all() {
  return action(() =>
    request("/sync-batches", "POST", { scope: "all_bound", full: false }),
  );
}
function enable(a: PlatformAccount, event: Event) {
  const input = event.target as HTMLInputElement;
  const enabled = input.checked;
  input.checked = a.enabled;
  return action(() =>
    request("/accounts", "PUT", {
      platform: a.platform,
      handle: a.handle,
      enabled,
    }),
  );
}
</script>
<template>
  <section class="panel sync-panel">
    <div class="panel-heading sync-title">
      <div>
        <h2>记录同步</h2>
        <p class="muted">
          {{ readyCount }} 个账号可同步 ·
          {{ accounts.filter((a) => !a.verified).length }} 个待验证
        </p>
      </div>
      <button class="button" :disabled="busy || !readyCount" @click="all">
        一键同步已绑定账号
      </button>
    </div>
    <div class="sync-intro">
      <SyncHint />
      <p>以已验证的示例账号演示同步结果。本页不会联系判题平台。</p>
      <RouterLink
        to="/help/accounts#sync"
        target="_blank"
        rel="noopener noreferrer"
        title="在新标签页打开"
        >同步范围与常见问题</RouterLink
      >
    </div>
    <div v-if="!accounts.length" class="sync-empty">
      <h3>先绑定一个平台账号</h3>
      <p>保存本人的用户名或 UID，完成控制权验证后，就可以同步记录。</p>
      <RouterLink class="button" to="/workspace/profile?panel=accounts"
        >前往平台绑定</RouterLink
      >
    </div>
    <template v-else>
      <div class="sync-table-head" aria-hidden="true">
        <span>平台 / 账号</span><span>当前状态</span><span>同步开关</span
        ><span>操作</span>
      </div>
      <div class="sync-account-list">
        <article v-for="a in orderedAccounts" :key="a.id" class="sync-account">
          <div class="sync-identity">
            <strong>{{ ojName(a.platform) }}</strong
            ><span>{{ a.handle }}</span>
          </div>
          <div class="sync-account-state">
            <span :class="a.sync_ready ? 'state-ready' : 'state-pending'">{{
              !a.sync_supported
                ? "暂不可同步"
                : !a.verified
                  ? a.binding_state === "replaced"
                    ? "绑定已被替换"
                    : "等待验证"
                  : a.enabled
                    ? "可以同步"
                    : "同步已停用"
            }}</span
            ><small>{{
              a.last_sync_at
                ? "最近成功：" + date(a.last_sync_at)
                : "尚无成功同步"
            }}</small>
          </div>
          <label class="checkbox sync-enable"
            ><input
              type="checkbox"
              :checked="a.enabled && a.verified && a.sync_supported"
              :disabled="busy || !a.verified || !a.sync_supported"
              :aria-label="`启用${ojName(a.platform)}同步`"
              @change="enable(a, $event)"
            />{{ a.enabled && a.verified ? "已启用" : "未启用" }}</label
          >
          <div class="account-actions">
            <button
              v-if="a.verified && a.sync_supported"
              class="secondary"
              :aria-label="`同步此账号（${ojName(a.platform)}：${a.handle}）`"
              :disabled="busy || !a.sync_ready"
              @click="single(a)"
            >
              同步此账号</button
            ><RouterLink
              v-if="!a.verified && a.sync_supported"
              class="secondary"
              :to="{
                path: '/workspace/profile',
                query: { panel: 'verification', account: a.id },
              }"
              >去验证</RouterLink
            >
            <RouterLink
              v-if="!a.sync_supported"
              class="secondary"
              :to="{ path: '/help/accounts', query: { platform: a.platform } }"
              target="_blank"
              rel="noopener noreferrer"
              title="在新标签页打开"
              >查看限制</RouterLink
            >
          </div>
          <p v-if="a.error" class="error account-error" role="status">
            {{ a.error }}
          </p>
          <details class="source-details">
            <summary>数据来源与同步范围</summary>
            <div class="source-content">
              <p v-if="!a.sync_supported" class="muted">
                {{ a.sync_reason }}。可在个人题库手动记录。
              </p>
              <p v-else-if="a.platform === 'luogu'" class="muted">
                洛谷主站公开练习快照（非正式开放
                API）。只有已通过题目，没有提交时间；不计入每日新增 AC
                或排行榜；可核对题库、题单与计划通过状态。隐私设置或读取失败会保留旧快照。
              </p>
              <p v-else-if="a.platform === 'nowcoder'" class="muted">
                牛客竞赛站“TA的练习”公开提交（非正式开放 API），包含运行
                ID、判定与北京时间，不含社区面试题或独立比赛提交。{{
                  a.history_complete
                    ? "已完成一次历史扫描。"
                    : `下一页：第 ${a.next_from} 页，任务会自动续传。`
                }}
              </p>
              <p v-else-if="a.platform === 'atcoder'" class="muted">
                来源为 AtCoder Problems 第三方公开 API，非 AtCoder
                官方，可能延迟或缺失。题名暂用题目 ID。{{
                  a.history_complete
                    ? "已完成一次历史扫描。"
                    : `时间游标：${a.atcoder_from_second}，续传时重读边界秒并去重。`
                }}
              </p>
              <p v-else class="muted">
                Codeforces 官方公开提交 API。{{
                  a.history_complete
                    ? "已完成一次历史扫描，较早重判可重新扫描。"
                    : `历史尚未完整，下一页从第 ${a.next_from} 条开始。`
                }}
              </p>
              <div class="source-actions">
                <RouterLink
                  :to="{
                    path: '/workspace/overview',
                    query: { view: 'problems', platform: a.platform },
                  }"
                  >查看该平台题库</RouterLink
                ><RouterLink
                  :to="{
                    path: '/help/accounts',
                    query: { platform: a.platform },
                  }"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="在新标签页打开"
                  >平台教程</RouterLink
                ><button
                  v-if="a.sync_supported && a.platform !== 'luogu'"
                  class="text-button"
                  :disabled="busy || !a.sync_ready || !a.history_complete"
                  @click="single(a, true)"
                >
                  重新扫描历史
                </button>
              </div>
            </div>
          </details>
        </article>
      </div>
    </template>
    <p v-if="message" class="success" role="status">{{ message }}</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <div class="sync-history-heading">
      <h3>同步任务</h3>
      <span class="muted">最近 5 个批次 · 北京时间</span>
    </div>
    <p v-if="!batches.length" class="sync-history-empty">
      还没有同步任务。点击上方账号的“同步此账号”，进度会显示在这里。
    </p>
    <details
      v-for="(b, index) in batches"
      :key="b.id"
      class="batch"
      :data-batch-id="b.id"
      :open="index === 0 || active(b)"
    >
      <summary class="batch-summary">
        <span class="batch-title"
          ><strong>批次 #{{ b.id }}</strong
          ><span :class="['batch-state', 'batch-state-' + b.status]">{{
            labels[b.status] || b.status
          }}</span
          ><span class="muted">{{
            b.trigger === "scheduled" ? "每日计划" : "手动同步"
          }}</span></span
        ><span class="batch-overview"
          ><span>{{ date(b.created_at) }}</span
          ><span>新发现过题 {{ b.new_ac }} 题</span></span
        >
      </summary>
      <div class="batch-body">
        <p class="batch-counts">
          成功 {{ b.counts.succeeded }} / 失败 {{ b.counts.failed }} / 未完成
          {{ b.counts.queued + b.counts.running + b.counts.partial }} / 未同步
          {{ b.counts.skipped }} / 取消 {{ b.counts.cancelled }}
        </p>
        <p v-if="b.cancel_requested && active(b)" class="muted">
          取消中，当前页完成后停止；已导入数据保留。
        </p>
        <ul class="sync-tasks">
          <li v-for="t in b.tasks" :key="t.id">
            <div class="task-title">
              <strong
                >{{ names[t.platform] || t.platform }} · {{ t.handle }}</strong
              ><span>{{ labels[t.status] || t.status }}</span>
            </div>
            <p class="task-counts">
              已处理 {{ t.pages }}
              {{ t.platform === "luogu" ? "次快照" : "页" }} · 读取
              {{ t.fetched }}
              {{ t.platform === "luogu" ? "道已过题" : "条提交" }} · 新增
              {{ t.imported }}
              {{ t.platform === "luogu" ? "道快照过题" : "条提交" }} /
              {{ t.new_ac }} 道{{
                t.platform === "luogu" ? "新发现过题" : " AC 题"
              }}
            </p>
            <p
              v-if="t.error"
              :class="t.status === 'failed' ? 'error' : 'muted'"
            >
              {{ t.error }}
            </p>
            <p v-if="t.status === 'queued' && t.pages" class="muted">
              自动续传，遵守平台冷却时间。
            </p>
          </li>
        </ul>
        <div class="batch-actions">
          <button
            v-if="active(b)"
            class="secondary"
            :disabled="busy || b.cancel_requested"
            @click="
              action(() => request(`/sync-batches/${b.id}/cancel`, 'POST'))
            "
          >
            取消未完成项</button
          ><button
            v-else-if="
              b.tasks.some((t) =>
                ['failed', 'partial', 'cancelled'].includes(t.status),
              )
            "
            class="secondary"
            :disabled="busy"
            @click="
              action(() =>
                request(`/sync-batches/${b.id}/retry-failed`, 'POST'),
              )
            "
          >
            继续 / 重试失败项
          </button>
        </div>
      </div>
    </details>
  </section>
</template>
<style scoped>
.sync-panel {
  margin-top: 0;
}
h2,
h3 {
  margin: 0;
}
.sync-title {
  align-items: flex-start;
  gap: 20px;
}
.sync-title p {
  margin: 8px 0 0;
  font-size: 13px;
}
.sync-intro {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin: 20px 0 24px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--muted);
}
.sync-intro p {
  margin: 0;
}
.sync-intro a {
  flex-shrink: 0;
}
.sync-table-head,
.sync-account {
  display: grid;
  grid-template-columns: minmax(140px, 1.1fr) minmax(170px, 1.2fr) 100px minmax(
      170px,
      1fr
    );
  gap: 12px 20px;
  align-items: center;
}
.sync-table-head {
  padding: 12px 16px;
  background: var(--surface-muted);
  color: var(--muted);
  font-size: 12px;
}
.sync-account {
  padding: 20px 16px;
  border-bottom: 1px solid var(--line);
  min-width: 0;
  font-size: 14px;
}
.sync-identity {
  display: grid;
  gap: 6px;
  min-width: 0;
}
.sync-identity span {
  color: var(--muted);
  overflow-wrap: anywhere;
}
.sync-account-state {
  display: grid;
  gap: 8px;
  min-width: 0;
}
.sync-account-state small {
  font-size: 12px;
  color: var(--muted);
  line-height: 1.6;
}
.state-ready {
  color: #24604c;
}
.state-pending {
  color: #805020;
}
.sync-enable {
  margin: 0;
  font-size: 13px;
  gap: 8px;
}
.account-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px 16px;
  justify-content: flex-start;
}
.account-actions button {
  padding: 9px 14px;
}
.account-error,
.source-details {
  grid-column: 1/-1;
  margin: 0;
}
.source-details summary {
  cursor: pointer;
  font-size: 12px;
  color: var(--muted);
  min-height: 24px;
}
.source-content {
  padding: 8px 0 0;
  max-width: 84ch;
}
.source-content p {
  font-size: 13px;
  line-height: 1.8;
  margin: 8px 0;
}
.source-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 24px;
  font-size: 13px;
}
.source-actions button {
  padding: 8px 0;
}
.sync-history-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin: 32px 0 16px;
}
.sync-history-heading h3 {
  font-size: 17px;
}
.sync-history-heading > span {
  font-size: 12px;
}
.batch {
  border-top: 1px solid var(--line);
}
.batch-summary {
  cursor: pointer;
  padding: 20px 0;
}
.batch-summary::marker {
  color: var(--muted);
}
.batch-title {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 14px;
  margin-left: 4px;
}
.batch-title > .muted {
  font-size: 12px;
}
.batch-state {
  font-size: 12px;
  color: var(--muted);
}
.batch-state-succeeded {
  color: #24604c;
}
.batch-state-failed {
  color: #a23838;
}
.batch-state-running,
.batch-state-queued {
  color: var(--ink);
}
.batch-overview {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 20px;
  padding: 10px 0 0 20px;
  color: var(--muted);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.batch-body {
  padding: 0 0 20px 20px;
}
.batch-counts,
.task-counts {
  font-size: 12px;
  color: var(--muted);
  line-height: 1.8;
  margin: 0;
}
.sync-tasks {
  list-style: none;
  padding: 0;
  margin: 8px 0 0;
}
.sync-tasks li {
  padding: 16px 0;
  border-bottom: 1px solid var(--surface-muted);
  overflow-wrap: anywhere;
}
.task-title {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 13px;
}
.task-title span {
  color: var(--muted);
}
.task-counts {
  margin: 8px 0 0;
}
.sync-tasks p:last-child {
  margin-bottom: 0;
  font-size: 13px;
  line-height: 1.7;
}
.batch-actions:empty {
  display: none;
}
.batch-actions {
  margin-top: 16px;
}
.sync-empty {
  padding: 24px 0;
  border-top: 1px solid var(--line);
}
.sync-empty h3 {
  font-size: 16px;
}
.sync-empty p,
.sync-history-empty {
  font-size: 14px;
  line-height: 1.8;
  color: var(--muted);
}
@media (max-width: 1100px) {
  .sync-table-head,
  .sync-account {
    grid-template-columns: minmax(100px, 1fr) minmax(130px, 1.1fr) 82px minmax(
        140px,
        1fr
      );
    gap: 12px;
  }
  .sync-intro {
    align-items: flex-start;
    flex-direction: column;
    gap: 8px;
  }
}
@media (max-width: 1000px) {
  .sync-title {
    flex-wrap: wrap;
  }
  .sync-table-head {
    display: none;
  }
  .sync-account {
    padding: 20px 0;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 16px;
  }
  .sync-account-state {
    text-align: right;
  }
  .account-actions {
    justify-content: flex-end;
    gap: 10px;
  }
  .sync-history-heading {
    align-items: flex-start;
    flex-direction: column;
    gap: 8px;
  }
  .batch-title {
    gap: 8px;
  }
  .batch-body {
    padding-left: 0;
  }
}
</style>
