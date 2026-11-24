<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { request } from "../api/client";
import { useRouter } from "vue-router";
import TrainingBatchDialog from "./TrainingBatchDialog.vue";
import type { PlanResult } from "../api/training-planner";
const router = useRouter();
const planner = ref<Preset | null>(null),
  planningBusy = ref(false);
type Preset = {
  id: string;
  title: string;
  platform: string;
  level: string;
  category: string;
  source_kind: string;
  prerequisites: string;
  references: { label: string; url: string; relation: string }[];
  coverage: string;
  description: string;
  source_name: string;
  source_url: string;
  checked_at: string;
  problem_count: number;
  my_topic_id: number | null;
  problems: { original_id: string; title: string; url: string }[];
};
const rows = ref<Preset[]>([]),
  platform = ref("all"),
  category = ref("all"),
  q = ref(""),
  page = ref(1),
  loading = ref(false);
const error = ref(""),
  message = ref("");
const busy = computed(() => loading.value || planningBusy.value);
const heading = ref<HTMLElement | null>(null);
async function changePage(delta: number) {
  if (busy.value) return;
  page.value = Math.max(1, Math.min(pages.value, page.value + delta));
  await nextTick();
  heading.value?.focus();
}
const categories = computed(() => [
  ...new Set(rows.value.map((p) => p.category)),
]);
const uniqueCount = computed(
  () =>
    new Set(
      rows.value.flatMap((p) =>
        p.problems.map((problem) => `${p.platform}:${problem.original_id}`),
      ),
    ).size,
);
const filtered = computed(() =>
  rows.value.filter(
    (p) =>
      (platform.value === "all" || p.platform === platform.value) &&
      (category.value === "all" || p.category === category.value) &&
      [
        p.title,
        p.description,
        p.category,
        p.level,
        p.source_kind,
        p.source_name,
        ...p.problems.flatMap((problem) => [
          problem.title,
          problem.original_id,
        ]),
      ]
        .join(" ")
        .toLocaleLowerCase()
        .includes(q.value.trim().toLocaleLowerCase()),
  ),
);
const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / 8)));
const visible = computed(() =>
  filtered.value.slice((page.value - 1) * 8, page.value * 8),
);
watch([platform, category, q], () => {
  page.value = 1;
});
let disposed = false;
onUnmounted(() => {
  disposed = true;
});
async function load() {
  loading.value = true;
  error.value = "";
  try {
    const result = await request<Preset[]>("/training-presets");
    if (!disposed) {
      rows.value = result.data;
      page.value = Math.min(page.value, pages.value);
    }
  } catch (e) {
    if (!disposed) error.value = (e as Error).message;
  } finally {
    if (!disposed) loading.value = false;
  }
}
function planned(result: PlanResult) {
  if (planner.value) planner.value.my_topic_id = result.topic_id;
  planner.value = null;
  router.push({
    path: "/workspace/training",
    query: {
      panel: result.arranged ? "plans" : "topics",
      topic: result.topic_id,
      ...(result.focus_day ? { day: result.focus_day } : {}),
    },
  });
}
onMounted(load);
</script>

