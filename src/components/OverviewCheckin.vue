<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { request } from "../api/client";
import { useAuth } from "../stores/auth";
import { checkinNote } from "../utils/checkinNotes";

type Checkin = {
  day: string;
  checked_in: boolean;
  total_days: number;
  streak_days: number;
  recent_days: string[];
  created?: boolean;
};

const props = defineProps<{ today: string }>();
const path = "/training-checkins/today";
const auth = useAuth();
const developerAccount = computed(
  () => auth.user?.is_development_account === true,
);
const activity = ref<Checkin | null>(null);
const loading = ref(false);
const posting = ref(false);
const resetting = ref(false);
const error = ref("");
const celebrating = ref(false);
const seal = ref<HTMLElement | null>(null);
const checkinControl = ref<HTMLButtonElement | null>(null);
let active = true;

const confetti = Array.from({ length: 16 }, (_, index) => {
  const layer = Math.floor(index / 2);
  const right = index % 2 === 0;
  const distance = right ? 19 + layer * 6 : -32 - layer * 9;
  return {
    "--flight-x": `${distance}px`,
    "--lift": `${-24 - (layer % 4) * 13 - (right ? 0 : 6)}px`,
    "--drop": `${19 + (layer % 3) * 14}px`,
    "--tumble": `${(right ? 1 : -1) * (105 + layer * 27)}deg`,
    "--ribbon-delay": `${(layer % 4) * 9}ms`,
    "--ribbon-time": `${520 + (layer % 3) * 56}ms`,
  };
});
const dayMillis = 86_400_000;
const recent = computed(() => {
  const value = activity.value;
  if (!value?.recent_days) return [];
  const today = Date.parse(`${value.day}T00:00:00Z`);
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(today - (6 - index) * dayMillis)
      .toISOString()
      .slice(0, 10);
    return {
      day,
      checked: value.recent_days.includes(day),
      today: day === value.day,
    };
  });
});
const note = computed(() => {
  const value = activity.value;
  const userId = auth.user?.id;
  return value?.checked_in && userId !== undefined
    ? checkinNote(value.day, userId)
    : null;
});
const announcement = computed(() => {
  if (resetting.value) return "正在重置今日签到";
  if (posting.value) return "正在签到";
  if (loading.value && !activity.value) return "正在核对签到状态";
  if (!activity.value) return "";
  return activity.value.checked_in ? "今日已签到" : "今日未签到";
});

async function load() {
  if (loading.value || posting.value || resetting.value) return;
  loading.value = true;
  error.value = "";
  try {
    const result = await request<Checkin>(path);
    if (!active) return;
    if (activity.value?.day !== result.data.day) celebrating.value = false;
    activity.value = result.data;
  } catch (failure) {
    if (active) error.value = (failure as Error).message;
  } finally {
    if (active) loading.value = false;
  }
}

async function checkIn(event: MouseEvent) {
  if (
    !activity.value ||
    activity.value.checked_in ||
    loading.value ||
    posting.value ||
    resetting.value
  )
    return;
  const trigger = event.currentTarget as HTMLButtonElement;
  const pointerInitiated = event.detail > 0;
  posting.value = true;
  error.value = "";
  try {
    const result = await request<Checkin>(path, "POST");
    if (!active) return;
    activity.value = result.data;
    if (!result.data.created || !pointerInitiated) return;
    await nextTick();
    const stamp = seal.value;
    if (
      !active ||
      !stamp ||
      document.hidden ||
      !matchMedia("(prefers-reduced-motion: no-preference)").matches
    )
      return;
    const origin = (trigger.querySelector("svg") ?? trigger).getBoundingClientRect();
    const landing = stamp.getBoundingClientRect();
    const x = origin.left + origin.width / 2 - landing.left - landing.width / 2;
    const y = origin.top + origin.height / 2 - landing.top - landing.height / 2;
    stamp.style.setProperty("--seal-x", `${x}px`);
    stamp.style.setProperty("--seal-y", `${y}px`);
    celebrating.value = true;
  } catch (failure) {
    if (active) error.value = (failure as Error).message;
  } finally {
    if (active) posting.value = false;
  }
}

