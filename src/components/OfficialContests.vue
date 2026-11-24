<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import {
  request,
  type OfficialEventDraft,
  type PersonalEventDraft,
} from "../api/client";

defineProps<{ draftDisabled?: boolean }>();
const emit = defineEmits<{ draft: [value: OfficialEventDraft] }>();
type Contest = {
  id: number;
  name: string;
  type: string;
  phase: string;
  starts_at: number | null;
  ends_at: number | null;
  duration_seconds: number;
  url: string;
  event_draft: PersonalEventDraft | null;
};
type Schedule = {
  source: string;
  fetched_at: number;
  expires_at: number;
  contests: Contest[];
};
const phases: Record<string, string> = {
  BEFORE: "尚未开始",
  CODING: "比赛中",
  PENDING_SYSTEM_TEST: "等待系统测试",
  SYSTEM_TEST: "系统测试中",
};
const phase = ref("all"),
  page = ref(1),
  total = ref(0),
  busy = ref(false),
  error = ref("");
const schedule = ref<Schedule | null>(null);
let alive = true;
onUnmounted(() => {
  alive = false;
});
function time(value: number | null) {
  return value === null
    ? "时间待定"
    : new Intl.DateTimeFormat("zh-CN", {
        timeZone: "Asia/Shanghai",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(new Date(value * 1000));
}
function duration(value: number) {
  if (!value) return "时长待定";
  return `${Math.floor(value / 3600)}小时${Math.floor((value % 3600) / 60)}分${value % 60 ? `${value % 60}秒` : ""}`;
}
async function load(reset = true) {
  if (busy.value) return;
  if (reset) page.value = 1;
  busy.value = true;
  error.value = "";
  schedule.value = null;
  total.value = 0;
  try {
    const result = await request<Schedule>(
      `/official-contests/codeforces?phase=${phase.value}&page=${page.value}`,
    );
    if (alive) {
      schedule.value = result.data;
      total.value = result.meta!.total;
    }
  } catch (e) {
    if (alive)
      error.value = (e as Error).message + "；旧赛程已清空，请手动刷新重试。";
  } finally {
    if (alive) busy.value = false;
  }
}
function turn(delta: number) {
  page.value += delta;
  load(false);
}
</script>

<template>
  <section
    class="panel official-contests"
    aria-label="官方Codeforces赛程"
    :aria-busy="busy"
  >
    <div class="panel-heading">
      <h2>官方 Codeforces 赛程</h2>
      <button class="secondary" :disabled="busy" @click="load()">
        {{ busy ? "正在读取…" : "读取与刷新官方赛程" }}
      </button>
    </div>
    <p class="muted">
      公开常规比赛中尚未结束的赛事；所有时间均为北京时间。赛程可能调整，最多缓存2分钟。可填入私人草稿，检查后保存；不会自动报名或提醒。
    </p>
    <label class="phase-filter"
      >比赛阶段<select
        v-model="phase"
        aria-label="比赛阶段"
        :disabled="busy"
        @change="load()"
      >
        <option value="all">全部未结束阶段</option>
        <option v-for="(label, value) in phases" :key="value" :value="value">
          {{ label }}
        </option>
      </select></label
    >
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-else-if="busy" role="status">正在向服务器读取官方赛程…</p>
    <p v-else-if="!schedule" class="muted">点击读取，查看官方最新安排。</p>
    <template v-if="schedule">
      <p class="muted" role="status">
        官方数据读取于 {{ time(schedule.fetched_at) }} · 当前筛选 {{ total }} 场
      </p>
      <p v-if="!schedule.contests.length" class="empty">
        当前筛选没有官方已公布的未结束比赛。可切换阶段或稍后刷新。
      </p>
      <ol v-else class="official-list">
        <li
          v-for="contest in schedule.contests"
          :key="contest.id"
          :data-contest-id="contest.id"
        >
          <div class="contest-title">
            <a :href="contest.url" target="_blank" rel="noopener noreferrer">{{
              contest.name
            }}</a
            ><span>{{ phases[contest.phase] }}</span>
          </div>
          <p>
            开始 {{ time(contest.starts_at) }} · 结束
            {{ time(contest.ends_at) }}
          </p>
          <small
            >Codeforces #{{ contest.id }} · {{ contest.type }} ·
            {{ duration(contest.duration_seconds) }}</small
          >
          <div class="draft-action">
            <button
              class="secondary"
              :disabled="busy || draftDisabled || !contest.event_draft"
              @click="
                contest.event_draft &&
                emit('draft', {
                  draft: { ...contest.event_draft },
                  titleShortened: contest.event_draft.title !== contest.name,
                })
              "
            >
              填入私人日程草稿
            </button>
            <small v-if="!contest.event_draft"
              >时间待定或超出私人日程支持范围，暂不能填入。</small
            >
          </div>
        </li>
      </ol>
      <nav class="official-paging" aria-label="官方赛程分页">
        <button
          class="secondary"
          :disabled="busy || page <= 1"
          @click="turn(-1)"
        >
          上一页赛程</button
        ><span
          >第 {{ page }} 页 · 共
          {{ Math.max(1, Math.ceil(total / 20)) }} 页</span
        ><button
          class="secondary"
          :disabled="busy || page * 20 >= total"
          @click="turn(1)"
        >
          下一页赛程
        </button>
      </nav>
    </template>
  </section>
</template>

<style scoped>
.official-contests {
  margin-bottom: 24px;
}
.official-contests > p {
  max-width: 72ch;
}
.phase-filter {
  max-width: 260px;
}
.official-list {
  list-style: none;
  padding: 0;
  margin: 20px 0;
}
.official-list li {
  border-bottom: 1px solid var(--line);
  padding: 18px 0;
  overflow-wrap: anywhere;
}
.official-list li:first-child {
  padding-top: 0;
}
.contest-title {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin-bottom: 8px;
}
.contest-title a {
  font-weight: 650;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.contest-title a:hover {
  color: var(--ink);
}
.contest-title span {
  color: var(--navy);
  font-size: 13px;
}
.official-list p {
  margin-bottom: 6px;
  font-size: 14px;
}
.official-list small {
  color: var(--muted);
}
.official-paging {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 14px;
}
.draft-action {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 12px;
}
</style>
