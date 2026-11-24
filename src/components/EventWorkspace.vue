<script setup lang="ts">
import { onUnmounted, ref, watch } from "vue";
import { request } from "../api/client";
type Context = {
  event: {
    id: number;
    title: string;
    platform: string;
    contest_ref: string;
    starts_at: number;
    ends_at: number;
    notes: string;
    version: number;
    archived: boolean;
  };
  review: {
    id: number;
    title: string;
    archived: boolean;
    event_changed: boolean;
  } | null;
  problems: {
    problem_id: number;
    key: string;
    title: string;
    attempt_count: number;
    verdicts: { AC: number };
    manual_count: number;
    codeforces_count: number;
  }[];
  total: number;
  page: number;
  can_create: boolean;
};
const props = defineProps<{ eventId: number }>();
const emit = defineEmits<{ busy: [boolean] }>();
const data = ref<Context | null>(null),
  busy = ref(false),
  error = ref(""),
  consent = ref(false),
  selected = ref<number[]>([]),
  page = ref(1);
let alive = true;
onUnmounted(() => {
  alive = false;
});
function setBusy(value: boolean) {
  busy.value = value;
  emit("busy", value);
}
function time(value: number) {
  return new Date((value + 8 * 3600) * 1000)
    .toISOString()
    .slice(0, 19)
    .replace("T", " ");
}
async function load(reset = false) {
  if (busy.value) return;
  if (reset) {
    page.value = 1;
    selected.value = [];
  }
  data.value = null;
  error.value = "";
  consent.value = false;
  setBusy(true);
  try {
    const result = (
      await request<Context>(
        `/contest-events/${props.eventId}/workspace?page=${page.value}`,
      )
    ).data;
    if (alive) data.value = result;
  } catch (e) {
    if (alive) error.value = (e as Error).message;
  } finally {
    if (alive) setBusy(false);
  }
}
function choose(id: number, event: Event) {
  consent.value = false;
  const checked = (event.target as HTMLInputElement).checked;
  selected.value = checked
    ? [...selected.value, id]
    : selected.value.filter((x) => x !== id);
}
async function create() {
  if (!data.value || busy.value || !consent.value || !data.value.can_create)
    return;
  const version = data.value.event.version;
  error.value = "";
  consent.value = false;
  setBusy(true);
  try {
    await request(`/contest-events/${props.eventId}/review`, "POST", {
      version,
      consent: true,
      problem_ids: selected.value,
    });
    if (alive) {
      setBusy(false);
      await load(true);
    }
  } catch (e) {
    if (alive) {
      data.value = null;
      error.value =
        (e as Error).message +
        "；选择保留。请先重读详情确认是否已创建，再决定重试。";
    }
  } finally {
    if (alive) setBusy(false);
  }
}
watch(
  () => props.eventId,
  () => load(true),
  { immediate: true },
);
</script>
<template>
  <section
    class="event-workspace"
    aria-label="日程详情与复盘"
    :aria-busy="busy"
  >
    <h3>日程详情与复盘</h3>
    <p class="muted">
      读取服务器已保存的日程；上方未保存编辑不参与。记录按本人、同平台和北京时间时段筛选，不证明属于官方题单或实际参赛。
    </p>
    <button class="button secondary" :disabled="busy" @click="load(true)">
      重读详情与记录
    </button>
    <p v-if="busy" role="status">正在读取或创建…</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <template v-if="data">
      <h4>{{ data.event.title }}</h4>
      <p>
        {{ data.event.platform }} ·
        {{ data.event.contest_ref || "无赛事标识" }} · 版本
        {{ data.event.version }}{{ data.event.archived ? " · 已归档" : "" }}
      </p>
      <p>
        {{ time(data.event.starts_at) }} 至
        {{ time(data.event.ends_at) }}（不含结束秒）
      </p>
      <p class="notes">{{ data.event.notes || "无日程备注" }}</p>
      <div v-if="data.review">
        <p>
          已关联私人复盘：{{ data.review.title
          }}{{
            data.review.archived ? "（已归档）" : ""
          }}。重复点击不会新建另一篇。
        </p>
        <p v-if="data.review.event_changed" class="muted">
          日程已修改；复盘保留创建时的日程副本，不会自动覆盖正文或题目。
        </p>
        <RouterLink
          class="button"
          :to="`/workspace/training?panel=reviews&review=${data.review.id}`"
          >打开关联复盘</RouterLink
        >
      </div>
      <h4>本人时段记录 · {{ data.total }} 题</h4>
      <p class="muted">
        每页20题，最多跨页选20题写入新复盘。结束后可明确创建；没有记录也可创建空题目复盘，再到编辑器补充。手工记录与官方同步来源分别保留。
      </p>
      <p v-if="!data.problems.length">
        本页没有同平台时段记录，可核对日期、平台或先记录训练事实。
      </p>
      <ul class="record-list">
        <li v-for="p in data.problems" :key="p.problem_id">
          <label
            ><input
              type="checkbox"
              :aria-label="`选择题目 ${p.key}`"
              :checked="selected.includes(p.problem_id)"
              :disabled="
                busy ||
                !data.can_create ||
                (!selected.includes(p.problem_id) && selected.length >= 20)
              "
              @change="choose(p.problem_id, $event)"
            />
            {{ p.key }} · {{ p.title }}</label
          >
          <p>
            {{ p.attempt_count }} 条提交 · AC {{ p.verdicts.AC }} · 手工
            {{ p.manual_count }} / CF同步 {{ p.codeforces_count }}
          </p>
        </li>
      </ul>
      <div class="actions">
        <button
          class="button secondary"
          :disabled="busy || page <= 1"
          @click="
            page--;
            load();
          "
        >
          上一页记录</button
        ><span>第 {{ page }} 页 · 已选 {{ selected.length }}/20</span
        ><button
          class="button secondary"
          :disabled="busy || page * 20 >= data.total"
          @click="
            page++;
            load();
          "
        >
          下一页记录
        </button>
      </div>
      <template v-if="!data.review">
        <p v-if="!data.can_create" class="muted">
          仅未归档且时段已结束的日程可创建复盘；请核对已保存状态后重读。
        </p>
        <label
          ><input
            v-model="consent"
            type="checkbox"
            :disabled="busy || !data.can_create"
          />
          确认以已保存日程和所选题目创建一篇私人复盘，不生成成绩或提交。</label
        >
        <button
          class="button"
          :disabled="busy || !data.can_create || !consent"
          @click="create"
        >
          从日程创建复盘
        </button>
      </template>
    </template>
  </section>
</template>
<style scoped>
.event-workspace {
  border-top: 1px solid var(--line);
  margin-top: 24px;
  padding-top: 20px;
  overflow-wrap: anywhere;
}
.muted,
.notes {
  max-width: 75ch;
}
.notes {
  white-space: pre-wrap;
}
.record-list {
  list-style: none;
  padding: 0;
}
.record-list li {
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
}
.record-list p {
  margin: 6px 0 0 24px;
}
input[type="checkbox"] {
  width: auto;
  margin-right: 6px;
}
label {
  display: block;
  margin: 16px 0;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  margin: 18px 0;
}
h4 {
  margin-top: 24px;
}
</style>
