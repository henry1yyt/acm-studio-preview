<script setup lang="ts">
import { computed, onUnmounted, ref } from "vue";
import { request, type Problem, type ReviewProblem } from "../api/client";
import ProblemImportInput from "./ProblemImportInput.vue";
import type { ProblemImportEntry } from "../utils/problemImport";
const props = withDefaults(
  defineProps<{
    disabled?: boolean;
    maxCount?: number;
    notesLabel?: string;
    contextLabel?: string;
    allowImport?: boolean;
  }>(),
  {
    disabled: false,
    maxCount: 20,
    notesLabel: "逐题反思",
    contextLabel: "复盘",
  },
);
const emit = defineEmits<{ busy: [value: boolean]; error: [value: string] }>();
const links = defineModel<ReviewProblem[]>({ required: true });
const choices = ref<Problem[]>([]),
  problemQuery = ref(""),
  problemPage = ref(1),
  problemTotal = ref(0),
  searched = ref(false),
  pending = ref(false);
const busy = computed(() => props.disabled || pending.value);
const source = ref("library"),
  notice = ref("");
let nextDraftId = -1;
function importEntries(entries: ProblemImportEntry[]) {
  if (busy.value) return;
  const seen = new Set(
    links.value.map(
      (p) =>
        p.platform +
        ":" +
        p.key.replace(new RegExp("^" + p.platform + ":"), ""),
    ),
  );
  const fresh = entries.filter(
    (p) => !seen.has(p.platform + ":" + p.original_id),
  );
  if (links.value.length + fresh.length > props.maxCount) {
    emit("error", `最多关联${props.maxCount}题，请减少本次导入数量`);
    return;
  }
  links.value.push(
    ...fresh.map((p) => ({
      problem_id: nextDraftId--,
      platform: p.platform,
      key: p.original_id,
      title: p.title,
      notes: p.notes,
    })),
  );
  notice.value = `已加入${fresh.length}题，跳过${entries.length - fresh.length}项重复；保存后生效。`;
}
let disposed = false;
onUnmounted(() => {
  disposed = true;
});
async function findProblems(page = 1) {
  if (busy.value) return;
  pending.value = true;
  emit("busy", true);
  emit("error", "");
  choices.value = [];
  searched.value = false;
  problemPage.value = page;
  problemTotal.value = 0;
  try {
    const result = await request<Problem[]>(
      `/problems?${new URLSearchParams({ q: problemQuery.value, page: String(page), size: "10" })}`,
    );
    if (disposed) return;
    choices.value = result.data;
    problemTotal.value = result.meta!.total;
    searched.value = true;
  } catch (e) {
    if (!disposed)
      emit(
        "error",
        `${(e as Error).message}；${props.contextLabel}草稿保留，可重新查找题目。`,
      );
  } finally {
    if (!disposed) {
      pending.value = false;
      emit("busy", false);
    }
  }
}
function isLinked(p: Problem) {
  return links.value.some(
    (x) =>
      x.problem_id === p.id ||
      (x.platform === p.platform &&
        x.key.replace(new RegExp("^" + p.platform + ":"), "") ===
          p.original_id),
  );
}
function addProblem(p: Problem) {
  if (links.value.length >= props.maxCount || isLinked(p)) return;
  links.value.push({
    problem_id: p.id,
    platform: p.platform,
    key: p.original_id,
    title: p.title,
    notes: "",
  });
}
</script>
<template>
  <section class="review-problems" aria-label="关联题目">
    <h3>
      关联题目
      <span class="linked-count">{{ links.length }} / {{ maxCount }}题</span>
    </h3>
    <p class="muted">
      从个人题库选择，最多{{ maxCount }}题，每题{{
        notesLabel
      }}最多1000字。移除关联不删除原题，也不改变成绩或计划。
    </p>
    <div
      v-if="allowImport"
      class="link-source"
      role="group"
      aria-label="关联题目来源"
    >
      <button
        type="button"
        class="secondary"
        :aria-pressed="source === 'library'"
        :disabled="busy"
        @click="source = 'library'"
      >
        从题库选择</button
      ><button
        type="button"
        class="secondary"
        :aria-pressed="source === 'import'"
        :disabled="busy"
        @click="source = 'import'"
      >
        批量导入
      </button>
    </div>
    <ProblemImportInput
      v-if="allowImport && source === 'import'"
      :max-count="maxCount"
      :disabled="busy"
      @add="importEntries"
    />
    <div v-else class="library-picker">
      <label
        >查找个人题目<input
          v-model="problemQuery"
          aria-label="查找个人题目"
          maxlength="100"
          :disabled="busy"
          @keydown.enter.prevent="findProblems()"
      /></label>
      <button
        type="button"
        class="secondary"
        :disabled="busy"
        @click="findProblems()"
      >
        查找题目
      </button>
      <ul class="problem-choices">
        <li v-for="p in choices" :key="p.id">
          <span>{{ p.platform }} · {{ p.original_id }} · {{ p.title }}</span>
          <button
            type="button"
            class="secondary"
            :aria-label="`关联题目（${p.id}）`"
            :disabled="busy || links.length >= maxCount || isLinked(p)"
            @click="addProblem(p)"
          >
            {{ isLinked(p) ? "已关联" : "关联此题" }}
          </button>
        </li>
      </ul>
      <p v-if="searched && !choices.length" class="muted">
        没有匹配题目。可先到个人题库添加，再回到此处查找。
      </p>
      <div v-if="searched && problemTotal > 10" class="pagination">
        <span>题库第{{ problemPage }}页 · 共{{ problemTotal }}题</span>
        <button
          type="button"
          class="secondary"
          :disabled="busy || problemPage <= 1"
          @click="findProblems(problemPage - 1)"
        >
          上一页题目
        </button>
        <button
          type="button"
          class="secondary"
          :disabled="busy || problemPage * 10 >= problemTotal"
          @click="findProblems(problemPage + 1)"
        >
          下一页题目
        </button>
      </div>
    </div>
    <p v-if="notice" class="muted" role="status">{{ notice }}</p>
    <p v-if="!links.length" class="muted">
      尚未关联题目，可以先保存，再继续整理题目。
    </p>
    <div v-for="(p, i) in links" :key="p.problem_id" class="linked-problem">
      <h4>{{ p.platform }} · {{ p.key }} · {{ p.title }}</h4>
      <component :is="allowImport ? 'details' : 'div'"
        ><summary v-if="allowImport">编辑{{ notesLabel }}</summary>
        <label
          >{{ notesLabel
          }}<textarea
            v-model="p.notes"
            :aria-label="`${notesLabel}（${p.problem_id}）`"
            maxlength="1000"
            rows="2"
            :disabled="busy"
          ></textarea>
        </label>
      </component>
      <button
        type="button"
        class="secondary"
        :disabled="busy"
        :aria-label="`移除关联（${p.problem_id}）`"
        @click="links.splice(i, 1)"
      >
        移除关联
      </button>
    </div>
  </section>
