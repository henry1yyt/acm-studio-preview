<script setup lang="ts">
import type { Daily } from "./DailyProblem.types";
import SolutionContent from "./SolutionContent.vue";
import { ref } from "vue";
import DailyProgressBadge from "./DailyProgressBadge.vue";
defineProps<{
  day: string;
  today?: string;
  row: Daily | null;
  busy: boolean;
  progressState?: Daily["my_state"];
}>();
const solutionTarget = ref<HTMLElement | null>(null);
function readSolution() {
  solutionTarget.value?.focus({ preventScroll: true });
  solutionTarget.value?.scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
    block: "start",
  });
}
defineEmits<{ history: [] }>();
function stamp(value: number) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    dateStyle: "medium",
    timeStyle: "short",
    hour12: false,
  }).format(value * 1000);
}
</script>

<template>
  <article
    class="panel daily-reader"
    aria-label="每日一题内容"
    :aria-busy="busy"
  >
    <div class="reader-meta">
      <span>{{ day || "正在读取日期" }}</span
      ><span v-if="day === today" class="reader-today">今日练习</span
      ><span v-else>历史练习</span>
      <span v-if="row && !busy" class="reader-personal-state">
        我的状态 <DailyProgressBadge :state="progressState" />
      </span>
    </div>
    <template v-if="row && !busy">
      <h2>{{ row.title }}</h2>
      <div class="reader-question-actions">
        <a
          v-if="row.problem_url"
          class="button reader-origin"
          :href="row.problem_url"
          target="_blank"
          rel="noopener noreferrer"
          >前往原题
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M5 15 15 5M5 5h10v10" /></svg
        ></a>
        <button
          v-if="row.solution_state === 'available'"
          type="button"
          class="secondary"
          @click="readSolution"
        >
          阅读题解
        </button>
      </div>
      <section v-if="row.problem_text" class="reader-statement">
        <h3>题目说明</h3>
        <SolutionContent
          :text="row.problem_text"
          rich
          aria-label="题目说明正文"
        />
      </section>
      <section
        ref="solutionTarget"
        class="reader-solution"
        tabindex="-1"
        aria-label="每日题解"
      >
        <div class="reader-solution-heading">
          <h3>题解</h3>
          <span
            v-if="row.solution_state === 'available'"
            class="reader-published"
            >已公布</span
          >
        </div>
        <SolutionContent
          v-if="row.solution_state === 'available'"
          :text="row.solution || ''"
          rich
          aria-label="已公布题解"
        />
        <div
          v-else-if="row.solution_state === 'locked'"
          class="reader-locked"
          role="status"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5zM12 14v3" />
          </svg>
          <div>
            <strong>先独立思考，题解到时开放</strong>
            <p>题解将在北京时间 {{ stamp(row.solution_release_at) }} 公布。</p>
            <button class="secondary" @click="$emit('history')">
              看看历史题解
            </button>
          </div>
        </div>
        <p v-else class="muted">已到公布时间，管理员尚未补充题解。</p>
      </section>
    </template>
    <div v-else class="reader-empty">
      <h2>{{ busy ? "正在读取每日一题…" : "这一天尚未公布每日一题" }}</h2>
      <p class="muted">
        {{ busy ? "请稍候。" : "可以打开历史日历，接着练习之前的题目。" }}
      </p>
      <button v-if="!busy" class="secondary" @click="$emit('history')">
        查看历史每日一题
      </button>
    </div>
  </article>
</template>

<style scoped>
.daily-reader {
  padding: clamp(24px, 4vw, 44px);
}
.reader-meta,
.reader-solution-heading {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.reader-meta {
  font-size: 13px;
  color: var(--muted);
}
.reader-personal-state {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.reader-question-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.reader-today,
.reader-published {
  color: #176339;
  background: #e8f5ea;
  padding: 3px 8px;
  border-radius: 5px;
  font-size: 12px;
}
.daily-reader h2 {
  margin: 16px 0 24px;
  font-size: clamp(23px, 2.2vw, 30px);
  line-height: 1.5;
  overflow-wrap: anywhere;
  text-wrap: balance;
}
.reader-origin {
  display: inline-flex;
  align-items: center;
  gap: 14px;
  text-decoration: none;
}
.reader-origin svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
}
.reader-statement {
  margin-top: 32px;
}
.daily-reader h3 {
  font-size: 17px;
  margin: 0 0 14px;
}
.reader-solution {
  scroll-margin-top: 24px;
  border-top: 1px solid var(--line);
  margin-top: 36px;
  padding-top: 28px;
}
.reader-solution-heading {
  margin-bottom: 16px;
}
.reader-solution-heading h3 {
  margin: 0;
}
.reader-locked {
  display: flex;
  gap: 14px;
  padding: 22px;
  border-radius: 10px;
  background: var(--surface-muted);
}
.reader-locked > svg {
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  fill: none;
  stroke: var(--navy);
  stroke-width: 1.6;
}
.reader-locked p {
  color: var(--muted);
  margin: 8px 0 18px;
  line-height: 1.8;
}
.reader-empty {
  padding: 20px 0;
}
@media (max-width: 480px) {
  .reader-personal-state {
    margin-left: 0;
  }
  .reader-locked {
    padding: 16px;
  }
  .reader-locked > svg {
    display: none;
  }
}
</style>
