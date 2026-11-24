<script setup lang="ts">
import { onUnmounted, ref, watch } from "vue";
import {
  request,
  type TopicDetail,
  type TopicRound,
  type RoundDetail,
  type RoundListMeta,
} from "../api/client";
const props = defineProps<{ topic: TopicDetail; disabled?: boolean }>();
const emit = defineEmits<{
  busy: [value: boolean];
  updated: [topic: TopicDetail];
}>();
const rows = ref<TopicRound[]>([]),
  selected = ref<RoundDetail | null>(null),
  status = ref("all"),
  page = ref(1),
  total = ref(0);
const activeId = ref<number | null>(null);
const pending = ref(false),
  error = ref(""),
  message = ref(""),
  startConsent = ref(false),
  closeConsent = ref(false),
  loaded = ref(false);
let disposed = false,
  initialRequested = false;
const initialQueued = ref(false);
onUnmounted(() => {
  disposed = true;
  emit("busy", false);
});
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
function toggle(e: Event) {
  if (e.target !== e.currentTarget || initialRequested) return;
  initialQueued.value = (e.target as HTMLDetailsElement).open;
  if (initialQueued.value && !props.disabled) {
    initialQueued.value = false;
    initialRequested = true;
    load();
  }
}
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
      error.value = `${(e as Error).message}；${reading ? "旧轮次列表/详情已清空，可重新读取。" : "确认选择保留；请刷新核对结果，写入不会自动重试。"}`;
  } finally {
    if (!disposed) busy(false);
  }
}
async function load() {
  await run(async () => {
    rows.value = [];
    selected.value = null;
    total.value = 0;
    closeConsent.value = false;
    const topic = await request<TopicDetail>(
      `/training-topics/${props.topic.id}`,
    );
    if (disposed) return;
    emit("updated", topic.data);
    const r = await request<TopicRound[], RoundListMeta>(
      `/training-topics/${props.topic.id}/rounds?status=${status.value}&page=${page.value}`,
    );
    if (!disposed) {
      rows.value = r.data;
      total.value = r.meta!.total;
      activeId.value = r.meta!.active_round_id;
      loaded.value = true;
    }
  }, true);
}
async function read(id: number) {
  await run(async () => {
    selected.value = null;
    closeConsent.value = false;
    const r = await request<RoundDetail>(
      `/training-topics/${props.topic.id}/rounds/${id}`,
    );
    if (!disposed) {
      selected.value = r.data;
      rows.value = rows.value.map((x) => (x.id === id ? r.data : x));
    }
  }, true);
}
async function start() {
  if (!startConsent.value) return;
  let id = 0;
  await run(async () => {
    const r = await request<RoundDetail>(
      `/training-topics/${props.topic.id}/rounds`,
      "POST",
      { topic_version: props.topic.version, consent: true },
    );
    if (!disposed) {
      id = r.data.id;
      startConsent.value = false;
      status.value = "all";
      page.value = 1;
    }
  });
  if (id && !disposed) {
    await load();
    await read(id);
    if (!disposed) message.value = "新轮次已开始，已有AC不计入本轮重练。";
  }
}
async function close(action: "finish" | "cancel") {
  const row = selected.value;
  if (!row || !closeConsent.value) return;
  let ok = false;
  await run(async () => {
    await request(
      `/training-topics/${props.topic.id}/rounds/${row.id}/close`,
      "POST",
      { version: row.version, action, consent: true },
    );
    ok = true;
  });
  if (ok && !disposed) {
    await load();
    await read(row.id);
    if (!disposed)
      message.value =
        "本轮已关闭并保存当时结果，累计成绩与训练计划保持原规则。";
  }
}
const labels: Record<string, string> = {
  active: "进行中",
  finished: "已结束",
  cancelled: "已取消",
};
const time = (value: number | null) =>
  value
    ? new Date(value * 1000).toLocaleString("zh-CN", {
        timeZone: "Asia/Shanghai",
        hour12: false,
      })
    : "尚未关闭";
