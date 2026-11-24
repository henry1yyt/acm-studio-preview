<script setup lang="ts">
import { useAuth } from "../stores/auth";
import TrainingActionDialog from "./TrainingActionDialog.vue";
import TeamReviewsPanel from "./TeamReviewsPanel.vue";
import SharedTopicsPanel from "./SharedTopicsPanel.vue";
import AssignmentsPanel from "./AssignmentsPanel.vue";
import { nextTick, onMounted, onUnmounted, ref, shallowRef, computed } from "vue";
import {
  request,
  type TeamInfo,
  type TeamDetail,
  type TeamMember,
  type TeamEvent,
} from "../api/client";
const auth = useAuth();
const rows = ref<TeamInfo[]>([]),
  selected = ref<TeamDetail | null>(null),
  events = ref<TeamEvent[]>([]);
const total = ref(0),
  page = ref(1),
  status = ref("active"),
  q = ref("");
const ownBusy = ref(false),
  assignmentBusy = ref(false),
  sharedBusy = ref(false),
  reviewBusy = ref(false);
const busy = computed({
  get: () =>
    ownBusy.value ||
    assignmentBusy.value ||
    sharedBusy.value ||
    reviewBusy.value,
  set: (value: boolean) => {
    ownBusy.value = value;
  },
});
const error = ref(""),
  message = ref("");
const joinOpen = ref(false),
  originalForm = ref("");
const detailOpener = shallowRef<HTMLElement | null>(null);
const editTeamButton = ref<HTMLButtonElement | null>(null);
const roleLabel = (role: string) =>
  ({ owner: "队长", admin: "队内管理员", member: "队员" })[role] || role;
const manager = computed(
  () => selected.value?.role === "owner" || selected.value?.role === "admin",
);
const activity = ref<{
  day: string;
  checked_in: boolean;
  checked_member_ids: number[];
  entries: {
    id: number;
    actor: string;
    target: string;
    action: string;
    created_at: number;
  }[];
} | null>(null);
const code = ref(""),
  consent = ref(false),
  inviteCode = ref(""),
  leaveConfirmed = ref(false),
  removeTarget = ref<TeamMember | null>(null);
const form = ref<{
    id: number;
    title: string;
    description: string;
    archived: boolean;
    version: number;
  } | null>(null),
  titleInput = ref<HTMLInputElement | null>(null);
const formDirty = computed(() => !!form.value && JSON.stringify(form.value) !== originalForm.value);
let disposed = false;
onUnmounted(() => {
  disposed = true;
  inviteCode.value = "";
  code.value = "";
});
const time = (value: number | null | undefined) =>
  value
    ? new Date(value * 1000).toLocaleString("zh-CN", {
        timeZone: "Asia/Shanghai",
        hour12: false,
      })
    : "尚未生成";
