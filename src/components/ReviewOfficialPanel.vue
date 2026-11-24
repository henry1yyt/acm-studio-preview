<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from "vue";
import {
  request,
  type ContestReview,
  type OfficialContestPreview,
  type ReviewOfficialState,
} from "../api/client";
const props = defineProps<{ review: ContestReview; disabled?: boolean }>();
const emit = defineEmits<{
  busy: [value: boolean];
  changed: [before: number, state: ReviewOfficialState];
}>();
const state = ref<ReviewOfficialState | null>(null),
  preview = ref<OfficialContestPreview | null>(null);
const contest = ref(""),
  consent = ref(false),
  detachConsent = ref(false),
  pending = ref(false);
const error = ref(""),
  message = ref("");
const endpoint = `/contest-reviews/${props.review.id}/official-contest`;
const compatible = computed(
  () => state.value?.version === props.review.version && !state.value?.archived,
);
const valid = computed(
  () => /^[1-9]\d{0,9}$/.test(contest.value) && Number(contest.value) <= 1e9,
);
let alive = true;
onUnmounted(() => {
  alive = false;
  emit("busy", false);
});
function clearPreview() {
  preview.value = null;
  consent.value = false;
  error.value = "";
  message.value = "";
}
watch(contest, clearPreview);
watch(
  () => props.review.version,
  (version) => {
    preview.value = null;
    consent.value = false;
    detachConsent.value = false;
    if (state.value?.version !== version) message.value = "";
  },
);
const time = (v: number | null) =>
  v === null
    ? "未提供"
    : new Date(v * 1000).toLocaleString("zh-CN", {
        timeZone: "Asia/Shanghai",
        hour12: false,
      });
async function run(fn: () => Promise<void>) {
  if (pending.value || props.disabled) return;
  error.value = "";
  message.value = "";
  pending.value = true;
  emit("busy", true);
  try {
    await fn();
  } catch (e) {
    if (alive) {
      preview.value = null;
      consent.value = false;
      detachConsent.value = false;
      state.value = null;
      error.value = `${(e as Error).message}；请先读取已保存关联。冲突时刷新复盘列表再确认；当前编辑草稿保留。`;
    }
  } finally {
    if (alive) {
      pending.value = false;
      emit("busy", false);
    }
  }
}
async function read() {
  await run(async () => {
    clearPreview();
    state.value = null;
    detachConsent.value = false;
    const r = await request<ReviewOfficialState>(endpoint);
    if (alive) state.value = r.data;
  });
}
async function inspect() {
  if (!valid.value || !compatible.value) return;
  await run(async () => {
    clearPreview();
    const r = await request<OfficialContestPreview>(
      `/problem-imports/codeforces-contest/${contest.value}`,
    );
    if (alive) preview.value = r.data;
  });
}
async function change(detach: boolean) {
  if (
    !compatible.value ||
    (detach ? !detachConsent.value : !consent.value || !preview.value)
  )
    return;
  const before = props.review.version;
  const data = {
    version: before,
    consent: true,
    ...(detach
      ? {}
      : {
          contest_id: preview.value!.contest_id,
          snapshot: preview.value!.snapshot,
        }),
  };
  await run(async () => {
    consent.value = false;
    detachConsent.value = false;
    const r = await request<ReviewOfficialState>(
      endpoint,
      detach ? "DELETE" : "PUT",
      data,
    );
    if (!alive) return;
    state.value = r.data;
    preview.value = null;
    emit("changed", before, r.data);
    message.value = detach
      ? "已解除关联，原正文与逐题反思保留。"
      : "已保存官方赛事快照，原正文与逐题反思保留。";
  });
}
</script>

