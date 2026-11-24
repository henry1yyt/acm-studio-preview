<script setup lang="ts">
import { computed, ref } from "vue";
import {
  importPlatforms,
  parseProblemImport,
  type ProblemImportEntry,
} from "../utils/problemImport";
const props = withDefaults(
  defineProps<{
    disabled?: boolean;
    maxCount?: number;
    platformLabel?: string;
  }>(),
  { maxCount: 100, platformLabel: "导入默认平台" },
);
const emit = defineEmits<{ add: [entries: ProblemImportEntry[]] }>();
const mode = ref("ids"),
  platform = ref("luogu"),
  text = ref(""),
  fileError = ref(""),
  fileMessage = ref(""),
  reading = ref(false);
const parsed = computed(() =>
  parseProblemImport(text.value, platform.value, mode.value, props.maxCount),
);
async function file(event: Event) {
  const input = event.target as HTMLInputElement,
    f = input.files?.[0];
  if (!f) return;
  fileError.value = "";
  fileMessage.value = "";
  if (!/\.(csv|tsv)$/i.test(f.name) || f.size > 128 * 1024) {
    fileError.value =
      "请选择128KB以内的CSV/TSV文件；Excel也可复制单元格后粘贴。";
    input.value = "";
    return;
  }
  reading.value = true;
  try {
    const bytes = await f.arrayBuffer();
    try {
      text.value = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      fileMessage.value = "已按UTF-8读取表格。";
    } catch {
      text.value = new TextDecoder("gb18030", { fatal: true }).decode(bytes);
      fileMessage.value = "已按GB18030读取表格。";
    }
  } catch {
    fileError.value = "文件读取失败，请另存为UTF-8 CSV后重试。";
  } finally {
    reading.value = false;
    input.value = "";
  }
}
function add() {
  if (
    !props.disabled &&
    !reading.value &&
    parsed.value.entries.length &&
    !parsed.value.errors.length
  ) {
    emit("add", parsed.value.entries);
    text.value = "";
    fileMessage.value = "";
  }
}
</script>
<template>
  <section class="problem-import" aria-label="批量导入题目">
    <div class="import-modes" role="group" aria-label="题目导入方式">
      <button
        v-for="m in [
          { id: 'ids', label: '题号导入' },
          { id: 'links', label: '链接导入' },
          { id: 'table', label: '表格导入' },
        ]"
        :key="m.id"
        type="button"
        class="secondary"
        :aria-pressed="mode === m.id"
        :disabled="disabled || reading"
        @click="
          mode = m.id;
          fileError = '';
        "
      >
        {{ m.label }}
      </button>
    </div>
    <label
      >默认平台<select
        v-model="platform"
        :aria-label="platformLabel"
        :disabled="disabled || reading"
      >
        <option v-for="p in importPlatforms" :key="p" :value="p">
          {{ p }}
        </option>
      </select></label
    >
    <label
      >{{
        mode === "table"
          ? "表格内容"
          : mode === "links"
            ? "题目链接"
            : "题号或链接"
      }}<textarea
        v-model="text"
        aria-label="题号、链接或表格内容"
        :disabled="disabled || reading"
        rows="3"
        maxlength="60000"
        :placeholder="
          mode === 'table'
            ? '题号\t题名\t备注\nP1125\t笨小猴\t计数练习'
            : mode === 'links'
              ? 'https://www.luogu.com.cn/problem/P1125'
              : 'P1125 P1001，支持平台前缀，例如 codeforces:4A'
        "
      ></textarea>
    </label>
    <template v-if="mode === 'table'"
      ><label class="import-file"
        >选择CSV/TSV表格<input
          type="file"
          accept=".csv,.tsv"
          aria-label="选择题目表格文件"
          :disabled="disabled || reading"
          @change="file"
      /></label>
      <p class="import-note">
        可粘贴Excel单元格，或上传CSV/TSV。支持列：平台、题号/链接、题名、备注；无表头时依次为题号、题名、备注。
      </p></template
    >
    <p v-else class="import-note">
      空格或换行分隔，最多{{
        maxCount
      }}题；链接自动识别平台。解析只整理题目引用，保存表单时才写入本人题库。
    </p>
    <p v-if="fileMessage" role="status" class="import-note">
      {{ fileMessage }}
    </p>
    <p v-if="fileError" role="alert" class="error">{{ fileError }}</p>
    <div v-if="text.trim()" class="import-result">
      <strong>识别 {{ parsed.entries.length }} 题</strong
      ><span>去重 {{ parsed.duplicates }} 项</span
      ><span v-if="parsed.errors.length"
        >错误 {{ parsed.errors.length }} 项</span
      >
    </div>
    <ul v-if="parsed.errors.length" class="error import-errors" role="alert">
      <li v-for="e in parsed.errors.slice(0, 6)" :key="e">{{ e }}</li>
    </ul>
    <details v-if="parsed.entries.length">
      <summary>预览解析结果（{{ parsed.entries.length }}题）</summary>
      <div class="import-preview">
        <table>
          <thead>
            <tr>
              <th>题目</th>
              <th>题名</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="p in parsed.entries"
              :key="p.platform + ':' + p.original_id"
            >
              <td>{{ p.platform }}:{{ p.original_id }}</td>
              <td>{{ p.title }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </details>
    <button
      type="button"
      class="secondary"
      :disabled="
        disabled || reading || !parsed.entries.length || !!parsed.errors.length
      "
      @click="add"
    >
      加入 {{ parsed.entries.length }} 题到草稿
    </button>
  </section>
</template>
<style scoped>
.problem-import {
  min-width: 0;
}
.import-modes {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}
.import-modes button {
  padding: 8px 12px;
  min-height: 40px;
}
.import-modes button[aria-pressed="true"] {
  background: var(--ink);
  color: var(--surface);
}
label {
  margin: 12px 0;
}
textarea {
  width: 100%;
  resize: vertical;
}
select {
  width: auto;
  min-width: 130px;
}
.import-note {
  font-size: 12px;
  color: var(--muted);
  line-height: 1.7;
  margin: 10px 0;
}
.import-result {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 13px;
  margin: 12px 0;
}
.import-preview {
  max-height: 180px;
  overflow: auto;
}
table {
  width: 100%;
  font-size: 13px;
}
th,
td {
  padding: 8px;
  text-align: left;
  overflow-wrap: anywhere;
}
summary {
  cursor: pointer;
  padding: 10px 0;
}
.import-errors {
  max-height: 120px;
  overflow: auto;
  padding-left: 20px;
  font-size: 13px;
}
.import-file input {
  max-width: 100%;
  font-size: 13px;
}
</style>
