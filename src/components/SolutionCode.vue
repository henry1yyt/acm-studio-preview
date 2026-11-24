<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from "vue";
import { highlightCode, codeLanguage } from "../utils/solutionContent";
const props = defineProps<{ code: string; language: string }>();
const theme = ref<"light" | "dark">("dark");
try {
  theme.value =
    localStorage.getItem("acm-solution-code-theme") === "light"
      ? "light"
      : "dark";
} catch {
  /* Storage can be disabled. */
}
const html = computed(() => highlightCode(props.code, props.language));
const label = computed(
  () =>
    ({
      cpp: props.language === "c" ? "C" : "C++",
      python: "Python",
      java: "Java",
      javascript: "JavaScript",
      text: "纯文本",
    })[codeLanguage(props.language)],
);
const lines = computed(() =>
  Math.max(1, props.code.replace(/\r?\n$/, "").split("\n").length),
);
const status = ref("");
let timer: ReturnType<typeof setTimeout> | undefined,
  alive = true;
function setTheme(value: "light" | "dark") {
  theme.value = value;
  try {
    localStorage.setItem("acm-solution-code-theme", value);
  } catch {
    /* Theme still works for this view. */
  }
}
async function copy() {
  const content = props.code;
  clearTimeout(timer);
  try {
    await navigator.clipboard.writeText(content);
    if (alive && content === props.code) status.value = "已复制";
  } catch {
    if (alive && content === props.code)
      status.value = "复制失败，请选中代码手动复制。";
  }
  if (alive)
    timer = setTimeout(() => {
      status.value = "";
    }, 5000);
}
watch(
  () => props.code,
  () => {
    clearTimeout(timer);
    status.value = "";
  },
);
onUnmounted(() => {
  alive = false;
  clearTimeout(timer);
});
</script>

<template>
  <figure class="solution-code" :data-theme="theme" aria-label="题解代码框">
    <figcaption class="code-toolbar">
      <span class="code-language">{{ label }}</span>
      <div class="code-actions">
        <div class="code-theme" role="group" aria-label="代码配色">
          <button
            type="button"
            :aria-pressed="theme === 'light'"
            @click="setTheme('light')"
          >
            亮色
          </button>
          <button
            type="button"
            :aria-pressed="theme === 'dark'"
            @click="setTheme('dark')"
          >
            暗色
          </button>
        </div>
        <button type="button" class="copy-code" @click="copy">
          {{ status === "已复制" ? "已复制" : "复制代码" }}
        </button>
      </div>
    </figcaption>
    <div class="code-body">
      <pre class="code-numbers" aria-hidden="true">{{
        Array.from({ length: lines }, (_, i) => i + 1).join("\n")
      }}</pre>
      <pre
        class="code-source"
        tabindex="0"
        aria-label="题解源代码"
      ><code v-html="html"></code></pre>
    </div>
    <p v-if="status" class="copy-status" role="status">{{ status }}</p>
  </figure>
</template>

<style scoped>
.solution-code {
  --code-bg: #22272f;
  --code-toolbar: #2d333d;
  --code-fg: #e4eaf1;
  --code-muted: #a3b1c2;
  --code-line: #465262;
  --code-selection: #405575;
  --code-keyword: #dca5f3;
  --code-string: #b4d993;
  --code-number: #f3bd86;
  --code-function: #8ac7ff;
  --code-comment: #a3b1c2;
  margin: 20px 0;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--code-line);
  border-radius: 10px;
  background: var(--code-bg);
  color: var(--code-fg);
}
.solution-code[data-theme="light"] {
  --code-bg: #f7f9fc;
  --code-toolbar: #eef2f7;
  --code-fg: #263749;
  --code-muted: #526477;
  --code-line: #cad4df;
  --code-selection: #c8dff5;
  --code-keyword: #74359c;
  --code-string: #28632b;
  --code-number: #97501a;
  --code-function: #165d98;
  --code-comment: #526477;
}
.code-toolbar,
.code-actions,
.code-theme {
  display: flex;
  align-items: center;
  gap: 10px;
}
.code-toolbar {
  flex-wrap: wrap;
  justify-content: space-between;
  padding: 10px 14px;
  background: var(--code-toolbar);
  font-size: 13px;
}
.code-language {
  font-weight: 600;
}
.code-theme {
  gap: 2px;
}
.code-toolbar button {
  background: transparent;
  color: var(--code-fg);
  padding: 5px 9px;
  border: 1px solid transparent;
  border-radius: 5px;
  font-size: 13px;
  min-height: 32px;
}
.code-toolbar button:hover {
  border-color: var(--code-muted);
}
.code-theme button[aria-pressed="true"] {
  background: var(--code-bg);
  border-color: var(--code-line);
}
.code-toolbar .copy-code {
  border-color: var(--code-muted);
}
.solution-code :focus-visible {
  outline: 2px solid var(--code-function);
  outline-offset: -2px;
}
.code-body {
  display: flex;
  min-width: 0;
}
.code-body pre {
  margin: 0;
  padding: 18px 16px;
  line-height: 1.8;
  font:
    14px/1.8 Consolas,
    "Cascadia Code",
    monospace;
  tab-size: 4;
  background: transparent;
  color: var(--code-fg);
  border: 0;
  border-radius: 0;
}
.code-body .code-numbers {
  color: var(--code-muted);
  text-align: right;
  user-select: none;
  flex: 0 0 auto;
  padding-right: 8px;
}
.code-source {
  min-width: 0;
  overflow: auto;
  flex: 1;
  scrollbar-color: var(--code-muted) var(--code-bg);
}
.code-source code {
  font: inherit;
  white-space: pre;
}
.code-source ::selection {
  background: var(--code-selection);
  color: var(--code-fg);
}
.copy-status {
  margin: 0;
  padding: 0 16px 10px;
  font-size: 13px;
}
.solution-code :deep(.hljs-keyword),
.solution-code :deep(.hljs-type),
.solution-code :deep(.hljs-meta) {
  color: var(--code-keyword);
}
.solution-code :deep(.hljs-string),
.solution-code :deep(.hljs-regexp) {
  color: var(--code-string);
}
.solution-code :deep(.hljs-number),
.solution-code :deep(.hljs-literal) {
  color: var(--code-number);
}
.solution-code :deep(.hljs-title),
.solution-code :deep(.hljs-built_in) {
  color: var(--code-function);
}
.solution-code :deep(.hljs-comment) {
  color: var(--code-comment);
  font-style: italic;
}
@media (max-width: 480px) {
  .code-toolbar {
    padding: 8px 10px;
    gap: 8px;
  }
  .code-body pre {
    padding: 14px 10px;
    font-size: 13px;
  }
  .code-actions {
    gap: 4px;
  }
}
</style>
