<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import {
  request,
  type TeamDetail,
  type ReviewProblem,
  type TeamAssignment,
} from "../api/client";
import ProblemLinksEditor from "./ProblemLinksEditor.vue";
const props = defineProps<{ team: TeamDetail; disabled?: boolean }>();
const emit = defineEmits<{ changed: []; busy: [value: boolean] }>();
const rows = ref<TeamAssignment[]>([]),
  page = ref(1),
  total = ref(0),
  status = ref("active");
const pending = ref(false),
  picking = ref(false),
  error = ref(""),
  message = ref("");
const links = ref<ReviewProblem[]>([]),
  assignee = ref(0),
  due = ref("");
const consentId = ref<number | null>(null);
let disposed = false;
onUnmounted(() => {
  disposed = true;
  emit("busy", false);
});
const labels: Record<string, string> = {
  pending: "待接收",
  accepted: "已接收",
  declined: "已拒绝",
  withdrawn: "已撤回",
};
const time = (n: number) =>
  new Date(n * 1000).toLocaleString("zh-CN", {
    timeZone: "Asia/Shanghai",
    hour12: false,
  });
function busy(value: boolean) {
  pending.value = value;
  emit("busy", value);
}
async function load() {
  if (pending.value) return;
  busy(true);
  error.value = "";
  rows.value = [];
  total.value = 0;
  consentId.value = null;
  try {
    const r = await request<TeamAssignment[]>(
      `/teams/${props.team.id}/assignments?status=${status.value}&page=${page.value}`,
    );
    if (!disposed) {
      rows.value = r.data;
      total.value = r.meta!.total;
    }
  } catch (e) {
    if (!disposed)
      error.value = `${(e as Error).message}；旧任务已清空，可重新读取。`;
  } finally {
    if (!disposed) busy(false);
  }
}
async function change(row?: TeamAssignment, action = "create") {
  if (pending.value || props.disabled || picking.value) return;
  if (action === "accept" && consentId.value !== row?.id) return;
  busy(true);
  error.value = "";
  message.value = "";
  try {
    const base = `/teams/${props.team.id}/assignments`;
    if (!row) {
      if (!links.value[0] || !assignee.value)
        throw new Error("请选择接收成员和一道个人题库题目");
      await request(base, "POST", {
        assignee_id: assignee.value,
        problem_id: links.value[0].problem_id,
        notes: links.value[0].notes,
        due_date: due.value || null,
      });
      if (disposed) return;
      links.value = [];
      assignee.value = 0;
      due.value = "";
      status.value = "active";
      page.value = 1;
    } else if (action === "archive") {
      await request(`${base}/${row.id}`, "PUT", {
        version: row.version,
        archived: !row.archived,
      });
    } else {
      await request(`${base}/${row.id}/response`, "POST", {
        version: row.version,
        action,
        ...(action === "accept" ? { consent: true } : {}),
      });
    }
    if (disposed) return;
    message.value =
      action === "accept"
        ? "已接收，仅共享该题真实AC进度；未创建个人训练计划。"
        : action === "create"
          ? "已派发，接收前不会读取成员训练进度。"
          : "操作已保存，撤回后立即停止共享，个人记录保留。";
    emit("changed");
    busy(false);
    await load();
  } catch (e) {
    if (!disposed)
      error.value = `${(e as Error).message}；输入保留。网络异常先刷新确认状态，写入不会自动重试。`;
  } finally {
    if (!disposed) busy(false);
  }
}
function turn(delta: number) {
  page.value += delta;
  load();
}
onMounted(load);
</script>
<template>
  <section class="assignments" aria-label="团队任务">
    <h3>团队任务</h3>
    <p class="muted">
      仅负责人和接收人可见。接收会在本人题库创建或复用同平台、同编号题目，并向负责人共享该题真实AC及来源；已有AC也会计入。可随时撤回，退出或被移除会停止共享。归档仅收起任务，不撤销已有授权。
    </p>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="message" role="status">{{ message }}</p>
    <details v-if="team.role === 'owner' && !team.archived">
      <summary>派发单题任务</summary>
      <form @submit.prevent="change()">
        <label
          >任务接收人<select
            v-model="assignee"
            aria-label="任务接收人"
            :disabled="pending || disabled || picking"
            required
          >
            <option :value="0" disabled>选择普通成员</option>
            <option
              v-for="m in team.members.filter((m) => m.role === 'member')"
              :key="m.user_id"
              :value="m.user_id"
            >
              {{ m.display_name }}（{{ m.username }}）
            </option>
          </select></label
        >
        <p v-if="team.members.length < 2" class="muted">
          请先邀请一名成员自愿加入，再派发任务。
        </p>
        <label
          >任务目标日期（北京时间，可空）<input
            v-model="due"
            type="date"
            min="2000-01-01"
            max="2100-12-31"
            aria-label="任务目标日期"
            :disabled="pending || disabled || picking"
        /></label>
        <ProblemLinksEditor
          v-model="links"
          :max-count="1"
          context-label="任务"
          notes-label="派发说明"
          :disabled="pending || disabled"
          @busy="picking = $event"
          @error="error = $event"
        />
        <p class="muted">
          仅派发题名、平台、编号及此处说明；不复制私人笔记、标签、难度或提交。题目与接收人派发后固定，错误任务可归档后重新派发。每队最多200项（含归档）。
        </p>
        <button
          :disabled="
            pending || disabled || picking || !assignee || links.length !== 1
          "
        >
          派发任务
        </button>
      </form>
    </details>
    <div class="task-actions">
      <label
        >任务范围<select
          v-model="status"
          aria-label="任务范围"
          :disabled="pending || disabled || picking"
          @change="
            page = 1;
            load();
          "
        >
          <option value="active">未归档</option>
          <option value="archived">已归档</option>
          <option value="all">全部</option>
        </select></label
      ><button
        class="secondary"
        :disabled="pending || disabled || picking"
        @click="load"
      >
        刷新任务
      </button>
    </div>
    <p v-if="pending" role="status">正在读取或保存任务…</p>
    <p v-else-if="!rows.length && !error" class="muted">
      当前范围暂无任务。成员仅看到派发给自己的任务。
    </p>
    <ol class="assignment-list">
      <li v-for="row in rows" :key="row.id" :data-task-id="row.id">
        <h4>{{ row.platform }} · {{ row.original_id }} · {{ row.title }}</h4>
        <p>
          {{ row.assignee_name }} · {{ labels[row.response] }} ·
          {{ row.archived ? "已归档" : "未归档" }} · 目标：{{
            row.due_date || "未设置"
          }}
        </p>
        <p class="task-notes">{{ row.notes || "尚未填写派发说明" }}</p>
        <p v-if="row.solved === null">进度未授权共享</p>
        <p v-else-if="row.solved">
          已AC · {{ time(row.first_ac_at!) }} · 来源：{{
            row.first_ac_source === "manual" ? "手工记录" : row.first_ac_source
          }}
        </p>
        <p v-else>
          尚无AC记录{{
            row.deadline_state === "overdue"
              ? " · 已逾期"
              : row.deadline_state === "today"
                ? " · 今日到期"
                : ""
          }}
        </p>
        <div v-if="row.can_respond" class="task-response">
          <template
            v-if="
              row.response !== 'accepted' && !row.archived && !team.archived
            "
            ><label class="checkbox"
              ><input
                type="checkbox"
                :checked="consentId === row.id"
                :disabled="pending || disabled || picking"
                @change="
                  consentId = ($event.target as HTMLInputElement).checked
                    ? row.id
                    : null
                "
              />我同意关联到本人题库，并仅向负责人共享该题真实AC及来源</label
            ><button
              :disabled="pending || disabled || picking || consentId !== row.id"
              @click="change(row, 'accept')"
            >
              接收并共享该题
            </button></template
          >
          <button
            v-if="row.response === 'accepted'"
            class="secondary"
            :disabled="pending || disabled || picking"
            @click="change(row, 'withdraw')"
          >
            撤回共享
          </button>
          <button
            v-else-if="row.response !== 'declined'"
            class="secondary"
            :disabled="pending || disabled || picking"
            @click="change(row, 'decline')"
          >
            拒绝任务
          </button>
        </div>
        <button
          v-if="team.role === 'owner'"
          class="secondary"
          :disabled="pending || disabled || picking"
          @click="change(row, 'archive')"
        >
          {{ row.archived ? "恢复任务" : "归档任务" }}
        </button>
      </li>
    </ol>
    <div class="task-actions">
      <span>第{{ page }}页 · 共{{ total }}项任务</span
      ><button
        class="secondary"
        :disabled="pending || disabled || picking || page <= 1"
        @click="turn(-1)"
      >
        上一页任务</button
      ><button
        class="secondary"
        :disabled="pending || disabled || picking || page * 20 >= total"
        @click="turn(1)"
      >
        下一页任务
      </button>
    </div>
  </section>
</template>
<style scoped>
.assignments {
  border-top: 1px solid var(--line);
  margin-block: 1.5rem;
  padding-top: 1.5rem;
}
h3,
h4 {
  margin: 0 0 0.5rem;
}
form {
  max-width: 70ch;
  padding-block: 1rem;
}
.task-actions {
  display: flex;
  align-items: end;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-block: 1rem;
}
.task-actions label {
  margin: 0;
}
.assignment-list {
  list-style: none;
  padding: 0;
}
.assignment-list > li {
  border-top: 1px solid var(--line);
  padding: 1.25rem 0;
  overflow-wrap: anywhere;
}
.task-notes {
  white-space: pre-wrap;
  max-width: 70ch;
}
.task-response {
  margin-block: 0.75rem;
}
.task-response button + button {
  margin-left: 0.75rem;
}
</style>
