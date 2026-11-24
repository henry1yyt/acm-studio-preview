<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { request } from "../api/client";
import { homeGroups, homeSections, type HomeSection, type HomeCopy } from "../homeContent";

type Content = HomeCopy & {
  id: number;
  version: number;
  status: string;
};
const section = ref<HomeSection>("about"),
  data = ref<Record<HomeSection, Content | null> | null>(null);
const title = ref(""),
  body = ref(""),
  consent = ref(false),
  busy = ref(false),
  error = ref(""),
  message = ref("");
const panel = ref<HTMLElement | null>(null);
const previewing = ref(false);
const current = computed(() => data.value?.[section.value] || null);
const field = computed(() => homeSections[section.value]);
const group = computed(() => homeGroups.find((item) => item.id === field.value.group)!);
const sectionKeys = Object.keys(homeSections) as HomeSection[];
const options = computed(() => sectionKeys.filter((key) => homeSections[key].group === group.value.id));
const readOnly = computed(() => busy.value || (!!current.value && current.value.status !== "draft"));
const validHeading = computed(() => {
  if (field.value.kind !== "sea") return true;
  const lines = title.value.trim().split("\n").map((line) => line.trim());
  return lines.length <= 2 && lines.every((line) => line && [...line].length <= 8);
});
const dirty = computed(
  () =>
    title.value !== (current.value?.title || "") ||
    body.value !== (current.value?.body || ""),
);
const labels: Record<string, string> = {
  draft: "草稿，首页不可见",
  published: "已发布到首页",
  archived: "已撤下并归档",
};
let generation = 0;
let layoutObserver: ResizeObserver | undefined;
function fitPanel() {
  const element = panel.value;
  if (!element) return;
  const top = element.getBoundingClientRect().top + window.scrollY;
  const available = Math.max(340, window.innerHeight - top - 16);
  element.style.setProperty("--manager-available", `${available}px`);
}
onMounted(() => {
  fitPanel();
  window.addEventListener("resize", fitPanel);
  layoutObserver = new ResizeObserver(fitPanel);
  panel.value?.closest(".app-shell")?.querySelectorAll(".sidebar, .topbar").forEach((element) => {
    layoutObserver?.observe(element);
  });
});
onUnmounted(() => {
  generation++;
  layoutObserver?.disconnect();
  window.removeEventListener("resize", fitPanel);
});
function apply() {
  title.value = current.value?.title || "";
  body.value = current.value?.body || "";
  consent.value = false;
}
function selectGroup(id: typeof group.value.id) {
  const next = sectionKeys.find((key) => homeSections[key].group === id);
  if (next && group.value.id !== id) section.value = next;
}
watch(section, () => {
  apply();
  previewing.value = false;
  error.value = message.value = "";
});
watch([title, body], () => (consent.value = false));
async function load() {
  if (busy.value) return;
  const id = ++generation;
  busy.value = true;
  data.value = null;
  previewing.value = false;
  error.value = message.value = "";
  apply();
  try {
    const out =
      await request<Record<HomeSection, Content | null>>("/admin/studio-home");
    if (id === generation) {
      data.value = out.data;
      apply();
    }
  } catch (e) {
    if (id === generation) error.value = (e as Error).message;
  } finally {
    if (id === generation) busy.value = false;
  }
}
async function write(action?: "publish" | "archive" | "restore") {
  if (!data.value || busy.value || (action && (!current.value || dirty.value)))
    return;
  const id = ++generation,
    key = section.value;
  const payload = action
    ? { version: current.value!.version, action, consent: consent.value }
    : {
        version: current.value?.version || 0,
        title: title.value,
        body: body.value,
      };
  busy.value = true;
  consent.value = false;
  error.value = message.value = "";
  try {
    const out = await request<Content>(
      `/admin/studio-home/${key}${action ? "/actions" : ""}`,
      action ? "POST" : "PUT",
      payload,
    );
    if (id === generation) {
      data.value[key] = out.data;
      apply();
      message.value =
        action === "publish"
          ? `已发布到${group.value.label}，刷新页面后可见。`
          : action === "archive"
            ? `已从${group.value.label}撤下，刷新页面后生效。`
            : "草稿已保存或恢复，请核对预览后再发布。";
    }
  } catch (e) {
    if (id === generation)
      error.value =
        (e as Error).message +
        "；未覆盖当前编辑。写入结果不确定时先重读确认，再操作。";
  } finally {
    if (id === generation) busy.value = false;
  }
}
void load();
</script>
<template>
  <section ref="panel" class="panel home-manager" :aria-busy="busy">
    <header class="home-heading">
      <h1>首页内容管理</h1>
      <RouterLink to="/" target="_blank" rel="noopener">查看当前首页</RouterLink>
    </header>

    <div class="home-manager-body" role="region" aria-label="首页内容编辑区" tabindex="0">
      <div class="home-scopes" role="group" aria-label="首页展示范围">
        <button
          v-for="item in homeGroups"
          :key="item.id"
          type="button"
          :class="{ secondary: group.id !== item.id }"
          :aria-pressed="group.id === item.id"
          :disabled="busy"
          @click="selectGroup(item.id)"
        >{{ item.label }}</button>
      </div>

      <div class="home-toolbar">
        <label>
          管理栏目
          <select v-model="section" aria-label="首页管理栏目" :disabled="busy">
            <option v-for="key in options" :key="key" :value="key">{{ homeSections[key].label }}</option>
          </select>
        </label>
        <button type="button" class="secondary" :disabled="busy" @click="load">重读首页内容</button>
      </div>

      <p class="muted">{{ group.description }}</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <p v-if="message" role="status">{{ message }}</p>
      <p v-if="busy" role="status">正在读取或保存…</p>
      <template v-if="data">
        <div class="home-state">
          <p role="status">
            {{ current ? labels[current.status] : "尚未创建栏目草稿" }}
            <span v-if="current"> · 版本 {{ current.version }}</span>
          </p>
          <div v-if="current" class="home-view-switch" role="group" aria-label="编辑与预览">
            <button type="button" class="secondary" :aria-pressed="!previewing" @click="previewing = false">编辑</button>
            <button type="button" class="secondary" :aria-pressed="previewing" @click="previewing = true">预览</button>
          </div>
        </div>

        <div class="home-columns" :class="{ 'with-preview': current, 'show-preview': previewing }">
          <form id="home-content-form" class="home-editor" @submit.prevent="write()">
            <p v-if="current?.status === 'published'" class="muted">撤下已发布内容并恢复草稿后，即可编辑。</p>
            <label>
              {{ field.titleLabel }}
              <textarea
                v-if="field.kind === 'sea'"
                v-model="title"
                aria-label="首页栏目标题"
                :maxlength="field.titleLimit"
                :disabled="readOnly"
                rows="2"
              ></textarea>
              <input
                v-else
                v-model="title"
                aria-label="首页栏目标题"
                :maxlength="field.titleLimit"
                :disabled="readOnly"
              />
            </label>
            <label>
              {{ field.bodyLabel }}
              <input
                v-if="field.kind === 'hint'"
                v-model="body"
                aria-label="首页栏目内容"
                :maxlength="field.limit"
                :disabled="readOnly"
              />
              <textarea
                v-else
                v-model="body"
                aria-label="首页栏目内容"
                :maxlength="field.limit"
                :rows="field.kind === 'section' ? 5 : 3"
                :disabled="readOnly"
              ></textarea>
            </label>
            <p class="muted">
              {{ body.length }}/{{ field.limit }} 字，按纯文本展示。
              {{ field.kind === "sea" ? "标题最多两行，每行 8 字。说明最多手动换行两次。" : "" }}
            </p>
          </form>

          <section v-if="current" class="home-preview" aria-label="已保存首页预览">
            <h2>已保存的首页预览</h2>
            <p v-if="dirty" class="muted">当前修改保存后才会更新预览。</p>
            <div class="home-preview-text" tabindex="0" aria-label="预览正文">
              <h3>{{ current.title }}</h3>
              <p>{{ current.body }}</p>
            </div>
          </section>
        </div>
      </template>

      <RouterLink class="home-audit" to="/workspace/studio">查看公告与活动管理记录</RouterLink>
    </div>

    <footer v-if="data" class="home-manager-footer">
      <label v-if="current?.status === 'draft'" class="home-consent">
        <input v-model="consent" type="checkbox" :disabled="busy || dirty" />
        {{ group.id === "member" ? "确认向已登录成员展示已保存内容" : "确认已获发布许可，并向未登录访客展示已保存内容" }}
      </label>
      <div class="home-buttons">
        <button
          v-if="!current || current.status === 'draft'"
          type="submit"
          form="home-content-form"
          :disabled="busy || !validHeading || !title.trim() || !body.trim() || (!!current && !dirty)"
        >保存栏目草稿</button>
        <button
          v-if="current?.status === 'draft'"
          type="button"
          :disabled="busy || dirty || !consent"
          @click="write('publish')"
        >确认发布到首页</button>
        <button
          v-if="current && current.status !== 'archived'"
          type="button"
          class="secondary"
          :disabled="busy || dirty"
          @click="write('archive')"
        >撤下并归档栏目</button>
        <button
          v-else-if="current"
          type="button"
          class="secondary"
          :disabled="busy"
          @click="write('restore')"
        >恢复栏目为草稿</button>
      </div>
    </footer>
  </section>