</script>
<template>
  <details class="topic-rounds" @toggle="toggle">
    <summary>多轮训练与重练历史</summary>
    <p class="muted">
      以已保存的专题题目开始新轮，未保存的编辑不计入。已有AC不算本轮重练；仅统计本轮开始后新记录且提交时间在本轮内的记录，延迟导入的更早提交不计。累计成绩不重置，轮次与团队共享无关。
    </p>
    <p class="muted">
      每个专题最多20轮、每人最多100轮（均含结束/取消），同一专题同时仅1轮进行中。结束或取消会保存当时结果，后续提交或重判不回写该快照；结束不表示全部通过。
    </p>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="message" role="status">{{ message }}</p>
    <p v-if="pending" role="status">正在读取或保存训练轮次…</p>
    <label class="checkbox"
      ><input
        v-model="startConsent"
        type="checkbox"
        :disabled="
          pending || disabled || topic.archived || !topic.problems.length
        "
      />我确认使用已保存的题目开始新轮，已有AC不计入本轮</label
    >
    <button
      :disabled="
        pending ||
        disabled ||
        !startConsent ||
        topic.archived ||
        !topic.problems.length ||
        rows.some((r) => r.status === 'active')
      "
      @click="start"
    >
      开始新轮训练
    </button>
    <div class="round-actions">
      <label
        >轮次范围<select
          v-model="status"
          aria-label="轮次范围"
          :disabled="pending || disabled"
          @change="
            page = 1;
            load();
          "
        >
          <option value="all">全部</option>
          <option value="active">进行中</option>
          <option value="closed">已关闭</option>
        </select></label
      ><button class="secondary" :disabled="pending || disabled" @click="load">
        刷新专题与轮次
      </button>
    </div>
    <p v-if="loaded && !pending && !rows.length && !error" class="muted">
      当前范围暂无训练轮次。
    </p>
    <ul class="round-list">
      <li v-for="r in rows" :key="r.id">
        <span
          >第{{ r.sequence }}轮 · {{ labels[r.status] }} · 本轮AC
          {{ r.solved_problems }} / {{ r.total_problems }} ·
          {{ r.attempt_count }}次提交</span
        ><button
          class="secondary"
          :disabled="pending || disabled"
          :aria-label="`查看轮次（${r.id}）`"
          @click="read(r.id)"
        >
          查看本轮
        </button>
      </li>
    </ul>
    <section v-if="selected" aria-label="轮次详情" class="round-detail">
      <h4>{{ selected.title }} · 第{{ selected.sequence }}轮</h4>
      <p>
        {{ labels[selected.status] }} · 本轮AC {{ selected.solved_problems }} /
        {{ selected.total_problems }} · {{ selected.attempt_count }}次提交
      </p>
      <p>
        开始（北京时间）：{{ time(selected.started_at) }} · 关闭：{{
          time(selected.closed_at)
        }}
      </p>
      <p class="round-text">{{ selected.description || "尚未填写专题说明" }}</p>
      <p class="muted">
        {{
          selected.status === "active"
            ? "进行中结果按当前记录读取，请刷新查看新提交。"
            : "以下为关闭时保存的结果，不因后续提交、重判或专题编辑而重算。"
        }}
      </p>
      <ol>
        <li v-for="p in selected.problems" :key="p.position">
          <strong
            >{{ p.platform }} · {{ p.original_id }} · {{ p.title }}</strong
          >
          <p>
            {{ p.solved ? "本轮已AC" : "本轮尚无AC" }} ·
            {{ p.attempt_count }}次提交<span v-if="p.unavailable">
              · 原题已移除</span
            >
          </p>
          <p v-if="p.solved">
            本轮首次AC：{{ time(p.first_ac_at) }} · 来源：{{
              p.first_ac_source === "manual" ? "手工记录" : p.first_ac_source
            }}
          </p>
          <p class="round-text">{{ p.notes || "尚未填写逐题说明" }}</p>
        </li>
      </ol>
      <template v-if="selected.status === 'active'"
        ><label class="checkbox"
          ><input
            v-model="closeConsent"
            type="checkbox"
            :disabled="pending || disabled"
          />我确认关闭本轮，保存当前结果后不可恢复为进行中</label
        >
        <div class="round-actions">
          <button
            :disabled="pending || disabled || !closeConsent"
            @click="close('finish')"
          >
            结束本轮</button
          ><button
            class="secondary"
            :disabled="pending || disabled || !closeConsent"
            @click="close('cancel')"
          >
            取消本轮并保留记录
          </button>
        </div></template
      >
    </section>
    <div class="round-actions">
      <span>第{{ page }}页 · 共{{ total }}轮</span
      ><button
        class="secondary"
        :disabled="pending || disabled || page <= 1"
        @click="
          page--;
          load();
        "
      >
        上一页轮次</button
      ><button
        class="secondary"
        :disabled="pending || disabled || page * 20 >= total"
        @click="
          page++;
          load();
        "
      >
        下一页轮次
      </button>
    </div>
  </details>
</template>
<style scoped>
.topic-rounds {
  border-top: 1px solid var(--line);
  margin-block: 1.5rem;
  padding-top: 1.25rem;
}
summary {
  font-weight: 700;
  cursor: pointer;
}
.round-actions {
  display: flex;
  align-items: end;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-block: 1rem;
}
.round-actions label {
  margin: 0;
}
.round-list {
  list-style: none;
  padding: 0;
}
.round-list > li {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  border-top: 1px solid var(--line);
  padding-block: 1rem;
  overflow-wrap: anywhere;
}
.round-list button {
  flex-shrink: 0;
  align-self: start;
}
.round-detail {
  border-top: 1px solid var(--line);
  padding-top: 1rem;
  overflow-wrap: anywhere;
}
.round-detail ol {
  max-height: 30rem;
  overflow: auto;
  padding-left: 1.5rem;
}
.round-detail li {
  padding-block: 0.75rem;
}
.round-text {
  white-space: pre-wrap;
  max-width: 70ch;
}
h4 {
  margin: 0 0 0.5rem;
}
@media (max-width: 600px) {
  .round-list > li {
    flex-wrap: wrap;
  }
}
</style>
