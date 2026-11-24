<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { request } from "../api/client";
import { luoguLink } from "../utils/dailyEditor";
import OverviewCheckin from "./OverviewCheckin.vue";

type DailyQuestion = { title: string; problem_url: string };
type StudioClock = {
  today: string;
  server_time: number;
  next_refresh_at: number;
};

const beijingCalendar = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const today = ref("");
const daily = ref<DailyQuestion | null>(null);
const dailyLoading = ref(false);
const dailyError = ref(false);
const dailySource = computed(() => {
  const link = luoguLink(daily.value?.problem_url || "");
  return link ? `洛谷 ${link.split("/").at(-1)}` : "";
});

let active = true;
let refreshTimer: ReturnType<typeof setTimeout> | undefined;

async function loadDaily() {
  if (dailyLoading.value) return;
  dailyLoading.value = true;
  dailyError.value = false;
  try {
    const date = beijingCalendar.format();
    const read = (day: string) =>
      request<DailyQuestion | null, StudioClock>(`/daily-problems/${day}`);
    let response = await read(date);
    if (!active) return;
    if (response.meta && date !== response.meta.today)
      response = await read(response.meta.today);
    if (!active) return;
    const clock = response.meta!;
    today.value = clock.today;
    daily.value = response.data;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(
      loadDaily,
      Math.max(500, (clock.next_refresh_at - clock.server_time) * 1000 + 200),
    );
  } catch {
    if (active) dailyError.value = true;
  } finally {
    if (active) dailyLoading.value = false;
  }
}

function onVisible() {
  if (
    !document.hidden &&
    (!today.value || beijingCalendar.format() !== today.value)
  )
    void loadDaily();
}
onMounted(() => {
  void loadDaily();
  document.addEventListener("visibilitychange", onVisible);
});
onUnmounted(() => {
  active = false;
  clearTimeout(refreshTimer);
  document.removeEventListener("visibilitychange", onVisible);
});
</script>

<template>
  <aside class="panel today-tasks" aria-labelledby="overview-today-title">
    <header class="today-heading">
      <h2 id="overview-today-title">今日任务</h2>
      <time v-if="today" :datetime="today" title="北京时间">{{ today }}</time>
    </header>

    <section
      class="today-daily"
      :aria-busy="dailyLoading"
      aria-label="今日每日一题"
    >
      <span class="daily-label">每日一题</span>
      <p v-if="dailyLoading" class="muted" role="status">正在读取今日题目…</p>
      <div v-else-if="dailyError" class="today-feedback">
        <p class="error" role="alert">暂时无法读取今日题目。</p>
        <button type="button" class="text-button" @click="loadDaily">
          重试题目
        </button>
      </div>
      <template v-else>
        <h3 v-if="daily">{{ daily.title }}</h3>
        <p v-else class="muted">今天还没有发布题目。</p>
        <div class="task-actions">
          <span v-if="dailySource" class="muted">{{ dailySource }}</span>
          <RouterLink to="/workspace/daily" class="button">
            {{ daily ? "查看题目" : "查看每日一题" }}
            <span aria-hidden="true">↗</span>
          </RouterLink>
        </div>
      </template>
    </section>

    <OverviewCheckin :today="today" />
  </aside>
</template>

<style scoped>
.today-tasks {
  grid-area: today;
  padding: clamp(18px, 2vw, 26px);
}
.today-heading,
.task-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  column-gap: 14px;
  row-gap: 8px;
}
.today-heading {
  padding-bottom: 15px;
  border-bottom: 1px solid var(--line);
}
.today-heading h2,
.today-tasks :is(h3, p) {
  margin: 0;
}
.today-heading time {
  color: var(--muted);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.today-daily {
  display: grid;
  gap: 12px;
  padding: 22px 0;
}
.daily-label {
  justify-self: start;
  padding: 4px 11px;
  border-radius: 99px;
  background: var(--cream);
  color: var(--sea);
  font-size: 12px;
}
.today-daily h3 {
  font: 400 clamp(22px, 2vw, 30px)/1.4 var(--font-display);
  overflow-wrap: anywhere;
}
.task-actions .button,
.task-actions .secondary {
  flex-shrink: 0;
  min-height: 42px;
}
.task-actions > :is(.button, .secondary) {
  margin-inline-start: auto;
}
.today-tasks .muted,
.today-feedback {
  font-size: 13px;
  overflow-wrap: anywhere;
}
.today-feedback button {
  margin-top: 6px;
}
</style>
