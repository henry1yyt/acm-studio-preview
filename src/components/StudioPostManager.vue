<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from "vue";
import { request, type StudioPost } from "../api/client";
import TrainingActionDialog from "./TrainingActionDialog.vue";

type Action = "publish" | "unpublish" | "archive" | "restore";
type RecordEntry = {
  id: number;
  post_id: number;
  actor_name: string;
  action: string;
  version: number;
  created_at: number;
};
const emit = defineEmits<{ close: []; changed: [] }>();
const size = 10;
const labels: Record<string, string> = {
  draft: "草稿",
  published: "展示中",
  archived: "已归档",
  create: "创建草稿",
  edit: "修改内容",
  publish: "发布",
  unpublish: "停止展示",
  archive: "归档",
  restore: "恢复草稿",
};
const rows = ref<StudioPost[]>([]), page = ref(1), total = ref(0);
const kind = ref(""), status = ref("all"), q = ref("");
const busy = ref(false), error = ref(""), message = ref("");
const selected = ref<StudioPost | null>(null), editing = ref(false);
const consent = ref(false), titleInput = ref<HTMLInputElement | null>(null);
const newButton = ref<HTMLButtonElement | null>(null);
const eventRows = ref<RecordEntry[]>([]), eventPage = ref(1), eventTotal = ref(0);
let alive = true;
onUnmounted(() => { alive = false; });

function formFor(post: StudioPost | null) {
  return {
    kind: post?.kind ?? "announcement",
    title: post?.title ?? "",
    body: post?.body ?? "",
    event_date: post?.event_date ?? "",
    visible: post?.status === "published",
  };
}

const initial = computed(() => formFor(selected.value));
const form = ref(formFor(null));
const dirty = computed(() => editing.value && JSON.stringify(form.value) !== JSON.stringify(initial.value));
const editable = computed(() =>
  !selected.value ||
  selected.value.status === "draft" ||
  (selected.value.kind === "announcement" && selected.value.status === "published")
);
const heading = computed(() => {
  if (!editing.value) return "管理公告与活动";
  if (!selected.value) return "新建公告或活动";
  return selected.value.kind === "announcement" ? "编辑公告" : "编辑活动";
});
const pages = computed(() => Math.max(1, Math.ceil(total.value / size)));

async function loadRows(target = page.value) {
  const params = new URLSearchParams({ page: String(target), size: String(size), status: status.value, q: q.value });
  if (kind.value) params.set("kind", kind.value);
  const result = await request<StudioPost[]>("/admin/studio-posts?" + params);
  if (!alive) return;
  total.value = result.meta!.total;
  if (target > pages.value) {
    await loadRows(pages.value);
    return;
  }
  page.value = target;
  rows.value = result.data;
}

async function run(task: () => Promise<void>) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    await task();
  } catch (e) {
    if (alive) error.value = (e as Error).message;
  } finally {
    if (alive) busy.value = false;
  }
}

function openEditor(post: StudioPost | null) {
  selected.value = post;
  form.value = formFor(post);
  consent.value = false;
  editing.value = true;
  error.value = message.value = "";
  void nextTick(() => titleInput.value?.focus());
}

function back() {
  if (dirty.value && !window.confirm("放弃未保存的修改？")) return;
  editing.value = false;
  error.value = message.value = "";
  void nextTick(() => newButton.value?.focus());
}

async function updated(text: string) {
  emit("changed");
  message.value = text;
  await loadRows();
}

function save() {
  if (!editable.value) return;
  void run(async () => {
    message.value = "";
    const post = selected.value, draft = form.value;
    const data = {
      kind: draft.kind,
      title: draft.title,
      body: draft.body,
      event_date: draft.kind === "activity" ? draft.event_date : null,
      ...(draft.kind === "announcement" ? { visible: draft.visible } : {}),
      ...(post ? { version: post.version } : {}),
    };
    const result = await request<StudioPost>(
      "/admin/studio-posts" + (post ? "/" + post.id : ""),
      post ? "PUT" : "POST",
      data,
    );
    if (!alive) return;
    openEditor(result.data);
    if (!post) page.value = 1;
    await updated("已保存 · " + labels[result.data.status]);
  });
}

