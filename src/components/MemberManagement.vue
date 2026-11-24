<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { request, type User } from "../api/client";
import { useAuth } from "../stores/auth";
import TrainingActionDialog from "./TrainingActionDialog.vue";
const auth = useAuth();
type Event = {
  id: number;
  actor_id: number | null;
  target_id: number | null;
  previous_role: string;
  role: string;
  created_at: number;
};
const users = ref<User[]>([]),
  events = ref<Event[]>([]),
  selected = ref<User | null>(null);
const q = ref(""),
  filter = ref("all"),
  role = ref("member"),
  password = ref(""),
  consent = ref(false);
const searchInput = ref<HTMLInputElement | null>(null);
const page = ref(1),
  total = ref(0),
  eventPage = ref(1),
  eventTotal = ref(0),
  busy = ref(false),
  error = ref(""),
  message = ref("");
let generation = 0;
onUnmounted(() => {
  generation++;
  password.value = "";
});
const label = (r: string) => (r === "admin" ? "管理员" : "普通成员");
function choose(u: User) {
  if (u.is_development_account) return;
  selected.value = u;
  role.value = u.role === "admin" ? "member" : "admin";
  password.value = "";
  consent.value = false;
  message.value = "";
}
function closeEditor() {
  selected.value = null;
  password.value = "";
  consent.value = false;
}
async function load(reset = false) {
  if (busy.value) return;
  if (reset) page.value = 1;
  const id = ++generation;
  busy.value = true;
  error.value = "";
  users.value = [];
  events.value = [];
  closeEditor();
  try {
    const [members, audit] = await Promise.all([
      request<User[]>(
        "/admin/users?" +
          new URLSearchParams({
            q: q.value.trim(),
            role: filter.value,
            page: String(page.value),
            size: "20",
          }),
      ),
      request<Event[]>(`/admin/member-events?page=${eventPage.value}&size=20`),
    ]);
    if (id !== generation) return;
    users.value = members.data;
    total.value = members.meta!.total;
    events.value = audit.data;
    eventTotal.value = audit.meta!.total;
  } catch (e) {
    if (id === generation) {
      error.value = (e as Error).message;
      total.value = eventTotal.value = 0;
    }
  } finally {
    if (id === generation) busy.value = false;
  }
}
async function save() {
  const user = selected.value;
  if (!user || busy.value || !password.value || !consent.value || role.value === user.role)
    return;
  const id = ++generation;
  const payload = {
    expected_role: user.role,
    role: role.value,
    current_password: password.value,
    consent: consent.value,
  };
  password.value = "";
  busy.value = true;
  error.value = "";
  message.value = "";
  let failure = "";
  try {
    await request(`/admin/users/${user.id}/role`, "PUT", payload);
  } catch (e) {
    failure = (e as Error).message;
  }
  if (id !== generation) return;
  busy.value = false;
  await load();
  if (id + 1 !== generation) return;
  if (failure) error.value = [failure, error.value].filter(Boolean).join("。 ");
  else message.value = "角色已更新，该成员的全部登录会话已撤销。";
  searchInput.value?.focus({ preventScroll: true });
}
void load();
</script>
<template>
  <section class="panel" :aria-busy="busy">
    <h2>成员与角色管理</h2>
    <p>
      仅管理员可查询成员和调整基础角色。角色变更会撤销目标成员的全部会话，成员须重新登录；私人题目、提交、笔记、公开偏好和同步计划保持不变。
    </p>
    <p class="muted">
      不能修改自己的角色或移除最后一位管理员。首次管理员仍由所有者通过服务器安全命令创建；不提供删除账号或读取私人训练的入口。
    </p>
    <form class="member-filters" @submit.prevent="load(true)">
      <label
        >成员查询<input
          ref="searchInput"
          v-model="q"
          aria-label="成员查询"
          type="search"
          placeholder="登录邮箱、显示名称或旧用户名"
          maxlength="254"
          :disabled="busy"
      /></label>
      <label
        >角色筛选<select
          v-model="filter"
          aria-label="角色筛选"
          :disabled="busy"
        >
          <option value="all">全部</option>
          <option value="admin">管理员</option>
          <option value="member">普通成员</option>
        </select></label
      >
      <button :disabled="busy">查询或刷新成员</button>
    </form>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="message" role="status">{{ message }}</p>
    <p v-if="busy" role="status">正在读取或保存…</p>
    <div class="table-scroll">
      <table aria-label="成员管理列表">
        <thead>
          <tr>
            <th>ID</th>
            <th>用户名</th>
            <th>显示名称</th>
            <th>角色</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="u in users" :key="u.id">
            <td>{{ u.id }}</td>
            <td>{{ u.username }}</td>
            <td>{{ u.display_name }}</td>
            <td>{{ label(u.role) }}</td>
            <td>
              <span v-if="u.is_development_account" class="muted"
                >固定测试身份</span
              >
              <button
                v-else
                type="button"
                class="secondary"
                aria-haspopup="dialog"
                :aria-label="`管理成员：${u.display_name}（${u.username}）`"
                :disabled="busy || u.id === auth.user?.id"
                @click="choose(u)"
              >
                管理成员
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-if="!busy && !users.length" class="muted">
      没有符合条件的成员。
    </p>
    <div class="pagination">
      <button
        class="secondary"
        :disabled="busy || page <= 1"
        @click="
          page--;
          load();
        "
      >
        上一页成员</button
      ><span>第 {{ page }} 页，共 {{ total }} 位</span
      ><button
        class="secondary"
        :disabled="busy || page * 20 >= total"
        @click="
          page++;
          load();
        "
      >
        下一页成员
      </button>
    </div>
    <TrainingActionDialog
      v-if="selected"
      title="管理成员"
      :busy="busy"
      @close="closeEditor"
    >
      <form id="member-role-form" @submit.prevent="save">
        <p class="member-target">
          <strong>{{ selected.display_name }}</strong>
          <span class="muted">
            {{ selected.username }} · ID {{ selected.id }} · {{ label(selected.role) }}
          </span>
        </p>
        <label
          >新角色<select
            v-model="role"
            aria-label="新角色"
            :disabled="busy"
            @change="consent = false"
          >
            <option value="member">普通成员</option>
            <option value="admin">管理员</option>
          </select></label
        >
        <label
          >本站当前密码<input
            v-model="password"
            aria-label="角色管理本站当前密码"
            type="password"
            maxlength="128"
            autocomplete="current-password"
            :disabled="busy"
        /></label>
        <label class="member-consent"
          ><input
            v-model="consent"
            type="checkbox"
            :disabled="busy"
          />我确认调整该成员权限，并撤销其全部登录会话</label
        >
      </form>
      <template #footer="{ close }">
        <button class="secondary" type="button" :disabled="busy" @click="close">
          取消
        </button>
        <button
          type="submit"
          form="member-role-form"
          :disabled="busy || !password || !consent || role === selected.role"
        >
          {{ busy ? "正在保存…" : "确认修改角色" }}
        </button>
      </template>
    </TrainingActionDialog>
    <h3>最近角色操作记录</h3>
    <p class="muted">
      仅保留最近500条元数据；不是长期完整审计，不包含密码或私人训练内容。用户ID与上方成员对应，空ID表示账号已删除。
    </p>
    <div class="table-scroll">
      <table aria-label="角色操作记录">
        <thead>
          <tr>
            <th>时间（北京）</th>
            <th>操作者ID</th>
            <th>目标ID</th>
            <th>变化</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="e in events" :key="e.id">
            <td>
              {{
                new Date(e.created_at * 1000).toLocaleString("zh-CN", {
                  timeZone: "Asia/Shanghai",
                })
              }}
            </td>
            <td>{{ e.actor_id ?? "已删除" }}</td>
            <td>{{ e.target_id ?? "已删除" }}</td>
            <td>{{ label(e.previous_role) }} → {{ label(e.role) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="pagination">
      <button
        class="secondary"
        :disabled="busy || eventPage <= 1"
        @click="
          eventPage--;
          load();
        "
      >
        上一页记录</button
      ><span>第 {{ eventPage }} 页，共 {{ eventTotal }} 条</span
      ><button
        class="secondary"
        :disabled="busy || eventPage * 20 >= eventTotal"
        @click="
          eventPage++;
          load();
        "
      >
        下一页记录
      </button>
    </div>
  </section>
</template>
<style scoped>
.member-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 16px;
  margin: 20px 0;
}
.member-filters label {
  flex: 1 1 180px;
  margin: 0;
}
.member-target {
  display: grid;
  gap: 4px;
  margin: 0 0 20px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line);
}
.member-target strong {
  font-size: 1.125rem;
}
.member-consent {
  flex-direction: row;
  align-items: start;
}
.member-consent input {
  width: auto;
  margin-top: 5px;
}
.table-scroll table {
  min-width: 640px;
}
.table-scroll th,
.table-scroll td {
  white-space: nowrap;
}
.pagination {
  flex-wrap: wrap;
  gap: 10px;
}
p {
  max-width: 75ch;
  line-height: 1.7;
  overflow-wrap: anywhere;
}
</style>
