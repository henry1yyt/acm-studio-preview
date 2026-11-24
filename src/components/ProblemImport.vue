<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from "vue";
import { request } from "../api/client";
const emit = defineEmits<{ imported: [] }>();
type Preview = {
  contest_id: number;
  snapshot: string;
  fetched_at: number;
  expires_at: number;
  contest?: {
    name: string;
    type: string;
    phase: string;
    starts_at: number | null;
    ends_at: number | null;
  };
  problems: {
    index: string;
    original_id: string;
    title: string;
    difficulty: number | null;
    tags: string;
  }[];
};
const mode = ref("catalog"),
  contest = ref(""),
  selected = ref<string[]>([]),
  consent = ref(false),
  busy = ref(false);
const preview = ref<Preview | null>(null),
  error = ref(""),
  message = ref("");
const valid = computed(
  () => /^[1-9]\d{0,9}$/.test(contest.value) && Number(contest.value) <= 1e9,
);
let alive = true;
onUnmounted(() => {
  alive = false;
});
function clear() {
  preview.value = null;
  selected.value = [];
  consent.value = false;
  message.value = "";
  error.value = "";
}
watch(contest, clear);
watch(mode, clear);
function endpoint(id: string | number) {
  return `/problem-imports/${mode.value === "contest" ? "codeforces-contest" : "codeforces"}/${id}`;
}
watch(selected, () => {
  consent.value = false;
});
async function read() {
  if (busy.value || !valid.value) return;
  clear();
  busy.value = true;
  try {
    const result = await request<Preview>(endpoint(contest.value));
    if (alive) preview.value = result.data;
  } catch (e) {
    if (alive) error.value = (e as Error).message + "；请核对编号后重新预览。";
  } finally {
    if (alive) busy.value = false;
  }
}
async function save() {
  if (busy.value || !preview.value || !selected.value.length || !consent.value)
    return;
  const data = {
    snapshot: preview.value.snapshot,
    indices: [...selected.value],
    consent: true,
  };
  busy.value = true;
  error.value = "";
  message.value = "";
  consent.value = false;
  try {
    const result = await request<{ created: number; existing: number }>(
      endpoint(preview.value.contest_id),
      "POST",
      data,
    );
    if (!alive) return;
    message.value = `已新增 ${result.data.created} 道，已有 ${result.data.existing} 道保持原样。`;
    emit("imported");
  } catch (e) {
    if (alive) {
      preview.value = null;
      selected.value = [];
      error.value =
        (e as Error).message +
        "；请重新预览。网络中断时先查看题库，重复导入同一题目不会覆盖已有内容。";
    }
  } finally {
    if (alive) busy.value = false;
  }
}
</script>

<template>
  <section
    class="panel cf-import"
    aria-label="Codeforces题库导入"
    :aria-busy="busy"
  >
    <h2>从 Codeforces 导入题目</h2>
    <p v-if="mode === 'catalog'" class="muted">
      按比赛编号查找官方主站题库中已收录的题目，可能不是完整题单。导入后可用于专题或复盘；不会生成提交、通过记录或比赛成绩。
    </p>
    <p v-else class="muted">
      读取已结束公开常规赛的官方题目列表，按官方顺序选题。公开响应超过4MiB或无法匿名读取时请改用主站题库；不会生成提交、AC或比赛成绩，也不会自动绑定复盘。
    </p>
    <form class="import-search" @submit.prevent="read">
      <label
        >题目来源<select v-model="mode" aria-label="题目来源" :disabled="busy">
          <option value="catalog">官方主站题库（可能不完整）</option>
          <option value="contest">官方已结束比赛题单</option>
        </select></label
      >
      <label
        >比赛编号<input
          v-model.trim="contest"
          inputmode="numeric"
          maxlength="10"
          placeholder="例如 1"
          :disabled="busy"
      /></label>
      <button class="secondary" :disabled="busy || !valid">
        {{
          busy
            ? "正在处理…"
            : mode === "contest"
              ? "预览官方题单"
              : "预览官方题库"
        }}
      </button>
    </form>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="message" class="import-result" role="status">{{ message }}</p>
    <template v-if="preview">
      <p v-if="preview.contest" class="contest-name">
        <strong>{{ preview.contest.name }}</strong
        ><br />{{ preview.contest.type }} · {{ preview.contest.phase }} ·
        <a
          :href="`https://codeforces.com/contest/${preview.contest_id}`"
          target="_blank"
          rel="noopener noreferrer"
          >官方比赛页面</a
        >
      </p>
      <p class="muted">
        Codeforces #{{ preview.contest_id }} ·
        {{ preview.contest ? "官方返回" : "已收录" }}
        {{ preview.problems.length }} 道 ·
        {{ preview.contest ? "按官方顺序" : "按题号排序" }} · 北京时间
        {{
          new Date(preview.fetched_at * 1000).toLocaleString("zh-CN", {
            timeZone: "Asia/Shanghai",
          })
        }}
        读取；预览保留5分钟，过期须重读。
      </p>
      <fieldset :disabled="busy" class="import-choices">
        <legend>选择要导入的题目</legend>
        <label
          v-for="problem in preview.problems"
          :key="problem.index"
          class="import-choice"
        >
          <input
            v-model="selected"
            type="checkbox"
            :value="problem.index"
            :aria-label="`选择 ${problem.original_id}`"
          />
          <span
            ><strong>{{ problem.original_id }} · {{ problem.title }}</strong
            ><small
              >难度 {{ problem.difficulty ?? "未提供"
              }}<template v-if="problem.tags">
                · {{ problem.tags }}</template
              ></small
            ></span
          >
        </label>
      </fieldset>
      <label class="import-consent"
        ><input
          v-model="consent"
          type="checkbox"
          :disabled="busy || !selected.length"
        />我确认将所选题目导入个人题库，保留已有题目和笔记</label
      >
      <button
        class="button"
        :disabled="busy || !consent || !selected.length"
        @click="save"
      >
        导入所选 {{ selected.length }} 道题目
      </button>
    </template>
  </section>
</template>

<style scoped>
.cf-import {
  margin-bottom: 24px;
}
.cf-import p {
  max-width: 72ch;
  line-height: 1.7;
  overflow-wrap: anywhere;
}
.import-search {
  display: flex;
  align-items: end;
  flex-wrap: wrap;
  gap: 12px;
  margin: 20px 0;
}
.import-search label {
  display: grid;
  gap: 8px;
  min-width: 0;
  margin-bottom: 0;
}
.import-search select {
  max-width: 100%;
  margin-bottom: 0;
}
.import-search input {
  margin-bottom: 0;
  width: 180px;
  max-width: 100%;
}
.import-choices {
  border: 0;
  padding: 0;
  margin: 20px 0;
  min-width: 0;
}
.import-choice {
  display: flex;
  flex-direction: row;
  align-items: start;
  gap: 12px;
  padding: 14px 0;
  border-bottom: 1px solid var(--line);
}
.import-choice input,
.import-consent input {
  flex: none;
  width: 18px;
  height: 18px;
  margin-top: 3px;
  accent-color: var(--navy);
  margin-bottom: 0;
}
.import-choice span {
  min-width: 0;
  overflow-wrap: anywhere;
}
.import-choice small {
  display: block;
  margin-top: 6px;
  color: var(--muted);
}
.import-consent {
  display: flex;
  flex-direction: row;
  align-items: start;
  gap: 10px;
  margin-bottom: 16px;
  line-height: 1.6;
}
.import-result {
  color: var(--navy);
}
</style>
