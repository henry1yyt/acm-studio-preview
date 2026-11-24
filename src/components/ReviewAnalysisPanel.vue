<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import {
  request,
  type ContestReview,
  type ReviewAnalysis,
  type OfficialReviewAnalysis,
} from "../api/client";
const props = defineProps<{
  review: ContestReview;
  disabled?: boolean;
  official?: boolean;
}>();
const emit = defineEmits<{ busy: [value: boolean] }>();
const version = ref(props.review.version),
  heldOn = ref(props.review.held_on);
const start = ref(heldOn.value + "T00:00:00"),
  end = ref(heldOn.value + "T23:59:59");
const result = ref<ReviewAnalysis | OfficialReviewAnalysis | null>(null),
  pending = ref(false),
  error = ref(""),
  message = ref("");
let disposed = false;
onUnmounted(() => {
  disposed = true;
  emit("busy", false);
});
function clear() {
  result.value = null;
  error.value = "";
  message.value = "";
}
function wholeDay() {
  start.value = heldOn.value + "T00:00:00";
  end.value = heldOn.value + "T23:59:59";
  clear();
}
const time = (value: number | null) =>
  value === null
    ? "无记录"
    : new Date(value * 1000).toLocaleString("zh-CN", {
        timeZone: "Asia/Shanghai",
        hour12: false,
      });
const source = (value: string | null) =>
  value === "manual"
    ? "手工"
    : value === "codeforces"
      ? "CF导入"
      : value || "无记录";
