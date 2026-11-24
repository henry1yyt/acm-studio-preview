<script setup lang="ts">
import { onUnmounted, ref, watch } from "vue";
import {
  request,
  type TeamDetail,
  type TrainingTopic,
  type TopicDetail,
  type SharedTopic,
  type SharedTopicDetail,
} from "../api/client";
const props = defineProps<{ team: TeamDetail; disabled?: boolean }>();
const emit = defineEmits<{ busy: [value: boolean]; changed: [] }>();
const rows = ref<SharedTopic[]>([]),
  selected = ref<SharedTopicDetail | null>(null);
const page = ref(1),
  total = ref(0),
  status = ref("active"),
  q = ref("");
const sourceRows = ref<TrainingTopic[]>([]),
  sourcePage = ref(1),
  sourceTotal = ref(0),
  sourceQuery = ref(""),
  sourceId = ref(0),
  preview = ref<TopicDetail | null>(null);
const pending = ref(false),
  error = ref(""),
  message = ref(""),
  publishConsent = ref(false),
  importConsent = ref(false),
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
    importConsent.value = false;
    const r = await request<SharedTopic[]>(
      `/teams/${props.team.id}/topics?${new URLSearchParams({ status: status.value, q: q.value, page: String(page.value) })}`,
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
    importConsent.value = false;
    const r = await request<SharedTopicDetail>(
      `/teams/${props.team.id}/topics/${id}`,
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
    const r = await request<TrainingTopic[]>(
      `/training-topics?${new URLSearchParams({ status: "active", q: sourceQuery.value, page: String(sourcePage.value) })}`,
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
    const r = await request<TopicDetail>(`/training-topics/${sourceId.value}`);
    if (!disposed) preview.value = r.data;
  }, true);
}
async function publish() {
  if (!preview.value || !publishConsent.value) return;
  const source = preview.value;
  let result: SharedTopicDetail | undefined;
  await run(async () => {
    const r = await request<SharedTopicDetail>(
      `/teams/${props.team.id}/topics`,
      "POST",
      { topic_id: source.id, source_version: source.version, consent: true },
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
        "专题快照已发布。以后修改个人专题不会更新此快照；需要更新时请归档后重新发布。";
    }
  }
}
async function archive() {
  const row = selected.value;
  if (!row) return;
  let updated: SharedTopicDetail | undefined;
  await run(async () => {
    const r = await request<SharedTopicDetail>(
      `/teams/${props.team.id}/topics/${row.id}`,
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
    if (!disposed) message.value = "共享专题状态已保存，个人副本保持独立。";
  }
}
async function importTopic() {
  const row = selected.value;
  if (!row || !importConsent.value) return;
  await run(async () => {
    const r = await request<{ topic_id: number; already_imported: boolean }>(
      `/teams/${props.team.id}/topics/${row.id}/import`,
      "POST",
      { version: row.version, consent: true },
    );
    if (!disposed) {
      selected.value = { ...row, my_topic_id: r.data.topic_id };
      const listed = rows.value.find((r) => r.id === row.id);
      if (listed) listed.my_topic_id = r.data.topic_id;
      importConsent.value = false;
      message.value = `${r.data.already_imported ? "此前已导入" : "已导入"}个人专题#${r.data.topic_id}，可在「专题训练」中管理。导入不会共享个人进度。`;
    }
  });
}
</script>
<template>
  <details class="shared-topics" @toggle="toggle">
    <summary>团队共享专题</summary>
    <p class="muted">
      负责人发布固定内容快照；成员自愿导入独立副本。只共享题目与专题说明，个人成绩、私人题目笔记和是否导入均不向队友或负责人开放。退出后个人副本保留。
    </p>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="message" role="status">{{ message }}</p>
    <p v-if="pending" role="status">正在读取或保存共享专题…</p>
    <details
      v-if="team.role !== 'member' && !team.archived"
      class="publish-topic"
    >
      <summary>发布个人专题快照</summary>
      <label
        >查找个人专题<input
          v-model="sourceQuery"
          aria-label="查找个人专题"
          maxlength="100"
          :disabled="pending || disabled"
          @keydown.enter.prevent="
            sourcePage = 1;
            findSources();
          "
      /></label>
      <button
        class="secondary"
        :disabled="pending || disabled"
        @click="
          sourcePage = 1;
          findSources();
        "
      >
        查找个人专题
      </button>
      <p>第{{ sourcePage }}页 · 共{{ sourceTotal }}个个人专题</p>
      <div class="shared-actions">
        <button
          class="secondary"
          :disabled="pending || disabled || sourcePage <= 1"
          @click="
            sourcePage--;
            findSources();
          "
        >
          上一页个人专题</button
        ><button
          class="secondary"
          :disabled="pending || disabled || sourcePage * 20 >= sourceTotal"
          @click="
            sourcePage++;
            findSources();
          "
        >
          下一页个人专题
        </button>
      </div>
      <label
        >选择个人专题<select
          v-model="sourceId"
          aria-label="选择个人专题"
          :disabled="pending || disabled"
          @change="
            preview = null;
            publishConsent = false;
          "
        >
          <option :value="0" disabled>选择未归档专题</option>
          <option v-for="s in sourceRows" :key="s.id" :value="s.id">
            {{ s.title }} · {{ s.total_problems }}题
          </option>
        </select></label
      >
      <button
        class="secondary"
        :disabled="pending || disabled || !sourceId"
        @click="previewSource"
      >
        预览发布内容
      </button>
      <section v-if="preview" aria-label="发布内容预览" class="shared-preview">
        <h4>{{ preview.title }}</h4>
        <p class="shared-text">
          {{ preview.description || "尚未填写专题说明" }}
        </p>
        <ol>
          <li v-for="p in preview.problems" :key="p.problem_id">
            <strong>{{ p.platform }} · {{ p.key }} · {{ p.title }}</strong>
            <p class="shared-text">{{ p.notes || "尚未填写逐题说明" }}</p>
          </li>
        </ol>
        <p class="muted">
          将发布以上专题说明和逐题说明；不发布AC、个人计划、私人题目笔记/标签/难度。需要1至100题，每队最多20个快照（含归档）；发布后正文固定。
        </p>
        <label class="checkbox"
          ><input
            v-model="publishConsent"
            type="checkbox"
            :disabled="pending || disabled"
          />我已检查以上内容，同意向当前团队成员发布这些说明</label
        >
        <button
          :disabled="
            pending || disabled || !publishConsent || !preview.problems.length
          "
          @click="publish"
        >
          确认发布专题
        </button>
      </section>
    </details>
    <div class="shared-actions">
      <label
        >共享专题范围<select
          v-model="status"
          aria-label="共享专题范围"
          :disabled="pending || disabled"
          @change="
            page = 1;
            load();
          "
        >
          <option value="active">未归档</option>
          <option value="archived">已归档</option>
          <option value="all">全部</option>
        </select></label
      ><label
        >查找共享专题<input
          v-model="q"
          aria-label="查找共享专题"
          maxlength="100"
          :disabled="pending || disabled"
          @keydown.enter.prevent="
            page = 1;
            load();
          " /></label
      ><button
        class="secondary"
        :disabled="pending || disabled"
        @click="
          page = 1;
          load();
        "
      >
        筛选共享专题</button
      ><button class="secondary" :disabled="pending || disabled" @click="load">
        刷新共享专题
      </button>
    </div>
    <p v-if="loaded && !pending && !rows.length && !error" class="muted">
      当前范围暂无共享专题。
    </p>
    <ul class="shared-list">
      <li v-for="row in rows" :key="row.id">
        <span
          >{{ row.title }} · {{ row.total_problems }}题 ·
          {{ row.archived ? "已归档" : "未归档" }}</span
        ><button
          class="secondary"
          :aria-label="`查看共享专题（${row.id}）`"
          :disabled="pending || disabled"
          @click="read(row.id)"
        >
          查看共享专题
        </button>
      </li>
    </ul>
    <section v-if="selected" aria-label="共享专题详情" class="shared-preview">
      <h4>{{ selected.title }}</h4>
      <p>
        {{ selected.archived ? "已归档" : "未归档" }} ·
        {{ selected.total_problems }}题
      </p>
      <p class="shared-text">
        {{ selected.description || "尚未填写专题说明" }}
      </p>
      <ol>
        <li v-for="p in selected.problems" :key="p.position">
          <strong
            >{{ p.platform }} · {{ p.original_id }} · {{ p.title }}</strong
          >
          <p class="shared-text">{{ p.notes || "尚未填写逐题说明" }}</p>
        </li>
      </ol>
      <p v-if="selected.my_topic_id" role="status">
        已导入个人专题#{{
          selected.my_topic_id
        }}，在「专题训练」中查看或管理；归档的个人副本不会自动恢复。
      </p>
      <template v-else
        ><label class="checkbox"
          ><input
            v-model="importConsent"
            type="checkbox"
            :disabled="
              pending || disabled || team.archived || selected.archived
            "
          />我同意创建独立个人专题，并在本人题库创建或复用以上题目；不共享我的进度</label
        ><button
          :disabled="
            pending ||
            disabled ||
            !importConsent ||
            team.archived ||
            selected.archived
          "
          @click="importTopic"
        >
          导入为我的专题
        </button></template
      >
      <button
        v-if="team.role !== 'member'"
        class="secondary"
        :disabled="pending || disabled"
        @click="archive"
      >
        {{ selected.archived ? "恢复共享专题" : "归档共享专题" }}
      </button>
    </section>
    <div class="shared-actions">
      <span>第{{ page }}页 · 共{{ total }}个共享专题</span
      ><button
        class="secondary"
        :disabled="pending || disabled || page <= 1"
        @click="
          page--;
          load();
        "
      >
        上一页共享专题</button
      ><button
        class="secondary"
        :disabled="pending || disabled || page * 20 >= total"
        @click="
          page++;
          load();
        "
      >
        下一页共享专题
      </button>
    </div>
  </details>
</template>
<style scoped>
.shared-topics {
  border-top: 1px solid var(--line);
  padding-top: 1.25rem;
  margin-block: 1.5rem;
}
summary {
  font-weight: 700;
  cursor: pointer;
}
.publish-topic {
  margin-block: 1.25rem;
  max-width: 70ch;
}
.shared-actions {
  display: flex;
  gap: 0.75rem;
  align-items: end;
  flex-wrap: wrap;
  margin-block: 1rem;
}
.shared-actions label {
  margin: 0;
  min-width: 0;
}
.shared-list {
  list-style: none;
  padding: 0;
}
.shared-list > li {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding-block: 1rem;
  border-top: 1px solid var(--line);
  overflow-wrap: anywhere;
}
.shared-list button {
  flex-shrink: 0;
  align-self: start;
}
.shared-preview {
  border-top: 1px solid var(--line);
  padding-top: 1rem;
  margin-block: 1rem;
  overflow-wrap: anywhere;
}
.shared-preview ol {
  max-height: 28rem;
  overflow: auto;
  padding-left: 1.5rem;
}
.shared-preview li {
  padding-block: 0.5rem;
}
.shared-text {
  white-space: pre-wrap;
  max-width: 70ch;
}
h4 {
  margin: 0 0 0.5rem;
}
@media (max-width: 600px) {
  .shared-list > li {
    flex-wrap: wrap;
  }
  .shared-actions label {
    flex: 1 1 130px;
  }
}
</style>