function act(post: StudioPost, action: Action) {
  void run(async () => {
    message.value = "";
    const result = await request<StudioPost>("/admin/studio-posts/" + post.id + "/actions", "POST", {
      action,
      version: post.version,
      consent: action === "publish",
    });
    if (!alive) return;
    if (editing.value) openEditor(result.data);
    await updated(result.data.title + " · " + labels[result.data.status]);
  });
}

function toggle(post: StudioPost, event: Event) {
  const box = event.target as HTMLInputElement;
  const visible = box.checked;
  // Keep showing the last saved state until the server confirms the change.
  box.checked = post.status === "published";
  act(post, visible ? "publish" : "unpublish");
}

function reread(post: StudioPost) {
  if (dirty.value && !window.confirm("放弃未保存的修改并重读？")) return;
  void run(async () => {
    const result = await request<StudioPost>("/admin/studio-posts/" + post.id);
    if (alive) openEditor(result.data);
  });
}

function audit(target = 1) {
  void run(async () => {
    const result = await request<RecordEntry[]>("/admin/studio-events?page=" + target);
    if (!alive) return;
    eventRows.value = result.data;
    eventPage.value = target;
    eventTotal.value = result.meta!.total;
  });
}

onMounted(() => run(() => loadRows()));
</script>

<template>
  <TrainingActionDialog :title="heading" :busy="busy" :dirty="dirty" wide @close="emit('close')">
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="message" role="status">{{ message }}</p>
    <template v-if="!editing">
      <form class="manager-toolbar" @submit.prevent="run(() => loadRows(1))">
        <label>
          类型
          <select v-model="kind" :disabled="busy">
            <option value="">全部类型</option>
            <option value="announcement">公告</option>
            <option value="activity">活动</option>
          </select>
        </label>
        <label>
          状态
          <select v-model="status" :disabled="busy">
            <option value="all">全部状态</option>
            <option value="published">展示中</option>
            <option value="draft">草稿</option>
            <option value="archived">已归档</option>
          </select>
        </label>
        <label>查找标题<input v-model="q" maxlength="100" :disabled="busy" /></label>
        <button type="submit" class="secondary" :disabled="busy">筛选与刷新</button>
        <button ref="newButton" type="button" :disabled="busy" @click="openEditor(null)">新建内容</button>
      </form>
      <p class="muted">勾选后的公告会展示给已登录成员。</p>
      <p v-if="!rows.length" class="muted">{{ busy ? "正在读取…" : "暂无符合条件的内容。" }}</p>
      <ul v-else class="post-list">
        <li v-for="post in rows" :key="post.id" class="post-row">
          <div>
            <strong>{{ post.title }}</strong>
            <p class="muted">
              {{ post.kind === "announcement" ? "公告" : "活动 · " + post.event_date }}
              · {{ labels[post.status] }}
            </p>
          </div>
          <div class="row-actions">
            <label v-if="post.kind === 'announcement' && post.status !== 'archived'" class="checkbox-label">
              <input
                type="checkbox"
                :checked="post.status === 'published'"
                :disabled="busy"
                :aria-label="'展示公告：' + post.title"
                @change="toggle(post, $event)"
              />展示
            </label>
            <button class="secondary" type="button" :disabled="busy" :aria-label="'编辑：' + post.title" @click="openEditor(post)">编辑</button>
          </div>
        </li>
      </ul>
      <nav v-if="total" class="row-actions" aria-label="管理列表分页">
        <button type="button" class="secondary" :disabled="busy || page === 1" @click="run(() => loadRows(page - 1))">上一页</button>
        <span>第 {{ page }} / {{ pages }} 页 · {{ total }} 篇</span>
        <button type="button" class="secondary" :disabled="busy || page >= pages" @click="run(() => loadRows(page + 1))">下一页</button>
      </nav>
      <details class="post-audit">
        <summary>管理记录</summary>
        <button type="button" class="secondary" :disabled="busy" @click="audit()">读取最近操作</button>
        <ul>
          <li v-for="entry in eventRows" :key="entry.id">
            #{{ entry.post_id }} · {{ entry.actor_name }} · {{ labels[entry.action] || entry.action }} · 版本 {{ entry.version }} ·
            {{ new Date(entry.created_at * 1000).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" }) }}
          </li>
        </ul>
        <nav v-if="eventTotal" class="row-actions" aria-label="管理记录分页">
          <button type="button" class="secondary" :disabled="busy || eventPage <= 1" @click="audit(eventPage - 1)">前页记录</button>
          <span>第 {{ eventPage }} 页 · {{ eventTotal }} 条</span>
          <button type="button" class="secondary" :disabled="busy || eventPage * 20 >= eventTotal" @click="audit(eventPage + 1)">后页记录</button>
        </nav>
      </details>
    </template>
    <template v-else>
      <p v-if="selected" class="muted">{{ labels[selected.status] }} · 版本 {{ selected.version }}</p>
      <form id="studio-post-editor" class="post-editor" @submit.prevent="save">
        <fieldset :disabled="busy || !editable" @input="consent = false">
          <label>
            内容类型
            <select v-model="form.kind" :disabled="selected?.status === 'published'" @change="form.event_date = ''; form.visible = false">
              <option value="announcement">公告</option>
              <option value="activity">活动</option>
            </select>
          </label>
          <label>标题<input ref="titleInput" v-model="form.title" maxlength="120" required /></label>
          <label v-if="form.kind === 'activity'">
            活动日期<input v-model="form.event_date" type="date" min="2000-01-01" max="2100-12-31" required />
          </label>
          <label>正文<textarea v-model="form.body" maxlength="4000" rows="8" required /></label>
          <label v-if="form.kind === 'announcement' && selected?.status !== 'archived'" class="checkbox-label">
            <input v-model="form.visible" type="checkbox" />保存后向已登录成员展示
          </label>
        </fieldset>
      </form>
      <div v-if="selected" class="editor-actions">
        <label v-if="selected.kind === 'activity' && selected.status === 'draft'" class="checkbox-label">
          <input v-model="consent" type="checkbox" :disabled="busy || dirty" />确认向已登录成员发布此活动
        </label>
        <div class="row-actions">
          <button v-if="selected.status === 'archived'" type="button" class="secondary" :disabled="busy" @click="act(selected, 'restore')">恢复为草稿</button>
          <button v-else type="button" class="secondary" :disabled="busy || dirty" @click="act(selected, 'archive')">归档</button>
          <button v-if="selected.kind === 'activity' && selected.status === 'draft'" type="button" :disabled="busy || dirty || !consent" @click="act(selected, 'publish')">发布活动</button>
          <button type="button" class="secondary" :disabled="busy" @click="reread(selected)">重读已保存内容</button>
        </div>
      </div>
    </template>
    <template v-if="editing" #footer>
      <button type="button" class="secondary" :disabled="busy" @click="back">返回列表</button>
      <button v-if="editable" type="submit" form="studio-post-editor" :disabled="busy || !dirty">保存修改</button>
    </template>
  </TrainingActionDialog>
</template>

<style scoped>
.manager-toolbar,
.row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 14px;
  align-items: center;
}
.manager-toolbar {
  align-items: end;
  margin-bottom: 20px;
}
.manager-toolbar label {
  flex: 1 1 130px;
  margin: 0;
}
.post-list {
  padding: 0;
  margin: 0 0 16px;
  list-style: none;
}
.post-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 24px;
  border-top: 1px solid var(--line);
  padding: 14px 0;
  overflow-wrap: anywhere;
}
.post-row p {
  margin: 4px 0 0;
}
.checkbox-label {
  display: flex;
  align-items: flex-start;
  flex-direction: row;
  gap: 8px;
  margin: 0;
}
.checkbox-label input {
  width: auto;
  margin-top: 4px;
}
.post-editor {
  max-width: 72ch;
}
.post-editor fieldset {
  padding: 0;
  margin: 0;
  border: 0;
  min-width: 0;
}
.post-editor textarea {
  min-height: 160px;
  resize: vertical;
}
.post-audit,
.editor-actions {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
}
.editor-actions .checkbox-label,
.post-audit summary {
  margin-bottom: 12px;
}
.post-audit li {
  overflow-wrap: anywhere;
}
</style>
