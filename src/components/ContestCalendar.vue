<script setup lang="ts">
// Adapted from AlgoWiki CompetitionCalendarPage.vue, MIT, commit 95a29894f37a164d18fd3075a231c9596dbcfbe9.
// Copyright (c) 2026 AlgoWiki contributors. Notice: /third-party/AlgoWiki-LICENSE.txt.
import { computed, onMounted, onUnmounted, ref } from "vue";
import { request } from "../api/client";
import PersonalContestCalendar from "./PersonalContestCalendar.vue";
const licenseUrl = import.meta.env.BASE_URL + "third-party/AlgoWiki-LICENSE.txt";
type Contest = {
  source_site: string;
  source_id: string;
  title: string;
  url: string;
  starts_at: number;
  ends_at: number;
  duration_seconds: number;
  organizer: string;
};
type Source = {
  key: string;
  name: string;
  status: string;
  count: number;
  fetched_at: number | null;
  message?: string;
};
type Schedule = {
  sources: Source[];
  contests: Contest[];
  fetched_at: number;
  expires_at: number;
};
const platforms = [
  {
    key: "codeforces",
    name: "Codeforces",
    url: "https://codeforces.com/contests",
  },
  { key: "atcoder", name: "AtCoder", url: "https://atcoder.jp/contests/" },
  {
    key: "nowcoder",
    name: "牛客",
    url: "https://ac.nowcoder.com/acm/contest/vip-index",
  },
  { key: "luogu", name: "洛谷", url: "https://www.luogu.com.cn/contest/list" },
];
const selected = ref("all"),
  schedule = ref<Schedule | null>(null),
  busy = ref(false),
  error = ref(""),
  now = ref(Date.now() / 1000),
  personal = ref(false);