const labels: Record<string, string> = {
  admin_grant: "任命队内管理员",
  admin_revoke: "取消队内管理员",
  owner_transfer: "移交队长",
  checkin: "开练打卡",
  cheer: "为队友加油",
  create: "创建团队",
  update: "修改或归档团队",
  invite_issue: "生成邀请码",
  invite_revoke: "撤销邀请码",
  join: "加入团队",
  leave: "退出团队",
  remove: "移除成员",
  task_create: "派发任务",
  task_archive: "归档或恢复任务",
  task_accept: "接收任务",
  task_decline: "拒绝任务",
  task_withdraw: "撤回任务共享",
  review_publish: "发布队内复盘",
  review_archive: "归档或恢复队内复盘",
  topic_publish: "发布共享专题",
  topic_archive: "归档或恢复共享专题",
};
async function assignmentChanged() {
  const id = selected.value?.id;
  if (!id) return;
  try {
    const r = await request<TeamDetail>(`/teams/${id}`);
    if (!disposed && selected.value?.id === id) {
      selected.value = r.data;
      await readActivity(r.data.id);
    }
  } catch {
    if (!disposed && selected.value?.id === id) {
      clearDetail();
      error.value = "团队状态读取失败，请刷新团队。";
    }
  }
}
function clearDetail(keep?: TeamDetail) {
  assignmentBusy.value = false;
  sharedBusy.value = false;
  reviewBusy.value = false;
  selected.value = keep ?? null;
  activity.value = null;
  form.value = null;
  events.value = [];
  inviteCode.value = "";
  leaveConfirmed.value = false;
  removeTarget.value = null;
}
async function load(keep?: TeamDetail) {
  busy.value = true;
  error.value = "";
  if (!keep) {
    rows.value = [];
    total.value = 0;
  }
  clearDetail(keep);
  try {
    const r = await request<TeamInfo[]>(
      `/teams?${new URLSearchParams({ status: status.value, q: q.value, page: String(page.value) })}`,
    );
    if (disposed) return;
    rows.value = r.data;
    total.value = r.meta!.total;
    if (keep) await readActivity(keep.id);
  } catch (e) {
    if (!disposed) error.value = (e as Error).message;
  } finally {
    if (!disposed) busy.value = false;
  }
}
async function read(id: number, event: MouseEvent) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  message.value = "";
  detailOpener.value = event.currentTarget as HTMLElement;
  clearDetail();
  try {
    const r = await request<TeamDetail>(`/teams/${id}`);
    if (!disposed) {
      selected.value = r.data;
      await readActivity(r.data.id);
    }
  } catch (e) {
    if (!disposed)
      error.value = `${(e as Error).message}；旧详情已清空，可重新读取。`;
  } finally {
    if (!disposed) busy.value = false;
  }
}
function edit(row?: TeamDetail) {
  if (!row) detailOpener.value = null;
  form.value = row
    ? {
        id: row.id,
        title: row.title,
        description: row.description,
        archived: row.archived,
        version: row.version,
      }
    : { id: 0, title: "", description: "", archived: false, version: 0 };
  inviteCode.value = "";
  error.value = "";
  message.value = "";
  originalForm.value = JSON.stringify(form.value);
  nextTick(() => titleInput.value?.focus());
}
function cancelEdit(close: () => void) {
  if (!selected.value) {
    close();
    return;
  }
  if (formDirty.value && !window.confirm("放弃未保存的团队资料？")) return;
  form.value = null;
  error.value = "";
  nextTick(() => editTeamButton.value?.focus());
}
async function save() {
  if (busy.value || !form.value) return;
  busy.value = true;
  error.value = "";
  message.value = "";
  const r = form.value;
  try {
    const result = await request<TeamDetail>(
      r.id ? `/teams/${r.id}` : "/teams",
      r.id ? "PUT" : "POST",
      {
        title: r.title,
        description: r.description,
        ...(r.id ? { version: r.version, archived: r.archived } : {}),
      },
    );
    if (disposed) return;
    if (!r.id) {
      q.value = "";
      page.value = 1;
      status.value = "all";
    }
    message.value =
      "团队已保存。归档会立即废止当前邀请码，已有成员仍可查看或退出。";
    await load(result.data);
  } catch (e) {
    if (!disposed)
      error.value = `${(e as Error).message}；草稿已保留。刷新会放弃草稿，网络异常请先确认团队状态再重试。`;
  } finally {
    if (!disposed) busy.value = false;
  }
}
async function join() {
  if (busy.value || !consent.value) return;
  busy.value = true;
  error.value = "";
  message.value = "";
  try {
    const r = await request<TeamDetail>("/teams/join", "POST", {
      code: code.value.trim(),
      consent: consent.value,
    });
    if (disposed) return;
    code.value = "";
    consent.value = false;
    joinOpen.value = false;
    status.value = "all";
    q.value = "";
    page.value = 1;
    message.value = "已加入团队。你可以随时退出自己参与的团队。";
    await load(r.data);
  } catch (e) {
    if (!disposed)
      error.value = `${(e as Error).message}；邀请码和选择已保留，网络异常时先刷新列表确认是否已加入。`;
  } finally {
    if (!disposed) busy.value = false;
  }
}
async function issue() {
  const team = selected.value;
  if (busy.value || !team) return;
  busy.value = true;
  error.value = "";
  message.value = "";
  inviteCode.value = "";
  try {
    const r = await request<{
      code: string;
      expires_at: number;
      version: number;
    }>(`/teams/${team.id}/invite`, "POST", { version: team.version });
    const current = await request<TeamDetail>(`/teams/${team.id}`);
    if (disposed) return;
    await load(current.data);
    if (disposed) return;
    inviteCode.value = r.data.code;
    message.value =
      "邀请码仅当前窗口显示一次，15分钟有效、限1人使用。刷新将清除本地明文。";
  } catch (e) {
    if (!disposed)
      error.value = `${(e as Error).message}；请刷新确认邀请码状态，写入不会自动重试。`;
  } finally {
    if (!disposed) busy.value = false;
  }
}
async function change(action: "revoke" | "leave" | "remove") {
  const team = selected.value;
  if (busy.value || !team) return;
  const target = removeTarget.value;
  if (
    (action === "leave" && !leaveConfirmed.value) ||
    (action === "remove" && !target)
  )
    return;
  busy.value = true;
  error.value = "";
  message.value = "";
  inviteCode.value = "";
  const path =
    action === "revoke"
      ? `/teams/${team.id}/invite`
      : action === "leave"
        ? `/teams/${team.id}/leave`
        : `/teams/${team.id}/members/${target!.user_id}`;
  try {
    const result = await request<TeamDetail>(
      path,
      action === "leave" ? "POST" : "DELETE",
      { version: team.version },
    );
    if (disposed) return;
    message.value =
      action === "leave"
        ? "已退出团队，队内名册不再列出你。"
        : action === "remove"
          ? "成员已移除。再次加入需要新的邀请码。"
          : "邀请码已撤销。";
    await load(action === "leave" ? undefined : result.data);
  } catch (e) {
    if (!disposed)
      error.value = `${(e as Error).message}；请刷新核对团队或成员状态，操作不会自动重试。`;
  } finally {
    if (!disposed) busy.value = false;
  }
}
async function history() {
  if (busy.value || !selected.value) return;
  const id = selected.value.id;
  busy.value = true;
  error.value = "";
  events.value = [];
  try {
    const r = await request<TeamEvent[]>(`/teams/${id}/events?size=200`);
    if (!disposed) events.value = r.data;
  } catch (e) {
    if (!disposed)
      error.value = `${(e as Error).message}；旧记录已清空，可重新读取。`;
  } finally {
    if (!disposed) busy.value = false;
  }
}
const activityError = ref("");
async function readActivity(id: number) {
  activityError.value = "";
  try {
    const r = await request<NonNullable<typeof activity.value>>(
      `/teams/${id}/activity`,
    );
    if (!disposed && selected.value?.id === id) activity.value = r.data;
  } catch (e) {
    if (!disposed && selected.value?.id === id)
      activityError.value = (e as Error).message;
  }
}
async function cheer(user_id: number) {
  if (busy.value || !selected.value) return;
  busy.value = true;
  activityError.value = "";
  try {
    const r = await request<NonNullable<typeof activity.value>>(
      `/teams/${selected.value.id}/activity`,
      "POST",
      { action: "cheer", user_id },
    );
    if (!disposed) {
      activity.value = r.data;
      message.value = "已为队友加油！每分钟可发送一次。";
    }
  } catch (e) {
    if (!disposed) activityError.value = (e as Error).message;
  } finally {
    if (!disposed) busy.value = false;
  }
}
async function setRole(member: TeamMember) {
  if (
    busy.value ||
    !selected.value ||
    !window.confirm(
      `确认${member.role === "admin" ? "取消" : "任命"} ${member.display_name} 的队内管理员身份？`,
    )
  )
    return;
  await management(`/members/${member.user_id}/role`, "PUT", {
    role: member.role === "admin" ? "member" : "admin",
  });
}
async function transfer(member: TeamMember) {
  if (
    busy.value ||
    !selected.value ||
    !window.confirm(
      `确认将队长移交给 ${member.display_name}？你将成为普通队员，当前邀请码会失效。`,
    )
  )
    return;
  await management("/transfer", "POST", {
    user_id: member.user_id,
    consent: true,
  });
}
async function management(path: string, method: string, body: object) {
  const team = selected.value;
  if (!team) return;
  busy.value = true;
  error.value = "";
  try {
    const r = await request<TeamDetail>(`/teams/${team.id}${path}`, method, {
      ...body,
      version: team.version,
    });
    if (!disposed) {
      message.value = "团队权限已更新。";
      await load(r.data);
    }
  } catch (e) {
    if (!disposed)
      error.value = `${(e as Error).message}；请刷新核对团队状态。`;
  } finally {
    if (!disposed) busy.value = false;
  }
}
function filter() {
  page.value = 1;
  message.value = "";
  load();
}
function turn(delta: number) {
  page.value += delta;
  load();
}
onMounted(() => load());
</script>
<template>
  <section class="panel teams-panel" :aria-busy="busy">
    <div class="team-heading">
      <div>
        <h2>组织一起训练的伙伴</h2>
        <p class="muted">
          每人最多创建5个、参与20个团队（含归档），每队最多30人。支持团队分组、自愿接收的单题任务及共享专题的独立导入。
        </p>
      </div>
      <div class="team-actions">
        <button
          class="secondary"
          :disabled="busy"
          @click="
            joinOpen = true;
            detailOpener = null;
            error = '';
          "
        >
          输入团队码加入</button
        ><button class="button" :disabled="busy" @click="edit()">
          创建团队
        </button>
      </div>
    </div>
    <TrainingActionDialog
      v-if="joinOpen"
      title="通过团队码加入"
      :busy="busy"
      @close="joinOpen = false"
    >
      <form id="team-join-form" @submit.prevent="join">
        <label
          >团队码（一次性邀请码）<input
            v-model="code"
            aria-label="团队码（一次性邀请码）"
            maxlength="41"
            required
            autocomplete="off"
            spellcheck="false"
            :disabled="busy" /></label
        ><label class="checkbox"
          ><input
            v-model="consent"
            type="checkbox"
            required
            :disabled="busy"
          />我同意向队内成员展示账号名和显示名</label
        >
        <p class="muted">
          团队名册仅队内可见。加入不会开放个人题库、提交、统计，也不会修改公开授权。
        </p>
      </form>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <template #footer="{ close }"
        ><button
          type="button"
          class="secondary"
          :disabled="busy"
          @click="close"
        >
          取消</button
        ><button
          form="team-join-form"
          class="button"
          :disabled="busy || !consent"
        >
          加入团队
        </button></template
      >
    </TrainingActionDialog>
    <form class="team-filters" @submit.prevent="filter">
      <label
        >状态<select
          v-model="status"
          aria-label="团队状态"
          :disabled="busy"
          @change="filter"
        >
          <option value="active">未归档</option>
          <option value="archived">已归档</option>
          <option value="all">全部</option>
        </select></label
      ><label
        >查找团队<input
          v-model="q"
          aria-label="查找团队"
          maxlength="100"
          :disabled="busy" /></label
      ><button class="secondary" :disabled="busy">筛选团队</button
      ><button type="button" class="secondary" :disabled="busy" @click="load()">
        刷新团队
      </button>
    </form>
    <p class="muted">
      刷新、切换团队或列表会放弃未保存编辑，并清除当前窗口的邀请码明文。
    </p>
    <p v-if="error && !selected && !form && !joinOpen" role="alert" class="error">{{ error }}</p>
    <p v-if="message && !selected && !form && !joinOpen" role="status" class="success">{{ message }}</p>
    <p v-if="busy" role="status">正在读取或保存团队…</p>
    <p v-else-if="!error && !rows.length" class="empty">
      当前范围暂无团队。可创建团队，或使用负责人提供的邀请码自愿加入。
    </p>
    <ul class="team-list">
      <li v-for="row in rows" :key="row.id" :data-team-id="row.id">
        <div>
          <h3>{{ row.title }}</h3>
          <p class="muted">
            {{ roleLabel(row.role) }} · {{ row.member_count }}人 ·
            {{ row.archived ? "已归档" : "未归档" }}
          </p>
        </div>
        <button
          class="secondary"
          :aria-label="`查看团队（${row.id}）`"
          :disabled="busy"
          aria-haspopup="dialog"
          @click="read(row.id, $event)"
        >
          查看团队
        </button>
      </li>
    </ul>
    <TrainingActionDialog
      v-if="form || selected"
      :title="form ? (form.id ? '编辑团队' : '创建团队') : '团队详情'"
      :busy="busy"
      :wide="!!selected"
      :dirty="formDirty"
      :return-focus="detailOpener"
      @close="clearDetail()"
    >
      <form v-if="form" id="team-editor-form" class="team-editor" @submit.prevent="save">
        <label
          >团队名称<input
            ref="titleInput"
            v-model="form.title"
            aria-label="团队名称"
            required
            maxlength="80"
            :disabled="busy" /></label
        ><label
          >团队说明<textarea
            v-model="form.description"
            aria-label="团队说明"
            maxlength="2000"
            rows="3"
            :disabled="busy"
          ></textarea></label
        ><label v-if="form.id && selected?.role === 'owner'" class="checkbox"
          ><input
            v-model="form.archived"
            type="checkbox"
            :disabled="busy"
          />归档团队</label
        >
        <p class="muted">
          创建者为队长，可任命队内管理员、移交队长及归档团队。管理员可编辑资料、邀请成员和管理普通队员；队员可自愿接收任务和为队友加油。团队身份不改变网站账号权限。
        </p>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
      </form>
      <template v-if="!form">
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <p v-if="message" class="success" role="status">{{ message }}</p>
      </template>
      <section v-if="selected" v-show="!form" class="team-detail" aria-label="团队详情">
        <div class="team-heading">
          <div>
            <h3>{{ selected.title }}</h3>
            <p>
              你是{{ roleLabel(selected.role) }} · {{ selected.member_count }}人 ·
              {{ selected.archived ? "已归档" : "未归档" }}
            </p>
          </div>
          <button
            v-if="manager"
            ref="editTeamButton"
            class="secondary"
            :disabled="busy"
            @click="edit(selected)"
          >
            编辑团队
          </button>
        </div>
        <p class="team-text">{{ selected.description || "尚未填写团队说明" }}</p>
        <section class="team-learning" aria-label="一起开练">
          <div class="team-heading">
            <div>
              <h4>一起开练</h4>
              <p v-if="activity" class="muted">
                {{ activity.day }} · {{ activity.checked_member_ids.length }}/{{
                  selected.member_count
                }}
                人已签到
              </p>
              <p v-else-if="!activityError" class="muted">正在读取队员签到…</p>
            </div>
          </div>
          <p v-if="activityError" class="error" role="alert">
            {{ activityError }}
          </p>
          <button
            class="text-button"
            :disabled="busy"
            @click="readActivity(selected.id)"
          >
            刷新队内动态
          </button>
          <ul class="activity-list">
            <li v-for="item in activity?.entries" :key="item.id">
              {{ item.actor }}
              {{
                item.action === "checkin"
                  ? "开始今天的训练了"
                  : `为 ${item.target} 加油：一起再过一题！`
              }}
              <time>{{ time(item.created_at) }}</time>
            </li>
          </ul>
        </section>
        <AssignmentsPanel
          :key="selected.id"
          :team="selected"
          :disabled="busy"
          @changed="assignmentChanged"
          @busy="assignmentBusy = $event"
        />
        <SharedTopicsPanel
          :key="selected.id"
          :team="selected"
          :disabled="busy"
          @changed="assignmentChanged"
          @busy="sharedBusy = $event"
        />
        <TeamReviewsPanel
          :key="selected.id"
          :team="selected"
          :disabled="busy"
          @changed="assignmentChanged"
          @busy="reviewBusy = $event"
        />
        <h4>队内名册</h4>
        <ul class="member-list">
          <li
            v-for="m in selected.members"
            :key="m.user_id"
            :data-member-id="m.user_id"
          >
            <span
              >{{ m.display_name }}（{{ m.username }}） · {{ roleLabel(m.role)
              }}<template v-if="activity?.checked_member_ids.includes(m.user_id)">
                · 今日已签到</template
              ></span
            >
            <div class="member-actions">
              <button
                v-if="selected.role === 'owner' && m.role !== 'owner'"
                class="secondary"
                :disabled="busy || selected.archived"
                @click="setRole(m)"
              >
                {{ m.role === "admin" ? "取消管理员" : "设为管理员" }}
              </button>
              <button
                v-if="selected.role === 'owner' && m.role !== 'owner'"
                class="text-button"
                :disabled="busy || selected.archived"
                @click="transfer(m)"
              >
                移交队长
              </button>
              <button
                v-if="m.user_id !== auth.user?.id"
                class="secondary"
                :disabled="busy || selected.archived"
                @click="cheer(m.user_id)"
              >
                为队友加油
              </button>
              <button
                v-if="
                  manager &&
                  m.role !== 'owner' &&
                  (selected.role === 'owner' || m.role === 'member')
                "
                class="secondary"
                :aria-label="`移除成员（${m.user_id}）`"
                :disabled="busy"
                @click="removeTarget = m"
              >
                移除成员
              </button>
            </div>
          </li>
        </ul>
        <div
          v-if="removeTarget"
          role="group"
          aria-label="确认移除成员"
          class="member-confirm"
        >
          <p>
            确认移除{{ removeTarget.display_name }}（{{
              removeTarget.username
            }}）？移除后，对方将无法查看团队，再次加入需要新邀请码。
          </p>
          <button class="secondary" :disabled="busy" @click="change('remove')">
            确认移除</button
          ><button
            class="secondary"
            :disabled="busy"
            @click="removeTarget = null"
          >
            取消移除
          </button>
        </div>
        <template v-if="manager"
          ><h4>邀请成员</h4>
          <p class="muted">
            队长或队内管理员可生成团队码。每次生成间隔60秒，当前码会被替换。15分钟有效、限1人使用，使用或撤销后立即失效。
          </p>
          <p>
            当前邀请码：{{
              selected.invitation?.active ? "有效" : "未生效或已失效"
            }}
            · 到期（北京时间）：{{ time(selected.invitation?.expires_at) }}
          </p>
          <div class="team-actions">
            <button
              class="secondary"
              :disabled="busy || selected.archived"
              @click="issue"
            >
              生成一次性邀请码</button
            ><button
              class="secondary"
              :disabled="busy || !selected.invitation?.active"
              @click="change('revoke')"
            >
              撤销邀请码
            </button>
          </div>
          <label v-if="inviteCode"
            >当前窗口邀请码<input
              :value="inviteCode"
              aria-label="当前窗口邀请码"
              readonly
              autocomplete="off"
              spellcheck="false"
          /></label>
          <p v-if="inviteCode" class="muted">
            请只交给希望邀请的成员；本页刷新后无法找回明文。
          </p>
          <h4>管理记录</h4>
          <p class="muted">
            队长和队内管理员可读，最多保留最近200条；不包含邀请码明文或个人训练内容，不替代长期审计归档。
          </p>
          <button class="secondary" :disabled="busy" @click="history">
            读取管理记录
          </button>
          <ol class="team-events">
            <li v-for="e in events" :key="e.id">
              {{ time(e.created_at) }} · {{ labels[e.action] || e.action }} ·
              操作成员#{{ e.actor_id ?? "已删除"
              }}<span v-if="e.subject_user_id">
                · 涉及成员#{{ e.subject_user_id }}</span
              >
              · 版本{{ e.team_version }}
            </li>
          </ol></template
        >
        <form v-if="selected.role !== 'owner'" @submit.prevent="change('leave')">
          <label class="checkbox"
            ><input
              v-model="leaveConfirmed"
              type="checkbox"
              required
              :disabled="busy"
            />我确认退出当前团队</label
          ><button class="secondary" :disabled="busy || !leaveConfirmed">
            退出团队
          </button>
        </form>
      </section>
      <template #footer="{ close }">
        <template v-if="form">
          <button type="button" class="secondary" :disabled="busy" @click="cancelEdit(close)">
            {{ selected ? "返回团队详情" : "取消" }}
          </button>
          <button type="submit" form="team-editor-form" class="button" :disabled="busy">保存团队</button>
        </template>
        <button v-else type="button" class="secondary" :disabled="busy" @click="close">返回团队列表</button>
      </template>
    </TrainingActionDialog>
    <div class="pagination">
      <span>第{{ page }}页 · 共{{ total }}个团队</span
      ><button
        class="secondary"
        :disabled="busy || page <= 1"
        @click="turn(-1)"
      >
        上一页团队</button
      ><button
        class="secondary"
        :disabled="busy || page * 20 >= total"
        @click="turn(1)"
      >
        下一页团队
      </button>
    </div>
  </section>