</template>
<style scoped>
.home-manager {
  display: flex;
  flex-direction: column;
  block-size: min(820px, var(--manager-available, calc(100dvh - 132px)));
  min-block-size: 340px;
  padding: 0;
  overflow: hidden;
}
.home-heading,
.home-manager-footer {
  flex: none;
  padding: 14px 20px;
}
.home-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border-bottom: 1px solid var(--line);
}
.home-heading h1 {
  margin: 0;
  font-size: clamp(19px, 3vw, 26px);
}
.home-heading a,
.home-audit {
  font-size: 13px;
}
.home-manager-body {
  min-block-size: 0;
  overflow-y: auto;
  scrollbar-gutter: stable;
  overscroll-behavior: contain;
  padding: 16px 20px;
}
.home-scopes,
.home-toolbar,
.home-state,
.home-buttons,
.home-view-switch {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
}
.home-toolbar {
  align-items: end;
  margin-top: 12px;
}
.home-toolbar label {
  flex: 0 1 240px;
  margin: 0;
  min-width: 165px;
}
.home-manager p {
  line-height: 1.65;
  overflow-wrap: anywhere;
}
.home-manager-body > p,
.home-state p {
  margin: 8px 0;
}
.home-columns {
  display: grid;
  gap: 16px;
  margin: 10px 0 16px;
}
.home-columns.with-preview {
  grid-template-columns: minmax(0, 1fr) minmax(0, .85fr);
}
.home-editor label {
  margin: 0 0 10px;
}
.home-editor p {
  margin: 6px 0;
}
.home-editor textarea {
  min-height: 0;
}
.home-preview {
  align-self: start;
  padding: 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius-control);
  background: var(--surface-muted);
}
.home-preview h2,
.home-preview h3 {
  font-size: 16px;
  margin: 0 0 8px;
}
.home-preview-text {
  max-block-size: 32dvh;
  overflow-y: auto;
  overscroll-behavior: contain;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.home-preview-text p {
  margin: 0;
}
.home-view-switch {
  display: none;
}
.home-manager-footer {
  border-top: 1px solid var(--line);
}
.home-consent {
  flex-direction: row;
  align-items: start;
  line-height: 1.45;
  margin: 0 0 8px;
  font-size: 13px;
}
.home-consent input {
  width: auto;
  flex-shrink: 0;
  margin-top: 3px;
}
@media (max-width: 760px) {
  .home-heading,
  .home-manager-footer,
  .home-manager-body {
    padding: 12px;
  }
  .home-scopes button,
  .home-toolbar button,
  .home-buttons button,
  .home-view-switch button {
    padding: 7px 10px;
    font-size: 12px;
  }
  .home-columns.with-preview {
    grid-template-columns: minmax(0, 1fr);
  }
  .home-state {
    justify-content: space-between;
  }
  .home-view-switch {
    display: flex;
  }
  .home-view-switch button[aria-pressed="true"] {
    background: var(--accent-soft);
    color: var(--ink);
  }
  .home-preview,
  .home-columns.show-preview .home-editor {
    display: none;
  }
  .home-columns.show-preview .home-preview {
    display: block;
  }
}
</style>
