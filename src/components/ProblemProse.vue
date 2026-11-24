<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { renderProblemText } from "../utils/problemRichText";
import "katex/dist/katex.min.css";
const props = defineProps<{ text: string }>();
const rendered = computed(() => renderProblemText(props.text));
const prose = ref<HTMLElement | null>(null);
let observer: ResizeObserver | undefined,
  frame = 0,
  alive = true;
function fitMath() {
  const root = prose.value;
  if (!root || !root.clientWidth) return;
  const formulas = Array.from(root.querySelectorAll<HTMLElement>(".katex"));
  // Reset before measuring so a wider viewport restores the normal type size.
  for (const math of formulas) math.style.fontSize = "";
  const sizes = formulas.map((math) => {
    const block = math.closest<HTMLElement>("p,li,td,th,blockquote");
    const available = Math.min(
      root.clientWidth,
      block?.clientWidth || root.clientWidth,
    );
    // KaTeX's bases are indivisible (fractions/matrices); operator breaks stay
    // natural. Only shrink a base that otherwise extends beyond the reading area.
    const largest = Math.max(
      0,
      ...Array.from(
        math.querySelectorAll(":scope > .katex-html > .katex-base"),
        (e) => e.getBoundingClientRect().width,
      ),
    );
    return { math, ratio: largest > available ? available / (largest + 1) : 1 };
  });
  for (const { math, ratio } of sizes)
    if (ratio < 1) math.style.fontSize = `${1.08 * ratio}em`;
}
function scheduleFit() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    if (alive) fitMath();
  });
}
watch(rendered, async () => {
  await nextTick();
  if (alive) scheduleFit();
});
onMounted(() => {
  let width = -1;
  observer = new ResizeObserver(([entry]) => {
    const next = entry?.contentRect.width || 0;
    if (next !== width) {
      width = next;
      scheduleFit();
    }
  });
  if (prose.value) observer.observe(prose.value);
  document.fonts.ready.then(() => {
    if (alive) scheduleFit();
  });
  scheduleFit();
});
onUnmounted(() => {
  alive = false;
  observer?.disconnect();
  cancelAnimationFrame(frame);
});
</script>

<template>
  <div class="problem-prose">
    <div ref="prose" class="problem-rich-text" v-html="rendered.html"></div>
    <p v-if="rendered.mathErrors" class="muted math-fallback" role="status">
      部分公式暂无法排版，已保留原文，可前往原题查看。
    </p>
  </div>
</template>

<style scoped>
.problem-prose {
  min-width: 0;
  max-width: 74ch;
  line-height: 1.9;
  overflow-wrap: anywhere;
}
.problem-rich-text {
  min-width: 0;
}
.problem-rich-text :deep(> :first-child) {
  margin-top: 0;
}
.problem-rich-text :deep(> :last-child) {
  margin-bottom: 0;
}
.problem-rich-text :deep(p) {
  margin: 0 0 1em;
}
.problem-rich-text :deep(h1),
.problem-rich-text :deep(h2),
.problem-rich-text :deep(h3),
.problem-rich-text :deep(h4),
.problem-rich-text :deep(h5),
.problem-rich-text :deep(h6) {
  font-family: inherit;
  font-size: 1.08em;
  font-weight: 650;
  line-height: 1.5;
  margin: 1.8em 0 0.65em;
}
.problem-rich-text :deep(pre) {
  max-width: 100%;
  overflow: auto;
  white-space: pre;
  padding: 14px;
  background: var(--surface-muted);
  border-radius: 8px;
  line-height: 1.6;
}
.problem-rich-text :deep(code) {
  font-family: Consolas, monospace;
  font-size: 0.93em;
}
.problem-rich-text :deep(blockquote) {
  margin: 1em 0;
  padding: 0 1em;
  border-inline-start: 1px solid var(--line);
}
.problem-rich-text :deep(table) {
  display: block;
  max-width: 100%;
  overflow-x: auto;
  border-collapse: collapse;
}
.problem-rich-text :deep(th),
.problem-rich-text :deep(td) {
  border: 1px solid var(--line);
  padding: 8px 12px;
}
.problem-rich-text :deep(.katex) {
  font-size: 1.08em;
  white-space: normal;
}
.problem-rich-text :deep(.katex-display) {
  max-width: 100%;
  overflow: visible;
  padding: 4px 0;
}
.problem-rich-text :deep(.katex:not(.katex-display .katex)) {
  overflow: visible;
}
.problem-rich-text :deep(.katex-display > .katex) {
  white-space: normal;
}
.math-fallback {
  margin: 12px 0 0;
  font-size: 13px;
}
</style>