</template>
<style scoped>
.review-problems {
  margin: 0;
  overflow-wrap: anywhere;
}
.review-problems h3 {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
  margin: 0 0 12px;
  font-size: 18px;
}
.linked-count {
  font:
    400 13px "Segoe UI",
    "Microsoft YaHei",
    sans-serif;
  color: var(--muted);
}
.review-problems > p {
  font-size: 12px;
  color: var(--muted);
  line-height: 1.7;
}
.link-source {
  display: flex;
  gap: 8px;
  margin: 12px 0;
}
.link-source button[aria-pressed="true"] {
  background: var(--ink);
  color: var(--surface);
}
.linked-problem {
  position: relative;
  padding-right: 96px;
}
.linked-problem h4 {
  font:
    600 13px "Segoe UI",
    "Microsoft YaHei",
    sans-serif;
  margin: 10px 0;
}
.linked-problem > button {
  position: absolute;
  right: 0;
  top: 8px;
  padding: 8px 10px;
  min-height: 36px;
}
.linked-problem summary {
  font-size: 13px;
  cursor: pointer;
  padding: 6px 0;
}
.library-picker input {
  width: 100%;
}
.problem-choices {
  list-style: none;
  padding: 0;
}
.problem-choices li {
  display: flex;
  gap: 1rem;
  align-items: center;
  justify-content: space-between;
  padding-block: 0.5rem;
}
.problem-choices button {
  flex-shrink: 0;
}
.linked-problem {
  border-top: 1px solid var(--line);
  margin-top: 1rem;
  padding-top: 0.5rem;
}
textarea {
  width: 100%;
  resize: vertical;
}
.pagination {
  flex-wrap: wrap;
}
</style>
