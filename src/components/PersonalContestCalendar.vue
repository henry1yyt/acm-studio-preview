<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from "vue";
import { request, type OfficialEventDraft } from "../api/client";
import OfficialContests from "./OfficialContests.vue";
import EventWorkspace from "./EventWorkspace.vue";
import TrainingActionDialog from "./TrainingActionDialog.vue";
const emit = defineEmits<{ close: [] }>();
const workspaceId = ref<number | null>(null);
const pendingDraft = ref<OfficialEventDraft | null>(null);
const editorTitle = ref<HTMLInputElement | null>(null);
const createButton = ref<HTMLButtonElement | null>(null);
const confirmation = ref<HTMLElement | null>(null);

async function offerDraft(value: OfficialEventDraft) {
  if (busy.value) return;
  if (form.value) {
    pendingDraft.value = value;
    await nextTick();
    confirmation.value?.scrollIntoView({ block: "start" });
    confirmation.value
      ?.querySelector<HTMLButtonElement>("button")
      ?.focus({ preventScroll: true });
  } else applyDraft(value);
}
async function applyDraft(value: OfficialEventDraft) {
  if (busy.value) return;
  const d = value.draft;
  workspaceId.value = null;
  pendingDraft.value = null;
  rows.value = [];
  total.value = 0;
  month.value = local(d.starts_at).slice(0, 7);
  status.value = "active";
  platform.value = "";
  q.value = "";
  page.value = 1;
  form.value = {
    title: d.title,
    platform: d.platform,
    contest_ref: d.contest_ref,
    starts: local(d.starts_at),
    ends: local(d.ends_at),
    notes: d.notes,
    archived: false,
  };
  formBaseline.value = "";
  error.value = "";
  message.value =
    "已填入私人草稿，尚未保存；请检查标题与时间，再点击保存日程。官方改期不会自动更新此安排。" +
    (value.titleShortened
      ? "标题已按120字上限缩短，完整名称保留在备注中，可修改。"
      : "");
  await nextTick();
  editorTitle.value?.focus();
}
type Event = {
  id: number;
  title: string;
  platform: string;
  contest_ref: string;
  starts_at: number;
  ends_at: number;
  notes: string;
  archived: boolean;
  version: number;
  source: string;
};
type Draft = {
  id?: number;
  title: string;
  platform: string;
  contest_ref: string;
  starts: string;
  ends: string;
  notes: string;
  archived: boolean;
  version?: number;
};
const platforms = [
  "codeforces",
  "atcoder",
  "luogu",
  "nowcoder",
  "qoj",
  "manual",
];
const cstDate = () =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
const month = ref(cstDate().slice(0, 7)),
  status = ref("active"),
  platform = ref(""),
  q = ref(""),
  page = ref(1),
  total = ref(0);
const rows = ref<Event[]>([]),
  form = ref<Draft | null>(null),
  busy = ref(false),
  error = ref(""),
  message = ref("");