<template>
  <section class="panel preset-library" :aria-busy="busy">
    <h2 ref="heading" tabindex="-1">从一份经典题单开始</h2>
    <p class="muted">
      选好方向，一键保存为个人专题，再按自己的节奏练习。所有成员都可使用，无需先创建题目。
    </p>
    <p v-if="rows.length" class="muted">
      {{ rows.length }}份题单 ·
      {{
        uniqueCount
      }}道不同题目。零基础可先选语法基础，已有基础可按算法方向查找。
    </p>
    <div class="preset-options">
      <label
        >题目平台<select
          v-model="platform"
          aria-label="题目平台"
          :disabled="busy"
        >
          <option value="all">全部平台</option>
          <option value="luogu">洛谷</option>
          <option value="nowcoder">牛客</option>
          <option value="codeforces">Codeforces</option>
          <option value="atcoder">AtCoder</option>
        </select></label
      >
      <label
        >算法方向<select
          v-model="category"
          aria-label="算法方向"
          :disabled="busy"
        >
          <option value="all">全部方向</option>
          <option v-for="name in categories" :key="name" :value="name">
            {{ name }}
          </option>
        </select></label
      >
      <label class="preset-search"
        >查找题单<input
          v-model="q"
          aria-label="查找经典题单"
          maxlength="100"
          placeholder="标题、题号、知识点或来源"
          :disabled="busy"
      /></label>
    </div>
    <div class="preset-options preset-import-options">
      <button class="secondary" :disabled="busy" @click="load">刷新题单</button>
    </div>
    <p class="muted">
      导入时可选训练节奏、预览日期，也可仅收藏。已有题目、笔记、日期和归档计划保持原样。
    </p>
    <details class="preset-source-help">
      <summary>题单来源与过题状态说明</summary>
      <p class="muted">
        导入只整理题号和原题链接，不生成提交或
        AC。题单与计划的通过状态仅取当前已验证账号的真实同步证据，手工 AC
        不计入。洛谷快照可核对过题状态，但没有提交时间；牛客目前只同步竞赛站练习提交，社区面试题预设不能按相似题名自动匹配。本页为固定版本，不自动同步原站题单变更。
      </p>
    </details>
    <p v-if="loading" role="status">正在读取经典题单…</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="message" class="success" role="status">{{ message }}</p>
    <p v-if="rows.length" class="muted" aria-live="polite">
      匹配{{ filtered.length }}份题单 · 第{{ page }}/{{ pages }}页
    </p>
    <article v-for="preset in visible" :key="preset.id" class="preset-row">
      <div class="preset-copy">
        <h3>{{ preset.title }}</h3>
        <p class="preset-meta">
          {{ preset.category }} ·
          {{ preset.level === preset.category ? "" : preset.level + " · " }}
          {{ preset.source_kind }} · {{ preset.problem_count }}题 ·
          {{ preset.coverage }}
        </p>
        <p>{{ preset.description }}</p>
        <p class="muted">先修基础：{{ preset.prerequisites }}</p>
        <p class="muted">
          <a :href="preset.source_url" target="_blank" rel="noopener noreferrer"
            >{{ preset.source_name }}（原站）</a
          >
          · 核对于 {{ preset.checked_at }}
        </p>
        <details>
          <summary>查看题目与来源说明</summary>
          <p
            v-for="reference in preset.references"
            :key="reference.url"
            class="muted"
          >
            整理参考：<a
              :href="reference.url"
              target="_blank"
              rel="noopener noreferrer"
              >{{ reference.label }}</a
            >。{{ reference.relation }}。
          </p>
          <ol>
            <li v-for="problem in preset.problems" :key="problem.original_id">
              <a
                :href="problem.url"
                target="_blank"
                rel="noopener noreferrer"
                >{{ problem.title }}</a
              >
            </li>
          </ol>
        </details>
      </div>
      <div class="preset-actions">
        <RouterLink
          v-if="preset.my_topic_id"
          class="secondary"
          :to="{
            path: '/workspace/training',
            query: { panel: 'topics', topic: preset.my_topic_id },
          }"
          >查看已导入专题</RouterLink
        >
        <button
          class="button"
          :disabled="busy"
          :aria-label="`${preset.my_topic_id ? '安排训练' : '导入题单'}：${preset.title}`"
          @click="planner = preset"
        >
          {{ preset.my_topic_id ? "安排训练" : "导入并安排" }}
        </button>
      </div>
      <TrainingBatchDialog
        v-if="planner?.id === preset.id"
        :key="preset.id"
        :source="
          preset.my_topic_id
            ? { kind: 'topic', topic_id: preset.my_topic_id }
            : { kind: 'preset', preset_id: preset.id }
        "
        @busy="planningBusy = $event"
        @close="planner = null"
        @done="planned"
      />
    </article>
    <p v-if="!loading && !error && !filtered.length" class="muted">
      没有匹配的题单，可以更换平台、算法方向或搜索词。
    </p>
    <nav
      v-if="filtered.length > 8"
      class="pagination"
      aria-label="经典题单分页"
    >
      <button
        class="secondary"
        :disabled="busy || page <= 1"
        aria-label="上一页题单"
        @click="changePage(-1)"
      >
        上一页
      </button>
      <span>第{{ page }}/{{ pages }}页</span>
      <button
        class="secondary"
        :disabled="busy || page >= pages"
        aria-label="下一页题单"
        @click="changePage(1)"
      >
        下一页
      </button>
    </nav>
  </section>
</template>

<style scoped>
.preset-options {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 16px;
  margin: 24px 0 16px;
}
.preset-options label {
  margin-bottom: 0;
}
.preset-search {
  flex: 1;
  min-width: min(230px, 100%);
}
.preset-import-options {
  margin-top: 12px;
}
.preset-library .pagination {
  gap: 8px;
  justify-content: space-between;
}
.preset-library .pagination .secondary {
  padding: 8px 12px;
  white-space: nowrap;
}
.preset-library .pagination span {
  white-space: nowrap;
}
.preset-check {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  padding: 10px 0;
}
.preset-check input {
  width: auto;
}
.preset-row {
  display: flex;
  flex-wrap: wrap;
  align-items: start;
  justify-content: space-between;
  gap: 24px;
  padding: 28px 0;
  border-top: 1px solid var(--line);
}
.preset-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.preset-planner {
  flex-basis: 100%;
  min-width: 0;
}
.preset-copy {
  min-width: 0;
  max-width: 65ch;
}
.preset-copy h3 {
  margin: 4px 0 10px;
}
.preset-meta {
  color: var(--muted);
  font-size: 13px;
  margin: 0 0 10px;
}
.preset-row > .button,
.preset-row > .secondary {
  flex-shrink: 0;
}
.preset-copy summary {
  cursor: pointer;
  color: var(--navy);
  padding: 8px 0;
}
.preset-copy ol {
  padding-left: 24px;
  line-height: 1.9;
}
@media (max-width: 600px) {
  .preset-row {
    flex-direction: column;
    gap: 16px;
  }
}
</style>