</template>
<style scoped>
.member-actions,
.team-heading,
.team-filters,
.team-actions {
  display: flex;
  gap: 1rem;
  align-items: flex-start;
}
.member-actions {
  flex-wrap: wrap;
  justify-content: flex-end;
}
.team-learning {
  margin-block: 1.5rem;
  padding-block: 1rem;
  border-block: 1px solid var(--line);
}
.activity-list {
  padding-left: 1.25rem;
  max-height: 12rem;
  overflow: auto;
}
.activity-list time {
  display: block;
  color: var(--muted);
  font-size: 0.8rem;
}
.team-heading {
  justify-content: space-between;
}
.team-heading button {
  flex-shrink: 0;
}
h2,
h3 {
  margin: 0 0 0.5rem;
}
.team-heading p {
  max-width: 65ch;
}
.team-editor {
  max-width: 70ch;
  padding: 0;
  margin: 0;
}
.team-filters {
  flex-wrap: wrap;
  align-items: end;
  margin-block: 1.5rem;
}
.team-filters label {
  margin: 0;
}
textarea {
  width: 100%;
  resize: vertical;
}
.team-list,
.member-list {
  list-style: none;
  padding: 0;
}
.team-list > li,
.member-list > li {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 0;
  border-top: 1px solid var(--line);
  overflow-wrap: anywhere;
}
.team-list button,
.member-list button {
  align-self: start;
  flex-shrink: 0;
}
.team-detail {
  border-top: 1px solid var(--line);
  padding-top: 1.5rem;
  overflow-wrap: anywhere;
}
.team-text {
  white-space: pre-wrap;
  max-width: 70ch;
}
.team-events {
  max-height: 22rem;
  overflow: auto;
  padding-left: 1.5rem;
}
.team-events li {
  margin-block: 0.75rem;
}
.member-confirm {
  margin-block: 1rem;
}
.member-confirm button + button {
  margin-left: 0.75rem;
}
.pagination {
  flex-wrap: wrap;
}
@media (max-width: 600px) {
  .team-heading,
  .team-actions {
    flex-wrap: wrap;
  }
  .team-filters label {
    min-width: 0;
    flex: 1 1 130px;
  }
  .team-list > li,
  .member-list > li {
    flex-wrap: wrap;
  }
  .pagination > span {
    flex-basis: 100%;
  }
}
</style>
