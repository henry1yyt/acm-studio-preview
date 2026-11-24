<script setup lang="ts">
import { onUnmounted, ref, watch } from "vue";
import ReviewContent from "./ReviewContent.vue";
import {
  request,
  type TeamDetail,
  type ContestReview,
  type SharedReview,
  type SharedReviewDetail,
} from "../api/client";
const props = defineProps<{ team: TeamDetail; disabled?: boolean }>();
const emit = defineEmits<{ busy: [value: boolean]; changed: [] }>();
const rows = ref<SharedReview[]>([]),
  selected = ref<SharedReviewDetail | null>(null);
const page = ref(1),
  total = ref(0),
  status = ref("active"),
  q = ref("");
const sourceRows = ref<ContestReview[]>([]),
  sourcePage = ref(1),
  sourceTotal = ref(0),
  sourceQuery = ref(""),
  sourceId = ref(0),
  preview = ref<ContestReview | null>(null);
const pending = ref(false),
  error = ref(""),
  message = ref(""),
  publishConsent = ref(false),
  loaded = ref(false);
let disposed = false;
let initialRequested = false;
const initialQueued = ref(false);
watch(
  () => props.disabled,
  (disabled) => {
    if (!disabled && initialQueued.value) {
      initialQueued.value = false;
      initialRequested = true;
      load();
    }
  },
);
onUnmounted(() => {
  disposed = true;
  emit("busy", false);
});
function busy(value: boolean) {
  pending.value = value;
  emit("busy", value);
}
async function run(fn: () => Promise<void>, reading = false) {
  if (pending.value || props.disabled) return;
  busy(true);
  error.value = "";
  message.value = "";
  try {
    await fn();
  } catch (e) {
    if (!disposed)
      error.value = `${(e as Error).message}；${reading ? "旧读取结果已清空，可重新读取。" : "当前选择保留；冲突请重新预览，网络异常先确认结果，写入不会自动重试。"}`;
  } finally {
    if (!disposed) busy(false);
  }
}
async function load() {
  await run(async () => {
    rows.value = [];
    total.value = 0;
    selected.value = null;
    const r = await request<SharedReview[]>(
      `/teams/${props.team.id}/reviews?${new URLSearchParams({ status: status.value, q: q.value, page: String(page.value) })}`,
    );
    if (!disposed) {
      rows.value = r.data;
      total.value = r.meta!.total;
      loaded.value = true;
    }
  }, true);
}
function toggle(e: Event) {
  if (e.target !== e.currentTarget || initialRequested) return;
  initialQueued.value = (e.target as HTMLDetailsElement).open;
  if (initialQueued.value && !props.disabled) {
    initialQueued.value = false;
    initialRequested = true;
    load();
  }
}
async function read(id: number) {
  await run(async () => {
    selected.value = null;
    const r = await request<SharedReviewDetail>(
      `/teams/${props.team.id}/reviews/${id}`,
    );
    if (!disposed) selected.value = r.data;
  }, true);
}
async function findSources() {
  await run(async () => {
    sourceRows.value = [];
    sourceTotal.value = 0;
    preview.value = null;
    sourceId.value = 0;
    publishConsent.value = false;
    const r = await request<ContestReview[]>(
      `/contest-reviews?${new URLSearchParams({ status: "active", q: sourceQuery.value, page: String(sourcePage.value) })}`,
    );
    if (!disposed) {
      sourceRows.value = r.data;
      sourceTotal.value = r.meta!.total;
    }
  }, true);
}
async function previewSource() {
  await run(async () => {
    preview.value = null;
    publishConsent.value = false;
    const r = await request<ContestReview>(
      `/contest-reviews/${sourceId.value}`,
    );
    if (!disposed) preview.value = r.data;
  }, true);
}
async function publish() {
  if (!preview.value || !publishConsent.value) return;
  const source = preview.value;
  let result: SharedReviewDetail | undefined;
  await run(async () => {
    const r = await request<SharedReviewDetail>(
      `/teams/${props.team.id}/reviews`,
      "POST",
      {
        review_id: source.id,
        source_version: source.version,
        preview_hash: source.preview_hash,
        consent: true,
      },
    );
    if (!disposed) {
      result = r.data;
      preview.value = null;
      publishConsent.value = false;
      status.value = "active";
      page.value = 1;
      emit("changed");
    }
  });
  if (result && !disposed) {
    await load();
    if (!disposed) {
      selected.value = result;
      message.value =
        "复盘快照已发布。以后修改个人复盘不会更新此快照；需要更新时请归档后重新发布。";
    }
  }
}
async function archive() {
  const row = selected.value;
  if (!row) return;
  let updated: SharedReviewDetail | undefined;
  await run(async () => {
    const r = await request<SharedReviewDetail>(
      `/teams/${props.team.id}/reviews/${row.id}`,
      "PUT",
      { version: row.version, archived: !row.archived },
    );
    if (!disposed) {
      updated = r.data;
      emit("changed");
    }
  });
  if (updated && !disposed) {
    await load();
    if (!disposed) message.value = "共享复盘状态已保存，私人原稿保持独立。";
  }
}