<template>
  <details class="review-official" :aria-busy="pending">
    <summary>关联官方赛事与题单</summary>
    <p class="muted">
      为本篇保存 Codeforces
      已结束公开常规赛的名称、赛制、时间和题单快照。正文、自填比赛信息、个人题库和逐题反思独立保留；关联不会认证参赛、生成成绩或分享到团队。当前编辑草稿保留。
    </p>
    <button
      type="button"
      class="secondary"
      :disabled="pending || disabled"
      @click="read"
    >
      读取已保存关联
    </button>
    <p v-if="pending" role="status">正在读取或保存赛事关联…</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="message" role="status">{{ message }}</p>
    <template v-if="state">
      <p v-if="state.version !== review.version" class="error" role="alert">
        复盘已在另一客户端更新。请先保留草稿，再刷新复盘列表；本面板暂不可修改关联。
      </p>
      <p v-if="state.archived" class="muted">
        归档复盘只读；先恢复复盘，才可修改关联。
      </p>
      <div v-if="state.official_contest" class="saved-official">
        <h4>已保存：{{ state.official_contest.contest.name }}</h4>
        <p>
          Codeforces #{{ state.official_contest.contest_id }} ·
          {{ state.official_contest.contest.type }} ·
          {{ state.official_contest.contest.phase }} ·
          <a
            :href="`https://codeforces.com/contest/${state.official_contest.contest_id}`"
            target="_blank"
            rel="noopener noreferrer"
            >官方比赛页面</a
          >
        </p>
        <p class="muted">
          {{ time(state.official_contest.contest.starts_at) }} 至
          {{
            time(state.official_contest.contest.ends_at)
          }}（北京时间）<br />官方数据读取：{{
            time(state.official_contest.fetched_at)
          }}；关联保存：{{
            time(state.official_contest.bound_at)
          }}。保存后不会自动刷新。
        </p>
        <details>
          <summary>
            已保存官方题单（{{ state.official_contest.problems.length }} 道）
          </summary>
          <ol>
            <li v-for="p in state.official_contest.problems" :key="p.index">
              {{ p.original_id }} · {{ p.title }}
            </li>
          </ol>
        </details>
        <label class="checkbox"
          ><input
            v-model="detachConsent"
            type="checkbox"
            :disabled="pending || disabled || !compatible"
          />确认只解除官方关联，保留原复盘和个人题目</label
        >
        <button
          type="button"
          class="secondary"
          :disabled="pending || disabled || !compatible || !detachConsent"
          @click="change(true)"
        >
          解除官方关联
        </button>
      </div>
      <p v-else class="muted">本篇尚未关联官方赛事。</p>
      <div v-if="compatible" class="official-search">
        <label
          >官方比赛编号<input
            v-model.trim="contest"
            aria-label="官方比赛编号"
            inputmode="numeric"
            maxlength="10"
            placeholder="例如 1"
            :disabled="pending || disabled"
        /></label>
        <button
          type="button"
          class="secondary"
          :disabled="pending || disabled || !valid"
          @click="inspect"
        >
          预览待关联官方赛事
        </button>
      </div>
      <p class="muted">
        仅使用官方匿名接口；超过4MiB或不支持公开读取的比赛会提示失败。预览保留5分钟，过期须重读。个人题目如需用于逐题反思，请另从题库导入并选择。
      </p>
    </template>
    <div v-if="preview" class="official-preview">
      <h4>待关联：{{ preview.contest.name }}</h4>
      <p>
        Codeforces #{{ preview.contest_id }} · {{ preview.contest.type }} ·
        {{ preview.contest.phase }}
      </p>
      <p class="muted">
        {{ time(preview.contest.starts_at) }} 至
        {{ time(preview.contest.ends_at) }}（北京时间）；读取于
        {{ time(preview.fetched_at) }}。
      </p>
      <ol>
        <li v-for="p in preview.problems" :key="p.index">
          {{ p.original_id }} · {{ p.title }}
        </li>
      </ol>
      <label class="checkbox"
        ><input
          v-model="consent"
          type="checkbox"
          :disabled="pending || disabled"
        />确认保存此官方赛事快照{{
          state?.official_contest ? "并替换原关联" : ""
        }}，保留原正文和关联题目</label
      >
      <button
        type="button"
        class="button"
        :disabled="pending || disabled || !consent || !compatible"
        @click="change(false)"
      >
        保存官方赛事关联
      </button>
    </div>
  </details>
</template>

<style scoped>
.review-official {
  margin-block: 1.2rem;
  overflow-wrap: anywhere;
}
summary {
  cursor: pointer;
}
p {
  max-width: 72ch;
  line-height: 1.7;
}
h4 {
  margin-block: 1.3rem 0.5rem;
}
.official-search {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 12px;
  margin-block: 1.4rem;
}
.official-search label {
  margin: 0;
  min-width: 0;
}
.official-search input {
  margin-bottom: 0;
  max-width: 100%;
  width: 180px;
}
.saved-official,
.official-preview {
  padding-block: 0.5rem;
}
ol {
  padding-left: 1.5rem;
  max-height: 20rem;
  overflow: auto;
}
li {
  padding-block: 0.4rem;
}
</style>
