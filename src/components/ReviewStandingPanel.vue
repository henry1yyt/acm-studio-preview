<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import {
  request,
  type ContestReview,
  type ReviewStanding,
} from "../api/client";
const props = defineProps<{ review: ContestReview; disabled?: boolean }>();
const emit = defineEmits<{ busy: [value: boolean] }>();
const version = ref(props.review.version),
  result = ref<ReviewStanding | null>(null),
  pending = ref(false),
  error = ref(""),
  message = ref("");
let alive = true;
onUnmounted(() => {
  alive = false;
  emit("busy", false);
});
async function run(reading: boolean) {
  if (pending.value || props.disabled) return;
  result.value = null;
  error.value = "";
  message.value = "";
  pending.value = true;
  emit("busy", true);
  try {
    if (reading) {
      const r = await request<ReviewStanding>(
        `/contest-reviews/${props.review.id}/official-contest/standing?version=${version.value}`,
      );
      if (alive) result.value = r.data;
    } else {
      const r = await request<ContestReview>(
        `/contest-reviews/${props.review.id}`,
      );
      if (alive) {
        version.value = r.data.version;
        message.value = "已读取保存版本，请重新读取公开成绩；父编辑草稿保持。";
      }
    }
  } catch (e) {
    if (alive)
      error.value = `${(e as Error).message}；旧成绩已清空，可核对账号页及赛事关联后重试；当前草稿保留。`;
  } finally {
    if (alive) {
      pending.value = false;
      emit("busy", false);
    }
  }
}
const time = (v: number) =>
  new Date(v * 1000).toLocaleString("zh-CN", {
    timeZone: "Asia/Shanghai",
    hour12: false,
  });
</script>
<template>
  <details class="review-standing" :aria-busy="pending">
    <summary>读取绑定标识的官方公开榜成绩</summary>
    <p class="muted">
      按账号页已保存的Codeforces标识，在本篇关联比赛的公开正式榜中查找。每次点击按需读取，不保存榜单或导入提交；控制权状态单独展示，当前编辑草稿保留。仅支持已结束、未冻结的公开常规赛，响应上限4MiB；不请求虚拟/练习榜或受限参数。
    </p>
    <div class="standing-actions">
      <button
        type="button"
        class="button"
        :disabled="pending || disabled"
        @click="run(true)"
      >
        读取绑定标识的公开成绩
      </button>
      <button
        type="button"
        class="secondary"
        :disabled="pending || disabled"
        @click="run(false)"
      >
        重新读取成绩依据版本
      </button>
    </div>
    <p v-if="pending" role="status">正在读取官方公开成绩…</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="message" role="status">{{ message }}</p>
    <section v-if="result" aria-label="绑定标识公开成绩结果">
      <h4>{{ result.contest_name }}</h4>
      <p>
        Codeforces #{{ result.contest_id }} · {{ result.contest_type }} · 标识
        {{ result.account.handle }} ·
        {{ time(result.fetched_at) }}（北京时间）读取。
      </p>
      <p v-if="!result.account.verified" class="identity-note">
        此标识尚未验证控制权。以下仅为该公开标识的榜项，不证明成绩属于当前用户；可到账号页完成既有验证流程。
      </p>
      <p v-else class="muted">
        此标识已有控制权验证记录；不代表永久身份或本站训练数据已认证。
      </p>
      <p v-if="result.metadata_changed" class="muted">
        本次官方名称或题目元数据与已保存快照有差异，以下展示本次官方返回内容；原快照保持。
      </p>
      <p v-if="!result.standing" class="empty">
        本次公开正式榜未找到此标识。这不证明未参赛，也不包含虚拟、练习、私有或隐藏榜项。
      </p>
      <template v-else>
        <p v-if="result.standing.team_result" class="identity-note">
          这是包含该标识的团队榜项，分值、名次和逐题结果均属于团队，不能当作个人独立成绩。
        </p>
        <p>
          平台名次 {{ result.standing.rank }} · 平台分值（points）{{
            result.standing.points
          }}
          · 平台罚时原值 {{ result.standing.penalty }}
        </p>
        <p class="muted">
          成功Hack {{ result.standing.successful_hacks }} / 失败Hack
          {{
            result.standing.unsuccessful_hacks
          }}。罚时按平台ICPC含义原值展示；分值/罚时均不由本站AC或时间推算，分值大于零不自动标为AC。
        </p>
        <p
          v-if="
            result.contest_type === 'IOI' &&
            result.standing.last_score_submission_seconds !== null
          "
        >
          最后增分提交距开始
          {{ result.standing.last_score_submission_seconds }} 秒。
        </p>
        <p class="muted table-hint">
          逐题表可横向滚动；PRELIMINARY表示分值可能下降，缺失字段显示未提供。
        </p>
        <div
          class="standing-table"
          role="region"
          aria-label="公开榜逐题成绩，可横向滚动"
          tabindex="0"
        >
          <table>
            <thead>
              <tr>
                <th>官方题目</th>
                <th>平台分值</th>
                <th>罚时原值</th>
                <th>错误提交数</th>
                <th>结果类型</th>
                <th>最佳提交距开始</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in result.standing.problems" :key="p.index">
                <td>{{ p.original_id }} · {{ p.title }}</td>
                <td>{{ p.points }}</td>
                <td>{{ p.penalty ?? "未提供" }}</td>
                <td>{{ p.rejected_attempts }}</td>
                <td>{{ p.result_type }}</td>
                <td>
                  {{
                    p.best_submission_seconds === null
                      ? "未提供"
                      : `${p.best_submission_seconds}秒`
                  }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </section>
  </details>
</template>
<style scoped>
.review-standing {
  border-top: 1px solid var(--line);
  margin-top: 1.25rem;
  padding-top: 1rem;
  overflow-wrap: anywhere;
}
summary {
  cursor: pointer;
  font-weight: 700;
}
.standing-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-block: 1rem;
}
p {
  max-width: 75ch;
  line-height: 1.7;
}
.identity-note {
  font-weight: 600;
}
h4 {
  margin-block: 1rem 0.5rem;
}
.standing-table {
  max-width: 100%;
  overflow-x: auto;
  margin-block: 1rem;
}
table {
  width: 100%;
  border-collapse: collapse;
}
td,
th {
  text-align: left;
  vertical-align: top;
  border-bottom: 1px solid var(--line);
  padding: 0.75rem;
  min-width: 7rem;
}
td:first-child,
th:first-child {
  min-width: 13rem;
  overflow-wrap: anywhere;
}
</style>
