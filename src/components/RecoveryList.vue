<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { request, type RecoveryProblem } from "../api/client";
const rows = ref<RecoveryProblem[]>([]),
  total = ref(0),
  page = ref(1);
const platform = ref("all"),
  q = ref("");
const busy = ref(false),
  error = ref(""),
  message = ref("");
const platforms = [
  "codeforces",
  "atcoder",
  "luogu",
  "nowcoder",
  "qoj",
  "manual",
];
let generation = 0,
  disposed = false;
onUnmounted(() => {
  disposed = true;
  generation++;
});
async function load() {
  const id = ++generation;
  busy.value = true;
  error.value = "";
  rows.value = [];
  total.value = 0;
  const params = new URLSearchParams({ q: q.value, page: String(page.value) });
  if (platform.value !== "all") params.set("platform", platform.value);
  try {
    const result = await request<RecoveryProblem[]>(
      `/training/recovery?${params}`,
    );
    if (id === generation) {
      rows.value = result.data;
      total.value = result.meta!.total;
    }
  } catch (e) {
    if (id === generation) error.value = (e as Error).message;
  } finally {
    if (id === generation) busy.value = false;
  }
}
function filter() {
  page.value = 1;
  message.value = "";
  load();
}
function turn(delta: number) {
  page.value += delta;
  load();
}
async function add(row: RecoveryProblem) {
  if (busy.value || row.plan_id) return;
  busy.value = true;
  error.value = "";
  message.value = "";
  try {
    await request("/training-tasks", "POST", { problem_id: row.problem_id });
    if (disposed) return;
    message.value = "已加入训练计划，可到训练计划设置日期和备注。";
    await load();
  } catch (e) {
    if (!disposed) error.value = (e as Error).message;
  } finally {
    if (!disposed) busy.value = false;
  }
}
function stamp(at: number) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    dateStyle: "short",
    timeStyle: "short",
  }).format(at * 1000);
}
onMounted(load);
</script>
<template>
  <section class="panel recovery-list" :aria-busy="busy">
    <div class="recovery-heading">
      <div>
        <h2>待补题</h2>
        <p class="muted">
          仅列出本人已有失败提交、尚无 AC 的题目。记录 AC
          后刷新，题目会自动移出。
        </p>
      </div>
    </div>
    <details class="recovery-help">
      <summary title="包含手工记录和公开导入，不会推测尚未同步的成绩。">
        待补题如何统计？
      </summary>
      <p class="muted">
        仅依据系统已记录的数据，包含手工记录和公开导入；未同步的历史不在此列。已有
        AC 后的失败不作为待补题。
      </p>
    </details>
    <form class="recovery-controls" @submit.prevent="filter">
      <label
        >平台<select
          v-model="platform"
          aria-label="补题平台"
          :disabled="busy"
          @change="filter"
        >
          <option value="all">全部平台</option>
          <option v-for="p in platforms" :key="p" :value="p">{{ p }}</option>
        </select></label
      >
      <label
        >查找题目<input
          v-model="q"
          aria-label="搜索待补题"
          maxlength="100"
          placeholder="题名或原题号"
          :disabled="busy"
      /></label>
      <button class="secondary" :disabled="busy">筛选待补题</button>
      <button type="button" class="secondary" :disabled="busy" @click="load">
        刷新待补题
      </button>
    </form>
    <p v-if="error" role="alert" class="error">
      {{ error }}；请刷新后重试。若计划已存在，请到训练计划查看或恢复。
    </p>
    <p v-if="message" role="status" class="success">{{ message }}</p>
    <p v-if="busy" role="status">正在读取待补题…</p>
    <p v-else-if="!error && !rows.length" class="empty">
      当前范围暂无待补题。可调整筛选；只有失败且尚未 AC
      的已记录题目会出现在这里。
    </p>
    <ul v-if="rows.length" class="recovery-rows">
      <li v-for="row in rows" :key="row.problem_id">
        <div class="recovery-row-heading">
          <div>
            <h3 :title="row.notes">{{ row.title }}</h3>
            <small class="problem-key">{{ row.key }}</small>
          </div>
          <RouterLink v-if="row.plan_id" to="/workspace/training">{{
            row.plan_archived ? "计划已归档，前往恢复" : "已在训练计划"
          }}</RouterLink>
          <button v-else class="secondary" :disabled="busy" @click="add(row)">
            加入训练计划
          </button>
        </div>
        <p class="recovery-facts">
          <span>最近结果 {{ row.last_verdict }}</span
          ><span>已记录 {{ row.attempt_count }} 次提交</span
          ><time
            :datetime="new Date(row.last_submitted_at * 1000).toISOString()"
            >{{ stamp(row.last_submitted_at) }}（北京时间）</time
          >
        </p>
        <p class="muted">
          {{
            row.last_source === "codeforces"
              ? `Codeforces 公开导入 · ${row.last_external_verdict || row.last_verdict}`
              : row.last_source === "atcoder_problems"
                ? `AtCoder Problems 第三方导入 · ${row.last_external_verdict || row.last_verdict}`
                : row.last_source === "nowcoder_public"
                  ? `牛客公开练习页导入 · ${row.last_external_verdict || row.last_verdict}`
                  : row.last_source === "manual"
                    ? "手动记录"
                    : row.last_source
          }}
        </p>
        <details v-if="row.notes">
          <summary>查看题目笔记</summary>
          <p class="recovery-notes">{{ row.notes }}</p>
        </details>
      </li>
    </ul>
    <div class="pagination">
      <span>第 {{ page }} 页 · 共 {{ total }} 题</span
      ><button
        class="secondary"
        :disabled="busy || page <= 1"
        @click="turn(-1)"
      >
        上一页待补题</button
      ><button
        class="secondary"
        :disabled="busy || page * 20 >= total"
        @click="turn(1)"
      >
        下一页待补题
      </button>
    </div>
  </section>
</template>
<style scoped>
.recovery-help {
  margin-bottom: 20px;
  font-size: 13px;
}
.recovery-help summary {
  cursor: pointer;
  color: var(--muted);
}
.recovery-heading,
.recovery-row-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
}
.recovery-heading h2,
.recovery-row-heading h3 {
  margin: 0 0 0.5rem;
}
.recovery-heading p {
  max-width: 65ch;
}
.recovery-heading > a {
  flex-shrink: 0;
}
.recovery-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0.75rem;
  margin: 1.5rem 0;
}
.recovery-controls label {
  margin: 0;
}
.recovery-rows {
  list-style: none;
  padding: 0;
  margin: 1.5rem 0;
}
.recovery-rows li {
  border-top: 1px solid var(--line);
  padding: 1.5rem 0;
  overflow-wrap: anywhere;
}
.recovery-facts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.5rem;
  margin-bottom: 0.5rem;
}
.recovery-notes {
  white-space: pre-wrap;
  max-width: 70ch;
}
summary {
  cursor: pointer;
}
.pagination {
  flex-wrap: wrap;
}
.pagination > span,
.pagination button {
  white-space: nowrap;
}
@media (max-width: 600px) {
  .pagination > span {
    flex-basis: 100%;
    text-align: right;
  }
  .recovery-heading,
  .recovery-row-heading {
    flex-direction: column;
  }
  .recovery-controls label {
    flex: 1 1 140px;
    min-width: 0;
  }
  .recovery-facts {
    gap: 6px 12px;
  }
  .recovery-facts time {
    flex-basis: 100%;
    font-size: 13px;
  }
}
</style>