async function run(fn: () => Promise<void>) {
  if (pending.value || props.disabled) return;
  clear();
  pending.value = true;
  emit("busy", true);
  try {
    await fn();
  } catch (e) {
    if (!disposed)
      error.value = `${(e as Error).message}；旧分析已清空，可重新读取已保存复盘或重试；当前编辑草稿保持。`;
  } finally {
    if (!disposed) {
      pending.value = false;
      emit("busy", false);
    }
  }
}
async function analyze() {
  await run(async () => {
    const from = Math.floor(Date.parse(start.value + "+08:00") / 1000),
      to = Math.floor(Date.parse(end.value + "+08:00") / 1000);
    if (!Number.isFinite(from) || !Number.isFinite(to))
      throw new Error("请填写有效的北京时间起止时间");
    const r = await request<ReviewAnalysis | OfficialReviewAnalysis>(
      props.official
        ? `/contest-reviews/${props.review.id}/official-contest/analysis?version=${version.value}`
        : `/contest-reviews/${props.review.id}/analysis?${new URLSearchParams({ version: String(version.value), started_at: String(from), ended_at: String(to) })}`,
    );
    if (!disposed) result.value = r.data;
  });
}
async function reread() {
  await run(async () => {
    const r = await request<ContestReview>(
      `/contest-reviews/${props.review.id}`,
    );
    if (!disposed) {
      version.value = r.data.version;
      heldOn.value = r.data.held_on;
      message.value = "已读取保存版本，请核对时段后重新分析；原编辑草稿保持。";
    }
  });
}
</script>
<template>
  <details
    :class="official ? 'official-analysis' : 'review-analysis'"
    :aria-busy="pending"
  >
    <summary>
      {{ official ? "官方题单与比赛时段分析" : "时段记录分析（已保存题目）" }}
    </summary>
    <p v-if="official" class="muted">
      按本篇已保存的官方题单顺序，以官方开始至结束前一秒分析本人已有记录，最多100题、7天。匹配个人题库中的Codeforces题号，不限于手工关联的反思题目；未入题库或未见记录不表示未做题。赛制仅作标签，不认证参赛、分数、排名或罚时；分析不会下载数据、导入题目或生成提交，当前草稿保留。
    </p>
    <p v-else class="muted">
      只分析本篇已保存关联题目在所选时段内的本人已有记录，草稿不参与。默认比赛日期全天，最长7天，边界秒均计入；结束晚于现在时只统计截至读取时刻。不自动抓取官方题单，不等于比赛排名或罚时；手工和导入来源分别展示，未同步完整不代表未做题。
    </p>
    <div v-if="!official" class="analysis-actions">
      <label
        >分析开始（北京时间）<input
          v-model="start"
          aria-label="分析开始（北京时间）"
          type="datetime-local"
          step="1"
          min="2000-01-01T00:00:00"
          :disabled="pending || disabled"
          @input="clear"
      /></label>
      <label
        >分析结束（北京时间）<input
          v-model="end"
          aria-label="分析结束（北京时间）"
          type="datetime-local"
          step="1"
          min="2000-01-01T00:00:00"
          :disabled="pending || disabled"
          @input="clear"
      /></label>
    </div>
    <div class="analysis-actions">
      <button
        class="button"
        type="button"
        :disabled="pending || disabled"
        @click="analyze"
      >
        {{ official ? "按官方题单分析记录" : "分析或刷新记录" }}
      </button>
      <button
        v-if="!official"
        type="button"
        class="secondary"
        :disabled="pending || disabled"
        @click="wholeDay"
      >
        使用比赛日期全天
      </button>
      <button
        type="button"
        class="secondary"
        :disabled="pending || disabled"
        @click="reread"
      >
        重新读取已保存复盘
      </button>
    </div>
    <p v-if="pending" role="status">正在读取复盘记录分析…</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="message" role="status">{{ message }}</p>
    <section
      v-if="result"
      :aria-label="official ? '官方题单记录分析结果' : '复盘记录分析结果'"
    >
      <h4>{{ result.title }}</h4>
      <p v-if="'contest_name' in result">
        <strong>{{ result.contest_name }}</strong
        ><br />Codeforces #{{ result.contest_id }} · {{ result.contest_type }} ·
        已保存官方题单{{ result.summary.selected_problems }}题，个人题库匹配{{
          result.summary.tracked_problems
        }}题。<br />官方元数据读取：{{ time(result.fetched_at) }}；关联保存：{{
          time(result.bound_at)
        }}（北京时间）。
      </p>
      <p>
        时段 {{ time(result.started_at) }} 至
        {{ time(result.ended_at) }}；数据截至
        {{ time(result.as_of) }}（北京时间）。
        <template v-if="official"
          >结束时刻不计入；从该时刻起的AC展示为赛后记录。</template
        >
      </p>
      <p>
        {{ official ? "官方题单" : "关联"
        }}{{ result.summary.selected_problems }}题 · 时段内AC
        {{ result.summary.ac_problems }}题 · 有尝试{{
          result.summary.attempted_problems
        }}题 · 未见尝试{{ result.summary.unattempted_problems }}题 · 尝试未AC{{
          result.summary.attempted_without_ac
        }}题
      </p>
      <p>
        时段内提交{{ result.summary.submission_count }}次（AC{{
          result.summary.ac_submission_count
        }}次） · 手工{{ result.summary.manual_count }} · CF导入{{
          result.summary.codeforces_count
        }}
        · 其他来源{{ result.summary.other_source_count }}
      </p>
      <p class="muted">
        首AC距起点为秒数；窗口前AC不计入本时段，后续失败不抵销本时段AC。窗口后AC仅提示后续记录，不修改分析时段、计划或累计成绩。分析按当前记录重算，重判可改变结果；不自动分享到团队。
      </p>
      <p v-if="!official && !result.problems.length">
        本篇尚未关联题目，分析为空；请先保存关联题目。
      </p>
      <p v-if="result.problems.length" class="muted table-hint">
        左右滑动逐题表，可查看首次AC、窗口前后记录和来源。
      </p>
      <div
        v-if="result.problems.length"
        class="analysis-table"
        role="region"
        aria-label="逐题记录分析，可横向滚动"
        tabindex="0"
      >
        <table>
          <thead>
            <tr>
              <th>题目</th>
              <th>时段内记录</th>
              <th>首AC距起点</th>
              <th>窗口前首次AC</th>
              <th>窗口后首次AC</th>
              <th>时段内来源</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="p in result.problems"
              :key="`${p.platform}:${p.original_id}`"
            >
              <td>
                {{ p.platform }} · {{ p.original_id }}<br /><strong>{{
                  p.title
                }}</strong>
                <template v-if="official"
                  ><br />{{
                    p.problem_id === null ? "未入个人题库" : "已匹配个人题库"
                  }}</template
                >
              </td>
              <td>
                {{ p.attempt_count }}次<br />AC{{ p.verdicts.AC }} / WA{{
                  p.verdicts.WA
                }}
                / TLE{{ p.verdicts.TLE }} / RE{{ p.verdicts.RE }}
              </td>
              <td>
                {{
                  p.first_ac_elapsed_seconds === null
                    ? "无AC记录"
                    : `${p.first_ac_elapsed_seconds}秒`
                }}<br />{{ source(p.first_ac_source)
                }}<br v-if="p.first_ac_at !== null" />{{
                  p.first_ac_at === null ? "" : time(p.first_ac_at)
                }}
              </td>
              <td>{{ time(p.prior_first_ac_at) }}</td>
              <td>{{ time(p.post_window_first_ac_at) }}</td>
              <td>
                手工{{ p.manual_count }} / CF{{ p.codeforces_count }} / 其他{{
                  p.other_source_count
                }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </details>
</template>
<style scoped>
.review-analysis,
.official-analysis {
  border-top: 1px solid var(--line);
  margin-top: 1.25rem;
  padding-top: 1rem;
}
summary {
  cursor: pointer;
  font-weight: 700;
}
.analysis-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: end;
  margin-block: 1rem;
}
.analysis-actions label {
  min-width: 0;
  flex: 1 1 240px;
  margin: 0;
}
.analysis-table {
  max-width: 100%;
  overflow-x: auto;
  margin-block: 1rem;
}
table {
  width: 100%;
  border-collapse: collapse;
}
th,
td {
  text-align: left;
  vertical-align: top;
  border-bottom: 1px solid var(--line);
  padding: 0.75rem;
  min-width: 9rem;
}
th:first-child,
td:first-child {
  min-width: 12rem;
  overflow-wrap: anywhere;
}
p {
  max-width: 75ch;
  overflow-wrap: anywhere;
}
h4 {
  margin: 1rem 0 0.5rem;
}
.table-hint {
  display: none;
}
@media (max-width: 700px) {
  .table-hint {
    display: block;
  }
}
</style>
