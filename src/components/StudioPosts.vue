<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { request, type StudioPost } from "../api/client";
import { useAuth } from "../stores/auth";
import { useNotices } from "../stores/notices";
import StudioPostManager from "./StudioPostManager.vue";

const auth = useAuth();
const notices = useNotices();
const admin = computed(() => auth.user?.role === "admin");
const managing = ref(false), posts = ref<StudioPost[]>([]);
const kind = ref(""), q = ref(""), page = ref(1), total = ref(0);
const busy = ref(false), error = ref("");
let alive = true, changed = false;

onUnmounted(() => { alive = false; });

async function refresh(target = 1) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    const params = new URLSearchParams({ page: String(target), q: q.value });
    if (kind.value) params.set("kind", kind.value);
    const result = await request<StudioPost[]>("/studio-posts?" + params);
    if (!alive) return;
    posts.value = result.data;
    total.value = result.meta!.total;
    page.value = target;
  } catch (e) {
    if (alive) {
      error.value = (e as Error).message;
      posts.value = [];
      total.value = 0;
    }
  } finally {
    if (alive) busy.value = false;
  }
}

function closeManager() {
  managing.value = false;
  if (changed) void refresh();
  changed = false;
}
onMounted(() => refresh());
</script>

<template>
  <section class="panel studio-posts" aria-label="工作室公告与活动">
    <div class="studio-heading">
      <h2>工作室公告与活动</h2>
      <div class="studio-actions">
        <button type="button" class="button secondary" aria-haspopup="dialog" @click="notices.show('training')">
          查看公告栏
        </button>
        <button v-if="admin" type="button" class="button" aria-haspopup="dialog" @click="managing = true">
          管理公告与活动
        </button>
      </div>
    </div>
    <form class="studio-toolbar" @submit.prevent="refresh()">
      <label>
        类型
        <select v-model="kind" :disabled="busy">
          <option value="">全部类型</option>
          <option value="announcement">公告</option>
          <option value="activity">活动</option>
        </select>
      </label>
      <label>查找标题<input v-model="q" maxlength="100" :disabled="busy" /></label>
      <button class="button secondary" :disabled="busy">筛选与刷新</button>
    </form>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-else-if="busy" role="status">正在读取…</p>
    <p v-else-if="!posts.length" class="muted">暂无匹配的已发布内容。</p>
    <article v-for="post in posts" :key="post.id" class="studio-article">
      <h3>{{ post.title }}</h3>
      <p class="muted">{{ post.kind === "activity" ? "活动 · " + post.event_date : "公告" }}</p>
      <p class="studio-body">{{ post.body }}</p>
    </article>
    <nav v-if="total > 20" class="studio-actions" aria-label="公告与活动列表分页">
      <button class="button secondary" :disabled="busy || page <= 1" @click="refresh(page - 1)">上一页</button>
      <span>第 {{ page }} 页 · {{ total }} 篇</span>
      <button class="button secondary" :disabled="busy || page * 20 >= total" @click="refresh(page + 1)">下一页</button>
    </nav>
    <StudioPostManager v-if="admin && managing" @close="closeManager" @changed="changed = true" />
  </section>
</template>

<style scoped>
.studio-heading,
.studio-actions,
.studio-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}
.studio-heading {
  justify-content: space-between;
}
.studio-heading h2 {
  margin: 0;
}
.studio-toolbar {
  align-items: end;
  margin: 20px 0;
}
.studio-toolbar label {
  flex: 1 1 150px;
  margin: 0;
}
.studio-article {
  border-top: 1px solid var(--line);
  margin-top: 24px;
  padding-top: 20px;
  overflow-wrap: anywhere;
}
.studio-body {
  white-space: pre-wrap;
  max-width: 75ch;
}
</style>