async function resetToday() {
  if (
    !developerAccount.value ||
    !activity.value?.checked_in ||
    loading.value ||
    posting.value ||
    resetting.value
  )
    return;
  resetting.value = true;
  celebrating.value = false;
  error.value = "";
  try {
    const result = await request<Checkin>("/development" + path, "DELETE");
    if (!active) return;
    activity.value = result.data;
    await nextTick();
    if (active) checkinControl.value?.focus();
  } catch (failure) {
    if (active) error.value = (failure as Error).message;
  } finally {
    if (active) resetting.value = false;
  }
}

function onVisible() {
  if (document.hidden) celebrating.value = false;
  else void load();
}
watch(
  () => props.today,
  (day, previous) => {
    if (previous && day !== previous) void load();
  },
);
onMounted(() => {
  void load();
  document.addEventListener("visibilitychange", onVisible);
});
onUnmounted(() => {
  active = false;
  document.removeEventListener("visibilitychange", onVisible);
});
</script>

<template>
  <section
    class="today-checkin"
    :class="{ 'is-celebrating': celebrating }"
    aria-label="签到打卡任务"
    :aria-busy="loading || posting || resetting"
  >
    <div class="checkin-heading">
      <h3>签到打卡任务</h3>
      <button
        ref="checkinControl"
        type="button"
        class="secondary checkin-control"
        :class="{ 'is-checked': activity?.checked_in }"
        :disabled="!activity"
        :aria-disabled="activity?.checked_in || loading || posting || resetting"
        @click="checkIn"
      >
        <svg
          v-if="activity?.checked_in"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.65"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="m7.5 12 3 3L17 8.5" />
        </svg>
        {{
          activity?.checked_in
            ? "今日已签到"
            : posting
              ? "正在签到…"
              : "签到打卡"
        }}
        <span
          v-if="celebrating"
          class="checkin-burst"
          aria-hidden="true"
          @animationend.self="celebrating = false"
          @animationcancel.self="celebrating = false"
        >
          <span class="checkin-burst-ring"></span>
          <span
            v-for="(ribbon, index) in confetti"
            :key="index"
            class="checkin-confetti"
            :data-tone="index % 5"
            :style="ribbon"
          ></span>
        </span>
      </button>
    </div>
    <p class="checkin-announcement" role="status">{{ announcement }}</p>
    <template v-if="activity && recent.length">
      <dl class="checkin-totals">
        <div>
          <dt>连续签到</dt>
          <dd>{{ activity.streak_days }}<span>天</span></dd>
        </div>
        <div>
          <dt>累计签到</dt>
          <dd>{{ activity.total_days }}<span>天</span></dd>
        </div>
      </dl>
      <ol class="checkin-trail" role="list" aria-label="最近七天签到">
        <li
          v-for="entry in recent"
          :key="entry.day"
          :title="`${entry.day} · ${entry.checked ? '已签到' : '未签到'}`"
          :aria-label="`${entry.day} ${entry.checked ? '已签到' : '未签到'}`"
          :data-checked="entry.checked"
          :aria-current="entry.today ? 'date' : undefined"
        >
          <time :datetime="entry.day" aria-hidden="true">{{
            entry.day.slice(8)
          }}</time>
        </li>
      </ol>
    </template>
    <div v-if="note" class="checkin-note">
      <header class="checkin-note-header">
        <div>
          <h4>今日短笺</h4>
          <span class="checkin-note-kind">{{ note.kind }}</span>
        </div>
        <span class="checkin-seal-slot" aria-hidden="true">
          <span v-if="celebrating" class="checkin-seal-echo"></span>
          <span ref="seal" class="checkin-seal">
            <svg width="44" height="44" viewBox="0 0 48 48" fill="none">
              <g
                stroke="currentColor"
                stroke-width="1.45"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <circle cx="24" cy="24" r="22" />
                <circle cx="24" cy="24" r="18.2" stroke-dasharray="1 3.4" />
                <path
                  d="M24 13v15m-2-13-8 12h8m4-9 7 9h-7M13 30h22l-4 4H17zM17 37q3-2 7 0t7 0"
                />
                <path d="M24 8v3m0 30v-3M8 24h3m29 0h-3" />
              </g>
            </svg>
          </span>
        </span>
      </header>
      <div class="checkin-note-body">
        <h5>{{ note.title }}</h5>
        <p>{{ note.body }}</p>
      </div>
    </div>
    <button
      v-if="developerAccount && activity?.checked_in"
      type="button"
      class="text-button checkin-dev-reset"
      :aria-disabled="loading || posting || resetting"
      @click="resetToday"
    >
      {{ resetting ? "正在重置…" : "重置今日签到" }}
    </button>
    <div v-if="error" class="checkin-feedback">
      <p class="error" role="alert">{{ error }}</p>
      <button type="button" class="text-button" @click="load">
        刷新签到状态
      </button>
    </div>
  </section>