const formBaseline = ref("");
const dirty = computed(() => !!form.value && JSON.stringify(form.value) !== formBaseline.value);
const heading = computed(() => {
  if (workspaceId.value) return "日程详情与复盘";
  if (!form.value) return "我的日程与复盘";
  return form.value.id ? "编辑比赛日程" : "新建比赛日程";
});
let alive = true;
onUnmounted(() => {
  alive = false;
});
function local(value: number) {
  return new Date(value * 1000 + 8 * 3600000).toISOString().slice(0, 19);
}
function stamp(value: string) {
  return Math.floor(Date.parse(value + "+08:00") / 1000);
}
function display(value: number) {
  return local(value).replace("T", " ");
}
function open(row?: Event) {
  pendingDraft.value = null;
  workspaceId.value = null;
  error.value = "";
  message.value = "";
  const date =
    month.value === cstDate().slice(0, 7) ? cstDate() : month.value + "-01";
  form.value = row
    ? {
        id: row.id,
        title: row.title,
        platform: row.platform,
        contest_ref: row.contest_ref,
        starts: local(row.starts_at),
        ends: local(row.ends_at),
        notes: row.notes,
        archived: row.archived,
        version: row.version,
      }
    : {
        title: "",
        platform: "manual",
        contest_ref: "",
        starts: date + "T10:00:00",
        ends: date + "T12:00:00",
        notes: "",
        archived: false,
      };
  formBaseline.value = JSON.stringify(form.value);
  void nextTick(() => editorTitle.value?.focus());
}
async function load() {
  if (busy.value) return;
  busy.value = true;
  pendingDraft.value = null;
  workspaceId.value = null;
  rows.value = [];
  total.value = 0;
  form.value = null;
  error.value = "";
  message.value = "";
  const params = new URLSearchParams({
    month: month.value,
    status: status.value,
    q: q.value,
    page: String(page.value),
  });
  if (platform.value) params.set("platform", platform.value);
  try {
    const r = await request<Event[]>(`/contest-events?${params}`);
    if (alive) {
      rows.value = r.data;
      total.value = r.meta!.total;
    }
  } catch (e) {
    if (alive) error.value = (e as Error).message;
  } finally {
    if (alive) busy.value = false;
  }
}
function filter() {
  page.value = 1;
  load();
}
function turn(delta: number) {
  if (!/^(20\d{2}|2100)-(0[1-9]|1[0-2])$/.test(month.value)) {
    error.value = "请先选择有效月份。";
    return;
  }
  const date = new Date(month.value + "-01T00:00:00Z");
  date.setUTCMonth(date.getUTCMonth() + delta);
  const value = date.toISOString().slice(0, 7);
  if (value < "2000-01" || value > "2100-12") return;
  month.value = value;
  filter();
}
async function save() {
  if (busy.value || !form.value) return;
  const f = form.value,
    start = stamp(f.starts),
    end = stamp(f.ends);
  error.value = "";
  message.value = "";
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end <= start ||
    end - start > 31 * 86400
  ) {
    error.value = "结束须晚于开始，单条时段最长31天。";
    return;
  }
  busy.value = true;
  try {
    const data = {
      title: f.title,
      platform: f.platform,
      contest_ref: f.contest_ref,
      starts_at: start,
      ends_at: end,
      notes: f.notes,
      ...(f.id ? { version: f.version, archived: f.archived } : {}),
    };
    const row = (
      await request<Event>(
        "/contest-events" + (f.id ? "/" + f.id : ""),
        f.id ? "PUT" : "POST",
        data,
      )
    ).data;
    if (!alive) return;
    open(row);
    rows.value = [];
    total.value = 0;
    message.value =
      "日程已保存，仅自己可见。可筛选与刷新列表查看；不会发送提醒或创建成绩。";
  } catch (e) {
    if (alive)
      error.value =
        (e as Error).message + "；编辑已保留，写入不会自动重试，请先重读核对。";
  } finally {
    if (alive) busy.value = false;
  }
}
async function reread() {
  if (busy.value || !form.value?.id) return;
  if (dirty.value && !window.confirm("放弃未保存的日程修改并重读？")) return;
  const id = form.value.id;
  workspaceId.value = null;
  busy.value = true;
  error.value = "";
  message.value = "";
  try {
    const row = (await request<Event>(`/contest-events/${id}`)).data;
    if (alive) open(row);
  } catch (e) {
    if (alive) error.value = (e as Error).message;
  } finally {
    if (alive) busy.value = false;
  }
}
async function backToList() {
  if (dirty.value && !window.confirm("放弃未保存的日程修改？")) return;
  await load();
  if (alive) createButton.value?.focus();
}
async function backToEditor() {
  workspaceId.value = null;
  await nextTick();
  editorTitle.value?.focus();
}
onMounted(load);
</script>
<template>
  <TrainingActionDialog :title="heading" :busy="busy" :dirty="dirty" wide @close="emit('close')">
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="message" role="status">{{ message }}</p>
    <section v-if="pendingDraft" ref="confirmation" class="draft-confirm" aria-label="替换日程草稿确认">
      <h3>将替换当前日程编辑</h3>
      <p>确认后将放弃当前未保存的修改，已保存日程保持原样。</p>
      <p>{{ pendingDraft.draft.title }}</p>
      <div class="calendar-toolbar">
        <button :disabled="busy" @click="applyDraft(pendingDraft)">确认替换为新草稿</button>
        <button class="secondary" :disabled="busy" @click="pendingDraft = null">取消，保留当前编辑</button>
      </div>
    </section>
    <div v-show="!form">
      <details class="workspace-disclosure">
        <summary>
          <span>查看 Codeforces 官方赛程</span
          ><span class="disclosure-hint">选择比赛，填入私人日程草稿</span>
        </summary>
        <OfficialContests :draft-disabled="busy" @draft="offerDraft" />
      </details>
      <section class="contest-calendar" aria-label="个人比赛日历">
        <h2>个人比赛日历</h2>
        <p class="muted">
          本人填写的比赛安排，仅自己可见。所有时间均为北京时间；不是官方赛程，不自动同步、不报名或提醒。
        </p>
        <div class="calendar-toolbar">
          <button
            class="button secondary"
            :disabled="busy || month <= '2000-01'"
            @click="turn(-1)"
          >
            上个月
          </button>
          <label
            >查看月份<input
              v-model="month"
              aria-label="查看月份"
              type="month"
              min="2000-01"
              max="2100-12"
              :disabled="busy"
              @change="filter"
          /></label>
          <button
            class="button secondary"
            :disabled="busy || month >= '2100-12'"
            @click="turn(1)"
          >
            下个月
          </button>
          <button
            class="button secondary"
            :disabled="busy"
            @click="
              month = cstDate().slice(0, 7);
              filter();
            "
          >
            本月
          </button>
        </div>
        <form class="calendar-toolbar" @submit.prevent="filter">
          <label
            >归档状态<select
              v-model="status"
              aria-label="归档状态"
              :disabled="busy"
            >
              <option value="active">未归档</option>
              <option value="archived">已归档</option>
              <option value="all">全部状态</option>
            </select></label
          >
          <label
            >筛选平台<select
              v-model="platform"
              aria-label="筛选平台"
              :disabled="busy"
            >
              <option value="">全部平台</option>
              <option v-for="p in platforms" :key="p" :value="p">{{ p }}</option>
            </select></label
          >
          <label
            >查找日程<input
              v-model="q"
              aria-label="查找日程"
              maxlength="100"
              :disabled="busy"
              placeholder="标题或赛事标识"
          /></label>
          <button class="button secondary" :disabled="busy">筛选与刷新</button>
          <button ref="createButton" class="button" type="button" :disabled="busy" @click="open()">
            新建比赛日程
          </button>
        </form>
        <p class="muted">显示与所选月份相交的所有日程。</p>
        <p v-if="busy" role="status">正在读取或保存…</p>
        <p v-else-if="!rows.length">当前列表暂无日程。保存后可刷新列表查看。</p>
        <article v-for="row in rows" :key="row.id" class="calendar-entry">
          <h3>{{ row.title }}</h3>
          <p>{{ display(row.starts_at) }} — {{ display(row.ends_at) }}</p>
          <p class="muted">
            手工安排 · {{ row.platform
            }}{{ row.contest_ref ? " · " + row.contest_ref : "" }} ·
            {{ row.archived ? "已归档" : "未归档" }}
          </p>
          <p v-if="row.notes" class="calendar-notes">{{ row.notes }}</p>
          <button class="button secondary" :disabled="busy" @click="open(row)">
            编辑日程
          </button>
        </article>
        <div class="calendar-toolbar">
          <button
            class="button secondary"
            :disabled="busy || page <= 1"
            @click="
              page--;
              load();
            "
          >
            上一页日程</button
          ><span>第 {{ page }} 页 · {{ total }} 条</span
          ><button
            class="button secondary"
            :disabled="busy || page * 20 >= total"
            @click="
              page++;
              load();
            "
          >
            下一页日程
          </button>
        </div>
      </section>
    </div>
    <section
      v-if="form"
      v-show="!workspaceId"
      class="calendar-editor"
      aria-label="比赛日程编辑"
    >
      <p v-if="form.id" class="muted">
        版本 {{ form.version }}；重读会放弃当前未保存编辑。
      </p>
      <form id="contest-event-form" @submit.prevent="save">
        <fieldset :disabled="busy">
          <label
            >比赛标题<input
              ref="editorTitle"
              v-model="form.title"
              aria-label="比赛标题"
              required
              maxlength="120"
          /></label>
          <div class="calendar-fields">
            <label
              >比赛平台<select v-model="form.platform" aria-label="比赛平台">
                <option v-for="p in platforms" :key="p" :value="p">
                  {{ p }}
                </option>
              </select></label
            ><label
              >赛事标识<input
                v-model="form.contest_ref"
                aria-label="赛事标识"
                maxlength="120"
                placeholder="可选；不认证或读取上游比赛"
            /></label>
          </div>
          <div class="calendar-fields">
            <label
              >开始（北京时间）<input
                v-model="form.starts"
                aria-label="开始（北京时间）"
                type="datetime-local"
                step="1"
                min="2000-01-01T00:00"
                max="2100-12-31T23:59:59"
                required /></label
            ><label
              >结束（北京时间）<input
                v-model="form.ends"
                aria-label="结束（北京时间）"
                type="datetime-local"
                step="1"
                min="2000-01-01T00:00"
                max="2101-01-01T00:00"
                required
            /></label>
          </div>
          <label
            >日程备注<textarea
              v-model="form.notes"
              aria-label="日程备注"
              maxlength="2000"
              rows="4"
            ></textarea>
          </label>
          <label v-if="form.id"
            ><input v-model="form.archived" type="checkbox" /> 归档日程</label
          >
        </fieldset>
      </form>
      <div v-if="form.id" class="calendar-toolbar">
        <button class="button secondary" type="button" :disabled="busy" @click="reread">重读已保存日程</button>
        <button class="button secondary" type="button" :disabled="busy" @click="workspaceId = form.id">
          查看已保存日程详情与复盘（保留编辑）
        </button>
      </div>
    </section>
    <EventWorkspace v-if="workspaceId" :key="workspaceId" :event-id="workspaceId" @busy="busy = $event" />
    <template #footer="{ close }">
      <button v-if="workspaceId" type="button" class="secondary" :disabled="busy" @click="backToEditor">返回日程编辑</button>
      <template v-else-if="form">
        <button type="button" class="secondary" :disabled="busy" @click="backToList">返回日程列表</button>
        <button type="submit" form="contest-event-form" class="button" :disabled="busy">保存日程</button>
      </template>
      <button v-else type="button" class="secondary" :disabled="busy" @click="close">关闭</button>
    </template>
  </TrainingActionDialog>
</template>
<style scoped>
.calendar-toolbar,
.calendar-fields {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: end;
  margin: 18px 0;
}
.calendar-toolbar label,
.calendar-fields label {
  flex: 1 1 180px;
  margin: 0;
}
label {
  display: block;
  margin: 14px 0;
}
input:not([type="checkbox"]),
select,
textarea {
  display: block;
  width: 100%;
  margin-top: 6px;
  min-width: 0;
}
input[type="checkbox"] {
  width: auto;
  margin-right: 6px;
}
.calendar-entry {
  border-top: 1px solid var(--line);
  margin-top: 24px;
  padding-top: 20px;
  overflow-wrap: anywhere;
}
.calendar-notes {
  white-space: pre-wrap;
  max-width: 75ch;
}
fieldset {
  border: 0;
  padding: 0;
  margin: 0;
  min-width: 0;
}
.button.secondary:hover:not(:disabled) {
  background: var(--surface-muted);
  color: var(--ink);
}
</style>