let alive = true;
const ticker = window.setInterval(() => (now.value = Date.now() / 1000), 30000);
onUnmounted(() => {
  alive = false;
  clearInterval(ticker);
});
async function load() {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  schedule.value = null;
  try {
    const result = await request<Schedule>("/competition-calendar");
    if (alive) schedule.value = result.data;
  } catch (e) {
    if (alive) error.value = (e as Error).message;
  } finally {
    if (alive) busy.value = false;
  }
}
onMounted(load);
const filtered = computed(() =>
  (schedule.value?.contests || []).filter(
    (row) => selected.value === "all" || row.source_site === selected.value,
  ),
);
const groups = computed(() => [
  {
    key: "ongoing",
    title: "正在进行",
    hint: "按结束时间由近到远",
    rows: filtered.value
      .filter((row) => row.starts_at <= now.value && now.value < row.ends_at)
      .sort((a, b) => a.ends_at - b.ends_at),
  },
  {
    key: "upcoming",
    title: "即将开始",
    hint: "按开始时间由近到远",
    rows: filtered.value
      .filter((row) => row.starts_at > now.value)
      .sort((a, b) => a.starts_at - b.starts_at),
  },
  {
    key: "finished",
    title: "已经结束",
    hint: "最近 30 天，按结束时间由近到远",
    rows: filtered.value
      .filter((row) => row.ends_at <= now.value)
      .sort((a, b) => b.ends_at - a.ends_at),
  },
]);
const failures = computed(() =>
  (schedule.value?.sources || []).filter(
    (source) =>
      source.status !== "ok" &&
      (selected.value === "all" || selected.value === source.key),
  ),
);
function time(value: number) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value * 1000));
}
function duration(seconds: number) {
  const days = Math.floor(seconds / 86400),
    hours = Math.floor((seconds % 86400) / 3600),
    minutes = Math.floor((seconds % 3600) / 60);
  return (
    [
      days ? days + "天" : "",
      hours ? hours + "小时" : "",
      minutes ? minutes + "分" : "",
    ]
      .filter(Boolean)
      .join(" ") || "不足1分钟"
  );
}
function link(row: Contest) {
  return row.source_site === "codeforces"
    ? "https://codeforces.com/" +
        (row.starts_at > now.value ? "contests" : "contest") +
        "/" +
        encodeURIComponent(row.source_id)
    : row.url;
}
</script>
<template>
  <section class="competition-calendar" aria-label="比赛日历" :aria-busy="busy">
    <header class="calendar-heading">
      <button
        class="secondary"
        aria-haspopup="dialog"
        @click="personal = true"
      >
        我的日程与复盘
      </button>
    </header>
    <PersonalContestCalendar v-if="personal" @close="personal = false" />
    <div class="calendar-filters" aria-label="筛选比赛平台">
      <div class="platform-tabs">
        <button :aria-pressed="selected === 'all'" @click="selected = 'all'">
          全部平台
        </button>
        <button
          v-for="platform in platforms"
          :key="platform.key"
          :aria-pressed="selected === platform.key"
          @click="selected = platform.key"
        >
          {{ platform.name }}
        </button>
      </div>
      <button class="text-button" :disabled="busy" @click="load">
        {{ busy ? "读取中…" : "刷新赛程" }}
      </button>
    </div>
    <p v-if="error" class="error" role="alert">
      {{ error }} <button class="text-button" @click="load">重试</button>
    </p>
    <p v-if="busy" role="status" class="calendar-state">正在读取公开赛程…</p>
    <template v-else-if="schedule">
      <div v-if="failures.length" class="source-warning" role="status">
        <p>部分平台暂时无法读取；下方仅展示成功读取的赛事。</p>
        <p v-for="source in failures" :key="source.key">
          <strong>{{ source.name }}</strong
          >：{{ source.message }}
          <a
            :href="platforms.find((item) => item.key === source.key)?.url"
            target="_blank"
            rel="noopener noreferrer"
            >查看官网</a
          >
        </p>
      </div>
      <section
        v-for="group in groups"
        :key="group.key"
        class="contest-section"
        :aria-label="group.title"
      >
        <header class="section-heading">
          <h3>
            <span
              v-if="group.key === 'ongoing'"
              class="live-dot"
              aria-hidden="true"
            ></span
            >{{ group.title }}
            <span class="contest-count">{{ group.rows.length }}</span>
          </h3>
          <p class="muted">{{ group.hint }}</p>
        </header>
        <div class="contest-table-wrap">
          <table class="contest-table">
            <thead>
              <tr>
                <th>比赛网站</th>
                <th>比赛名字</th>
                <th>开始时间 — 结束时间</th>
                <th>持续时间</th>
                <th><span class="sr-only">跳转链接</span></th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in group.rows"
                :key="row.source_site + '-' + row.source_id"
              >
                <td data-label="比赛网站">
                  <span class="platform-name">{{
                    platforms.find((item) => item.key === row.source_site)?.name
                  }}</span>
                </td>
                <td data-label="比赛名字" class="contest-title">
                  <strong>{{ row.title }}</strong
                  ><span
                    v-if="
                      row.organizer &&
                      !platforms.some((item) => item.name === row.organizer)
                    "
                    class="muted"
                    >{{ row.organizer }}</span
                  >
                </td>
                <td data-label="比赛时间" class="contest-time">
                  <time
                    :datetime="new Date(row.starts_at * 1000).toISOString()"
                    >{{ time(row.starts_at) }}</time
                  ><span aria-hidden="true"> — </span
                  ><time
                    :datetime="new Date(row.ends_at * 1000).toISOString()"
                    >{{ time(row.ends_at) }}</time
                  >
                </td>
                <td data-label="持续时间">
                  {{ duration(row.duration_seconds) }}
                </td>
                <td>
                  <a
                    :href="link(row)"
                    target="_blank"
                    rel="noopener noreferrer"
                    :aria-label="'前往比赛：' + row.title"
                    >前往比赛
                    <svg
                      viewBox="0 0 16 16"
                      width="14"
                      height="14"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.5"
                      aria-hidden="true"
                    >
                      <path d="M4 12 12 4M4 4h8v8" /></svg
                  ></a>
                </td>
              </tr>
              <tr v-if="!group.rows.length">
                <td colspan="5" class="empty-state">
                  {{
                    failures.length
                      ? "已读取的赛程中暂无此阶段比赛；不可用平台请查看官网。"
                      : "当前筛选下暂无此阶段比赛。"
                  }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <footer class="calendar-footnote">
        <p>
          读取于 {{ time(schedule.fetched_at) }} · 最多缓存 5 分钟 · 未来 180 天
          / 最近 30 天
        </p>
        <p>
          各平台官网当前公开列表，可能不含全部比赛；赛程调整请以官网为准。结构与部分实现改编自
          <a
            href="https://github.com/NullResot/AlgoWiki"
            target="_blank"
            rel="noopener noreferrer"
            >AlgoWiki</a
          >
          ·
          <a
            :href="licenseUrl"
            target="_blank"
            rel="noopener noreferrer"
            >MIT 许可</a
          >
        </p>
      </footer>
    </template>
  </section>
</template>
<style scoped>
.competition-calendar {
  min-width: 0;
}
.calendar-heading {
  display: flex;
  align-items: start;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 20px;
  margin-bottom: 18px;
}
.calendar-heading h2 {
  font-family: var(--font-display);
  font-size: 2rem;
  margin: 0 0 10px;
}
.calendar-heading p {
  margin: 0;
  max-width: 70ch;
}
.calendar-heading button {
  flex-shrink: 0;
}
.calendar-filters {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  border-bottom: 1px solid var(--line-strong);
  padding-bottom: 16px;
}
.platform-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.platform-tabs button {
  background: transparent;
  border: 1px solid transparent;
  color: var(--ink);
  padding: 9px 16px;
  border-radius: var(--radius-control);
}
.platform-tabs button[aria-pressed="true"] {
  background: var(--sea);
  color: var(--cream);
}
.platform-tabs button:hover:not([aria-pressed="true"]) {
  background: var(--surface-muted);
}
.contest-section {
  margin-top: 32px;
}
.section-heading {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  align-items: baseline;
  justify-content: space-between;
  padding-bottom: 12px;
}
.section-heading h3 {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.35rem;
}
.section-heading p {
  margin: 0;
  font-size: 0.85rem;
}
.contest-count {
  color: var(--muted);
  font-family: var(--font-ui);
  font-size: 0.85rem;
  font-variant-numeric: tabular-nums;
  font-weight: 400;
}
.live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--teal);
}
.contest-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface);
}
.contest-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9rem;
}
.contest-table th {
  text-align: left;
  font-weight: 500;
  color: var(--muted);
  font-size: 0.8rem;
  background: var(--surface-muted);
  white-space: nowrap;
}
.contest-table td,
.contest-table th {
  padding: 15px 18px;
  border-bottom: 1px solid var(--line);
}
.contest-table tbody tr:last-child td {
  border-bottom: 0;
}
.contest-table tbody tr:hover {
  background: var(--paper);
}
.contest-title {
  min-width: 180px;
  max-width: 430px;
  overflow-wrap: anywhere;
}
.contest-title strong {
  font-weight: 600;
}
.contest-title .muted {
  display: block;
  margin-top: 5px;
  font-size: 0.8rem;
}
.contest-time {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  font-size: 0.83rem;
}
.contest-table a {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
  text-underline-offset: 4px;
}
.platform-name {
  white-space: nowrap;
  font-size: 0.83rem;
}
.contest-table .empty-state {
  padding: 30px 20px;
  text-align: center;
  color: var(--muted);
}
.source-warning {
  padding: 15px 20px;
  border: 1px solid var(--line-strong);
  border-radius: 12px;
  margin-top: 20px;
  background: var(--surface-muted);
  font-size: 0.85rem;
}
.source-warning p {
  margin: 6px 0;
  max-width: 75ch;
}
.calendar-footnote {
  margin-top: 24px;
  color: var(--muted);
  font-size: 0.8rem;
}
.calendar-footnote p {
  margin: 6px 0;
}
.calendar-state {
  padding: 36px 0;
  color: var(--muted);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
@media (max-width: 680px) {
  .calendar-heading {
    margin-bottom: 20px;
  }
  .platform-tabs button {
    padding: 8px 12px;
  }
  .contest-table,
  .contest-table tbody,
  .contest-table tr,
  .contest-table td {
    display: block;
  }
  .contest-table thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .contest-table tr {
    padding: 16px;
    border-bottom: 1px solid var(--line);
  }
  .contest-table tr:last-child {
    border-bottom: 0;
  }
  .contest-table td {
    padding: 4px 0;
    border: 0;
  }
  .contest-title {
    min-width: 0;
    max-width: none;
  }
  .contest-time {
    white-space: normal;
  }
  .contest-table td[data-label="持续时间"]::before {
    content: "时长 · ";
    color: var(--muted);
  }
  .contest-table td:last-child a {
    padding: 8px 0;
  }
  .contest-table .empty-state {
    padding: 12px 0;
  }
}
</style>
