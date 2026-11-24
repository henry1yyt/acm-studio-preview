<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from "vue";
import { request, type Stats } from "../api/client";
import TrendChart from "./TrendChart.vue";

const platform = ref("all"),
  days = ref(30),
  showBreakdown = ref(false),
  showDiagnostics = ref(false),
  dimension = ref<"platforms" | "tags" | "difficulty">("platforms");
const data = ref<Stats | null>(null),
  busy = ref(false),
  error = ref("");
const names: Record<string, string> = {
  all: "全部平台",
  codeforces: "Codeforces",
  atcoder: "AtCoder",
  luogu: "洛谷",
  nowcoder: "牛客",
  qoj: "QOJ",
  manual: "手工",
};
let generation = 0;
onUnmounted(() => {
  generation++;
});
async function load() {
  const id = ++generation;
  busy.value = true;
  data.value = null;
  error.value = "";
  const params = new URLSearchParams({ days: String(days.value) });
  if (platform.value !== "all") params.set("platform", platform.value);
  try {
    const response = await request<Stats>(`/statistics/me?${params}`);
    if (!response.data?.filters || !response.data?.window)
      throw new Error("服务器暂不支持统计筛选，请升级到0.6.0后重试");
    if (id === generation) data.value = response.data;
  } catch (e) {
    if (id === generation) error.value = (e as Error).message;
  } finally {
    if (id === generation) busy.value = false;
  }
}
watch([platform, days], load, { immediate: true });
const breakdown = computed(() =>
  Object.entries(data.value?.window[dimension.value] || {}),
);
</script>
<template>
  <section class="panel statistics-explorer" :aria-busy="busy">
    <div class="panel-heading">
      <h2>训练足迹</h2>
      <div class="filters">
        <label
          >图表平台<select
            v-model="platform"
            aria-label="图表平台"
            :disabled="busy"
          >
            <option v-for="(label, value) in names" :key="value" :value="value">
              {{ label }}
            </option>
          </select></label
        >
        <label
          >图表时段<select
            v-model="days"
            aria-label="图表时段"
            :disabled="busy"
          >
            <option v-for="n in [7, 30, 90]" :key="n" :value="n">
              最近 {{ n }} 天
            </option>
          </select></label
        >
      </div>
    </div>
    <p class="footnote">
      按北京时间记录首次 AC。上方统计为全平台累计与自然周期。
    </p>
    <p v-if="busy" role="status">正在读取训练数据…</p>
    <div v-if="error" role="alert" class="error">
      {{ error }} <button class="secondary" @click="load">重试统计</button>
    </div>
    <template v-if="data">
      <p class="range-summary" role="status">
        {{ names[data.filters.platform] }} · 最近
        {{ data.filters.days }} 天：新增 AC
        <strong>{{ data.window.ac }}</strong> 题，提交
        <strong>{{ data.window.submission_count }}</strong> 次
      </p>
      <TrendChart :daily="data.daily" />
      <details
        class="statistics-extra"
        :open="showBreakdown"
        @toggle="showBreakdown = ($event.target as HTMLDetailsElement).open"
      >
        <summary>分类分布与每日数据</summary>
        <div class="statistics-tables">
          <div>
            <label
              >分布维度<select v-model="dimension" aria-label="分布维度">
                <option value="platforms">平台</option>
                <option value="tags">标签</option>
                <option value="difficulty">难度</option>
              </select></label
            >
            <p class="footnote">
              本期首次 AC，按数量降序，最多
              {{ data.window.breakdown_limit }}
              项。标签可重复归类；不同平台难度不直接比较。
            </p>
            <table aria-label="本期 AC 分布">
              <thead>
                <tr>
                  <th>类别</th>
                  <th>AC 题数</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="[key, count] in breakdown" :key="key">
                  <td>
                    {{ dimension === "platforms" ? names[key] || key : key }}
                  </td>
                  <td>{{ count }}</td>
                </tr>
              </tbody>
            </table>
            <p v-if="!breakdown.length" class="muted">
              当前范围没有可展示的分类；可切换平台、时段或维度。
            </p>
          </div>
          <details>
            <summary>查看每日数据（{{ data.daily.length }} 天）</summary>
            <div class="daily-data">
              <table aria-label="每日新增 AC">
                <thead>
                  <tr>
                    <th>日期</th>
                    <th>新增 AC</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="day in data.daily" :key="day.date">
                    <td>{{ day.date }}</td>
                    <td>{{ day.count }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </details>
        </div>
      </details>
      <details
        v-if="data.diagnostics"
        class="tag-diagnostics"
        :open="showDiagnostics"
        @toggle="showDiagnostics = ($event.target as HTMLDetailsElement).open"
      >
        <summary>标签训练诊断</summary>
        <p>
          本期尝试 {{ data.diagnostics.summary.attempted_problems }} 题， 其中
          {{ data.diagnostics.summary.unresolved_problems }} 题截至读取时尚无 AC
          记录； 本期首次通过
          {{ data.diagnostics.summary.newly_solved_problems }} 题。
        </p>
        <p class="footnote">
          尝试指本期有提交；未通过依据截至读取时的全部已有
          AC，已通过题的重复练习不算未通过。
          标签使用当前题目元数据，同题可归入多项。按未通过题数、尝试题数降序，标签名称升序，展示
          {{ data.diagnostics.tags.length }} /
          {{ data.diagnostics.tag_count }} 项（最多
          {{ data.diagnostics.limit }} 项）。
          这是记录覆盖情况，不代表算法能力排名或官方成绩。
        </p>
        <div
          class="diagnostics-scroll"
          tabindex="0"
          role="region"
          aria-label="标签训练诊断表格，可横向滚动"
        >
          <table aria-label="标签训练诊断">
            <thead>
              <tr>
                <th>标签</th>
                <th>尝试题</th>
                <th>首次通过</th>
                <th>未通过</th>
                <th>提交次数</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in data.diagnostics.tags" :key="row.tag">
                <td>{{ row.tag }}</td>
                <td>{{ row.attempted_problems }}</td>
                <td>{{ row.newly_solved_problems }}</td>
                <td>{{ row.unresolved_problems }}</td>
                <td>{{ row.submission_count }}</td>
              </tr>
              <tr v-if="data.diagnostics.untagged.attempted_problems">
                <th scope="row">无标签题目（单列）</th>
                <td>{{ data.diagnostics.untagged.attempted_problems }}</td>
                <td>{{ data.diagnostics.untagged.newly_solved_problems }}</td>
                <td>{{ data.diagnostics.untagged.unresolved_problems }}</td>
                <td>{{ data.diagnostics.untagged.submission_count }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="!data.diagnostics.summary.attempted_problems" class="muted">
          本期没有提交记录，暂不作标签诊断。可调整平台或时段。
        </p>
        <p class="footnote">
          本期提交来源：手工
          {{ data.diagnostics.summary.manual_count }} 次，公开 CF 导入
          {{ data.diagnostics.summary.codeforces_count }} 次，其他
          {{ data.diagnostics.summary.other_source_count }}
          次。无标签题目不计入标签项数；未见标签不代表未掌握该算法。
        </p>
      </details>
      <p v-else class="muted">标签训练诊断需要服务器升级到 0.31.0。</p>
      <p class="footnote">
        仅统计已记录的手工与公开导入数据；来源与账号归属未验证。
      </p>
    </template>
  </section>
</template>
<style scoped>
.statistics-explorer {
  grid-area: trend;
  padding: clamp(18px, 2vw, 26px);
}
.statistics-extra,
.tag-diagnostics {
  margin-top: 12px;
  border-top: 1px solid var(--line);
}
.statistics-extra > summary,
.tag-diagnostics > summary {
  font-size: 14px;
  font-weight: 600;
  min-height: 44px;
}
.tag-diagnostics h3 {
  margin: 0 0 12px;
}
.diagnostics-scroll {
  overflow-x: auto;
}
.diagnostics-scroll table {
  min-width: 520px;
  table-layout: fixed;
}
.diagnostics-scroll th:first-child {
  width: 34%;
}
.diagnostics-scroll td,
.diagnostics-scroll th {
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
.panel-heading,
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 16px;
}
.filters label {
  margin: 0;
  min-width: 0;
  flex: 1 1 110px;
  font-size: 13px;
}
.filters {
  flex: 0 1 256px;
  max-width: 100%;
  gap: 10px;
}
.filters select {
  width: 100%;
  min-width: 0;
}
.range-summary {
  margin: 20px 0 8px;
  color: var(--ink);
}
.footnote {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.6;
}
.statistics-tables {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 32px;
  margin-top: 24px;
}
.statistics-tables > * {
  min-width: 0;
}
.statistics-tables td {
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
.daily-data {
  max-height: 290px;
  overflow: auto;
}
summary {
  cursor: pointer;
  padding: 12px 0;
  color: var(--ink);
}
@media (max-width: 700px) {
  .statistics-tables {
    grid-template-columns: 1fr;
    gap: 20px;
  }
}
</style>