</template>

<style scoped>
.today-checkin {
  display: grid;
  gap: 14px;
  padding-top: 19px;
  border-top: 1px solid var(--line);
}
.checkin-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
}
.checkin-heading h3 {
  margin: 0;
  font: 400 18px/1.5 var(--font-display);
}
.checkin-control {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 44px;
  padding-inline: 13px;
}
.checkin-control.is-checked {
  border-color: transparent;
  background: var(--accent-soft);
  color: var(--ink);
  cursor: default;
}
.checkin-announcement {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.checkin-totals,
.checkin-trail {
  display: grid;
  margin: 0;
  font-variant-numeric: tabular-nums;
}
.checkin-totals {
  grid-template-columns: 1fr 1fr;
}
.checkin-totals div + div {
  border-inline-start: 1px solid var(--line);
  padding-inline-start: 16px;
}
.checkin-totals dt {
  color: var(--muted);
  font-size: 12px;
}
.checkin-totals dd {
  margin: 3px 0 0;
  font: 400 25px/1.25 var(--font-display);
}
.checkin-totals dd span {
  margin-inline-start: 4px;
  color: var(--muted);
  font: 12px var(--font-ui);
}
.checkin-trail {
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 5px;
  list-style: none;
  padding: 0;
}
.checkin-trail li {
  display: grid;
  justify-items: center;
  gap: 4px;
  padding-block: 5px;
  border: 1px solid transparent;
  border-radius: 7px;
  color: var(--muted);
  font-size: 11px;
}
.checkin-trail li::before {
  content: "";
  display: block;
  width: 8px;
  height: 8px;
  border: 1px solid var(--line-strong);
  border-radius: 50%;
}
.checkin-trail [data-checked="true"]::before {
  border-color: var(--teal);
  background: var(--teal);
}
.checkin-trail [aria-current="date"] {
  border-color: var(--line-strong);
  color: var(--ink);
  font-weight: 650;
}
.checkin-trail [aria-current="date"][data-checked="true"]::before {
  border-color: var(--focus);
  background: var(--focus);
}
.checkin-note {
  padding: 12px 14px 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius-control);
  background: var(--surface-muted);
}
.checkin-note-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 8px;
  border-bottom: 1px dashed var(--line-strong);
}
.checkin-note-header > div {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
}
.checkin-note h4 {
  margin: 0;
  color: var(--ink);
  font: 400 16px/1.5 var(--font-display);
}
.checkin-note-kind {
  font-size: 12px;
  color: var(--muted);
}
.checkin-note h5 {
  margin: 10px 0 7px;
  color: var(--ink);
  font: 600 15px/1.5 var(--font-display);
}
.checkin-note-body p {
  margin: 0;
  color: var(--ink);
  font-size: 14px;
  line-height: 1.75;
  overflow-wrap: anywhere;
}
.checkin-seal-slot {
  position: relative;
  flex: 0 0 44px;
  height: 44px;
  color: var(--focus);
  pointer-events: none;
}
.checkin-seal {
  position: relative;
  z-index: 1;
  display: block;
  border-radius: 50%;
  background: var(--surface-muted);
  transform: rotate(-8deg);
}
.checkin-seal-echo {
  position: absolute;
  inset: 1px;
  border: 1px solid currentColor;
  border-radius: 50%;
  opacity: 0;
}
.checkin-seal svg {
  display: block;
}
.checkin-feedback p {
  margin: 0;
  font-size: 13px;
  line-height: 1.75;
  overflow-wrap: anywhere;
}
.checkin-feedback button {
  margin-top: 6px;
}
.checkin-dev-reset {
  justify-self: end;
  min-height: 44px;
}
@media (prefers-reduced-motion: no-preference) {
  .is-celebrating .checkin-control > svg {
    animation: checkin-mark 240ms cubic-bezier(0.23, 1, 0.32, 1) both;
  }
  .is-celebrating .checkin-seal {
    animation: checkin-voyage 470ms cubic-bezier(0.23, 1, 0.32, 1) both;
  }
  .checkin-seal-echo {
    animation: checkin-ink-ring 260ms 395ms cubic-bezier(0.23, 1, 0.32, 1) both;
  }
  .is-celebrating .checkin-note-body {
    animation: checkin-note 240ms 385ms cubic-bezier(0.23, 1, 0.32, 1) both;
  }
  .checkin-burst {
    position: absolute;
    inset: 0;
    pointer-events: none;
    clip-path: inset(-75px -8px -68px -125px);
    z-index: 1;
    animation: checkin-burst-end 720ms linear both;
  }
  .checkin-burst-ring,
  .checkin-confetti {
    position: absolute;
    top: 50%;
    left: 23px;
    opacity: 0;
  }
  .checkin-burst-ring {
    inset-block-start: calc(50% - 10px);
    inset-inline-start: 13px;
    width: 20px;
    height: 20px;
    border: 1px solid var(--teal);
    border-radius: 50%;
    animation: checkin-ring 320ms ease-out both;
  }
  .checkin-confetti {
    width: 4px;
    height: 9px;
    border-radius: 2px;
    background: var(--confetti-color, #d4a44f);
    animation: checkin-ribbon var(--ribbon-time) var(--ribbon-delay) both;
  }
  .checkin-confetti:nth-child(3n) {
    width: 5px;
    height: 5px;
    border-radius: 50%;
  }
  .checkin-confetti[data-tone="1"] { --confetti-color: #3d919a; }
  .checkin-confetti[data-tone="2"] { --confetti-color: #d67d69; }
  .checkin-confetti[data-tone="3"] { --confetti-color: #80b6cd; }
  .checkin-confetti[data-tone="4"] { --confetti-color: #a2b984; }
}
@media (prefers-reduced-motion: reduce) {
  .checkin-burst { display: none; }
}
@keyframes checkin-mark {
  from { transform: scale(.9); }
  56% { transform: scale(1.15); }
  to { transform: scale(1); }
}
@keyframes checkin-voyage {
  from {
    opacity: 0;
    transform: translate(var(--seal-x), var(--seal-y)) rotate(-20deg) scale(.9);
  }
  16% { opacity: 1; }
  58% {
    transform: translate(
      calc(var(--seal-x) * .32 - 9px),
      calc(var(--seal-y) * .32 - 12px)
    ) rotate(-14deg) scale(1.06);
  }
  86% { transform: rotate(-8deg) scale(.96); }
  to {
    opacity: 1;
    transform: rotate(-8deg) scale(1);
  }
}
@keyframes checkin-ink-ring {
  from {
    opacity: .65;
    transform: scale(.95);
  }
  to {
    opacity: 0;
    transform: scale(1.48);
  }
}
@keyframes checkin-ribbon {
  from {
    opacity: 0;
    transform: scale(.9);
    animation-timing-function: cubic-bezier(0.23, 1, 0.32, 1);
  }
  12% { opacity: 1; }
  52% {
    transform: translate(calc(var(--flight-x) * .72), var(--lift))
      rotate(calc(var(--tumble) * .46));
    animation-timing-function: linear;
  }
  73% { opacity: .85; }
  to {
    opacity: 0;
    transform: translate(var(--flight-x), var(--drop)) rotate(var(--tumble));
  }
}
@keyframes checkin-ring {
  from {
    opacity: 0.45;
    transform: scale(.94);
  }
  to {
    opacity: 0;
    transform: scale(2.2);
  }
}
@keyframes checkin-burst-end {
  from, 94% { opacity: 1; }
  to { opacity: 0; }
}
@keyframes checkin-note {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