function filter() {
  page.value = 1;
  load();
}
function find() {
  sourcePage.value = 1;
  findSources();
}
</script>
<template>
  <details class="team-reviews" @toggle="toggle">
    <summary>队内比赛复盘</summary>
    <p class="muted">
      成员可发布本人复盘的固定内容快照。不会读取私人题库笔记、成绩或计划；赛事标识和关联题目由作者填写，不代表官方比赛结果。
    </p>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="message" role="status">{{ message }}</p>
    <section
      v-if="!team.archived"
      class="publish-review"
      aria-label="发布个人复盘"
    >
      <h4>发布我的复盘</h4>
      <div class="review-actions">
        <label
          >查找个人复盘<input
            v-model="sourceQuery"
            maxlength="100"
            :disabled="pending || disabled"
            @keyup.enter="find"
        /></label>
        <button class="secondary" :disabled="pending || disabled" @click="find">
          查找个人复盘
        </button>
      </div>
      <template v-if="sourceRows.length">
        <label
          >待预览的个人复盘<select
            aria-label="待预览的个人复盘"
            v-model.number="sourceId"
            :disabled="pending || disabled"
            @change="
              preview = null;
              publishConsent = false;
            "
          >
            <option :value="0">请选择本人未归档复盘</option>
            <option v-for="r in sourceRows" :key="r.id" :value="r.id">
              {{ r.held_on }} · {{ r.title }}
            </option>
          </select></label
        >
        <button
          class="secondary"
          :disabled="pending || disabled || !sourceId"
          @click="previewSource"
        >
          预览或重新读取复盘
        </button>
      </template>
      <p v-else class="muted">查找本人未归档复盘后，选择并预览完整内容。</p>
      <div v-if="sourceTotal" class="review-actions">
        <span>第{{ sourcePage }}页 · 共{{ sourceTotal }}篇个人复盘</span>
        <button
          class="secondary"
          :disabled="pending || disabled || sourcePage <= 1"
          @click="
            sourcePage--;
            findSources();
          "
        >
          上一页个人复盘
        </button>
        <button
          class="secondary"
          :disabled="pending || disabled || sourcePage * 20 >= sourceTotal"
          @click="
            sourcePage++;
            findSources();
          "
        >
          下一页个人复盘
        </button>
      </div>
      <template v-if="preview">
        <section class="review-preview" aria-label="复盘发布内容预览">
          <ReviewContent :row="preview" />
        </section>
        <p class="muted">
          请检查全部正文和逐题反思。发布内容在离队后仍由团队保留，归档后仍可查阅；修改私人原稿不会更新快照。每队50篇含归档，每篇最多20题。
        </p>
        <label class="checkbox"
          ><input
            v-model="publishConsent"
            type="checkbox"
            :disabled="pending || disabled"
          />我已检查全部内容，同意发布队内复盘并由团队保留</label
        >
        <button
          :disabled="pending || disabled || !publishConsent"
          @click="publish"
        >
          确认发布复盘
        </button>
      </template>
    </section>
    <p v-else class="muted">团队已归档，不能新发布，仍可查看已有复盘。</p>
    <div class="review-actions">
      <label
        >队内复盘范围<select
          aria-label="队内复盘范围"
          v-model="status"
          :disabled="pending || disabled"
          @change="filter"
        >
          <option value="active">未归档</option>
          <option value="archived">已归档</option>
          <option value="all">全部</option>
        </select></label
      >
      <label
        >查找队内复盘<input
          v-model="q"
          maxlength="100"
          :disabled="pending || disabled"
          @keyup.enter="filter"
      /></label>
      <button class="secondary" :disabled="pending || disabled" @click="filter">
        筛选队内复盘
      </button>
      <button class="secondary" :disabled="pending || disabled" @click="load">
        刷新队内复盘
      </button>
    </div>
    <p v-if="loaded && !pending && !rows.length && !error" class="muted">
      当前范围暂无队内复盘。
    </p>
    <ul class="review-list">
      <li v-for="r in rows" :key="r.id">
        <span
          >{{ r.title }} · {{ r.held_on }} · {{ r.author_name }} ·
          {{ r.total_problems }}题 ·
          {{ r.archived ? "已归档" : "未归档" }}</span
        >
        <button
          class="secondary"
          :aria-label="`查看队内复盘（${r.id}）`"
          :disabled="pending || disabled"
          @click="read(r.id)"
        >
          查看队内复盘
        </button>
      </li>
    </ul>
    <section v-if="selected" class="review-preview" aria-label="队内复盘详情">
      <p>
        {{ selected.author_name }} ·
        {{ selected.archived ? "已归档" : "未归档" }} · 固定内容快照
      </p>
      <ReviewContent :row="selected" />
      <button
        v-if="selected.can_archive"
        class="secondary"
        :disabled="pending || disabled"
        @click="archive"
      >
        {{ selected.archived ? "恢复队内复盘" : "归档队内复盘" }}
      </button>
    </section>
    <div class="review-actions">
      <span>第{{ page }}页 · 共{{ total }}篇队内复盘</span>
      <button
        class="secondary"
        :disabled="pending || disabled || page <= 1"
        @click="
          page--;
          load();
        "
      >
        上一页队内复盘
      </button>
      <button
        class="secondary"
        :disabled="pending || disabled || page * 20 >= total"
        @click="
          page++;
          load();
        "
      >
        下一页队内复盘
      </button>
    </div>
  </details>
</template>
<style scoped>
.team-reviews {
  border-top: 1px solid var(--line);
  padding-top: 1.25rem;
  margin-block: 1.5rem;
}
summary {
  font-weight: 700;
  cursor: pointer;
}
.publish-review {
  margin-block: 1.25rem;
  max-width: 72ch;
}
.review-actions {
  display: flex;
  gap: 0.75rem;
  align-items: end;
  flex-wrap: wrap;
  margin-block: 1rem;
}
.review-actions label {
  margin: 0;
  min-width: 0;
}
.review-list {
  list-style: none;
  padding: 0;
}
.review-list > li {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding-block: 1rem;
  border-top: 1px solid var(--line);
  overflow-wrap: anywhere;
}
.review-list button {
  flex-shrink: 0;
  align-self: start;
}
.review-preview {
  border-top: 1px solid var(--line);
  padding-top: 1rem;
  margin-block: 1rem;
  max-height: 32rem;
  overflow: auto;
  overflow-wrap: anywhere;
}
h4 {
  margin: 0 0 0.5rem;
}
@media (max-width: 600px) {
  .review-list > li {
    flex-wrap: wrap;
  }
  .review-actions label {
    flex: 1 1 130px;
  }
}
</style>
