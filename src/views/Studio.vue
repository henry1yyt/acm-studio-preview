<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { request } from "../api/client";
import { useAuth } from "../stores/auth";
import { useNotices } from "../stores/notices";
import { useMemberHome } from "../stores/memberHome";
import { recruitmentGroup, recruitmentPage, studioProfile, type GuestHome } from "../homeContent";
import { useRoute } from "vue-router";
import OceanHero from "../components/OceanHero.vue";
import SeaReturn from "../components/SeaReturn.vue";
import SiteFooter from "../components/SiteFooter.vue";
import StudioIntroduction from "../components/StudioIntroduction.vue";
import Workspace from "./Workspace.vue";
import WorkspaceThemeToggle from "../components/WorkspaceThemeToggle.vue";
import VoyageTransition from "../components/VoyageTransition.vue";
import { useWorkspaceThemeScope } from "../workspace-theme";

const auth = useAuth();
const notices = useNotices();
const memberHome = useMemberHome();
const route = useRoute();
const content = ref<GuestHome | null>(null);
const about = computed(() => content.value?.about ?? studioProfile.about);
const contact = computed(() => content.value?.contact ?? studioProfile.contact);
const recruitmentUrl = import.meta.env.BASE_URL + recruitmentPage;
const copyStatus = ref("");

async function copyGroup() {
  try {
    await navigator.clipboard.writeText(recruitmentGroup);
    copyStatus.value = "已复制群号";
  } catch {
    copyStatus.value = "请选中上方群号手动复制";
  }
}
watch(() => auth.user?.id, () => void memberHome.load(), { immediate: true });
const busy = ref(false),
  error = ref("");
const training = ref<HTMLElement | null>(null);
const showScene = ref(
  route.path === "/" &&
    !["#training", "#about", "#contact"].includes(route.hash),
);
useWorkspaceThemeScope(computed(() => !showScene.value));
const cover = ref<HTMLElement | null>(null);
const trainingScreen = ref<HTMLElement | null>(null);
const transitioning = ref(false);
const voyage = ref<InstanceType<typeof VoyageTransition> | null>(null);
const tideCovered = ref(false);
watch(
  [() => auth.loginNoticeFor, showScene, transitioning],
  async () => {
    // Wait for the sea to mount and the route-change dismissal to finish.
    await nextTick();
    if (showScene.value && !transitioning.value && auth.takeLoginNotice()) {
      notices.show("sea");
    }
  },
  { immediate: true, flush: "post" },
);
let screenChange: Promise<void> | undefined;
let transitionEpoch = 0;
let animations: Animation[] = [];
let wheelDistance = 0,
  lastWheel = 0,
  lockedUntil = 0,
  touchY = 0;
let touchAtCoverBottom = false;
const listeners = new AbortController();
let generation = 0;
onUnmounted(() => {
  generation++;
  transitionEpoch++;
  animations.forEach((animation) => animation.cancel());
  voyage.value?.cancel();
  listeners.abort();
  document.documentElement.classList.remove("home-scene-open");
});
async function load() {
  const id = ++generation;
  busy.value = true;
  error.value = "";
  try {
    const out = await request<GuestHome>("/studio-home/guest");
    if (id === generation) content.value = out.data;
  } catch (e) {
    if (id === generation) error.value = (e as Error).message;
  } finally {
    if (id === generation) busy.value = false;
  }
}
async function animateScreen(toScene: boolean, login = false) {
  const epoch = ++transitionEpoch;
  transitioning.value = true;
  tideCovered.value = false;
  showScene.value = toScene;
  wheelDistance = 0;
  lockedUntil = Infinity;
  if (document.activeElement instanceof HTMLElement)
    document.activeElement.blur();
  document.documentElement.classList.add("home-scene-open");
  window.scrollTo({ top: 0, behavior: "instant" });
  await nextTick();
  if (toScene && cover.value) cover.value.scrollTop = 0;
  try {
    if (!toScene && auth.user && voyage.value) {
      await voyage.value.play(() => {
        tideCovered.value = true;
      }, trainingScreen.value);
    } else if (
      !matchMedia("(prefers-reduced-motion: reduce)").matches &&
      cover.value?.animate &&
      trainingScreen.value
    ) {
      const duration = toScene ? 620 : 540;
      const options: KeyframeAnimationOptions = {
        duration,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        fill: "both",
      };
      // The two viewports travel together; the sea and text drift at different
      // depths within the departing cover. Only endpoints can remain at rest.
      animations = [
        cover.value.animate(
          [
            { transform: toScene ? "translateY(-100%)" : "translateY(0)" },
            { transform: toScene ? "translateY(0)" : "translateY(-100%)" },
          ],
          options,
        ),
        trainingScreen.value.animate(
          [
            { transform: toScene ? "translateY(0)" : "translateY(100vh)" },
            { transform: toScene ? "translateY(100vh)" : "translateY(0)" },
          ],
          options,
        ),
      ];
      for (const [selector, distance] of [
        [".visual", toScene ? 0.24 : 0.18],
        [".ocean-copy", toScene ? -0.1 : -0.08],
      ] as const) {
        const layer = cover.value.querySelector<HTMLElement>(selector);
        if (!layer) continue;
        const base = getComputedStyle(layer).transform;
        const origin = base === "none" ? "" : base;
        const resting = `${origin} translateY(0px)`;
        const shifted = `${origin} translateY(${innerHeight * distance}px)`;
        animations.push(
          layer.animate(
            [
              { transform: toScene ? shifted : resting },
              { transform: toScene ? resting : shifted },
            ],
            options,
          ),
        );
      }
      await Promise.all(
        animations.map((animation) =>
          animation.finished.catch(() => undefined),
        ),
      );
    }
  } finally {
    if (epoch === transitionEpoch) {
      transitioning.value = false;
      // Hide the outgoing panel before releasing its compositor transforms.
      await nextTick();
      animations.forEach((animation) => animation.cancel());
      animations = [];
      document.documentElement.classList.toggle(
        "home-scene-open",
        showScene.value,
      );
      lockedUntil = performance.now() + 160;
      if (toScene) {
        (login
          ? document.querySelector<HTMLElement>("#home-login")
          : cover.value
        )?.focus({ preventScroll: true });
      } else training.value?.focus({ preventScroll: true });
    }
  }
}
function changeScreen(toScene: boolean, login = false) {
  if (screenChange) return screenChange;
  if (showScene.value === toScene) {
    if (login) document.querySelector<HTMLElement>("#home-login")?.focus();
    return Promise.resolve();
  }
  screenChange = animateScreen(toScene, login).finally(() => {
    screenChange = undefined;
  });
  return screenChange;
}
function enter() {
  return changeScreen(false);
}
function returnToSea(login = false) {
  return changeScreen(true, login);
}
function isEditing(target: EventTarget | null) {
  return (
    !!document.querySelector('dialog[open], [role="dialog"]') ||
    (target instanceof Element &&
      !!target.closest("input, textarea, select, [contenteditable=true]"))
  );
}
onMounted(() => {
  document.documentElement.classList.toggle("home-scene-open", showScene.value);
  const options = { signal: listeners.signal, passive: false };
  window.addEventListener(
    "wheel",
    (event) => {
      if (
        event.ctrlKey ||
        isEditing(event.target) ||
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
      )
        return;
      if (transitioning.value) {
        event.preventDefault();
        return;
      }
      // Training scrolls naturally forever; only its top arrow returns to sea.
      if (!showScene.value) {
        if (performance.now() < lockedUntil) event.preventDefault();
        return;
      }
      const down = event.deltaY > 0;
      if (!down) return;
      // A short cover may scroll to its login fields; it still covers the entire training screen.
      if (
        showScene.value &&
        cover.value &&
        cover.value.scrollHeight > cover.value.clientHeight + 2
      ) {
        const edge = down
          ? cover.value.scrollTop + cover.value.clientHeight >=
            cover.value.scrollHeight - 2
          : cover.value.scrollTop <= 1;
        if (!edge) return;
      }
      event.preventDefault();
      const now = performance.now();
      if (now < lockedUntil) return;
      if (
        now - lastWheel > 180 ||
        Math.sign(wheelDistance) !== Math.sign(event.deltaY)
      )
        wheelDistance = 0;
      lastWheel = now;
      wheelDistance +=
        event.deltaY *
        (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
      if (Math.abs(wheelDistance) >= 45) {
        void enter();
        wheelDistance = 0;
      }
    },
    options,
  );
  window.addEventListener(
    "keydown",
    (event) => {
      if (
        isEditing(event.target) ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      )
        return;
      if (
        event.target instanceof Element &&
        event.target.closest("button, a") &&
        event.key === " "
      )
        return;
      const down =
        ["PageDown", "ArrowDown", " "].includes(event.key) && !event.shiftKey;
      if (
        transitioning.value &&
        (down || ["PageUp", "ArrowUp", "Home"].includes(event.key))
      ) {
        event.preventDefault();
        return;
      }
      if (showScene.value && down) {
        event.preventDefault();
        void enter();
      }
    },
    { signal: listeners.signal },
  );
  window.addEventListener(
    "touchstart",
    (event) => {
      touchY = event.touches[0]?.clientY ?? 0;
      touchAtCoverBottom =
        !!cover.value &&
        cover.value.scrollTop + cover.value.clientHeight >=
          cover.value.scrollHeight - 2;
    },
    { signal: listeners.signal, passive: true },
  );
  window.addEventListener(
    "touchmove",
    (event) => {
      if (isEditing(event.target) || event.touches.length !== 1) return;
      if (transitioning.value || performance.now() < lockedUntil) {
        event.preventDefault();
        return;
      }
      if (!showScene.value) return;
      const delta = touchY - event.touches[0]!.clientY;
      if (
        showScene.value &&
        cover.value &&
        cover.value.scrollHeight > cover.value.clientHeight + 2 &&
        !(touchAtCoverBottom && delta > 0)
      )
        return;
      if (delta > 55) {
        event.preventDefault();
        void enter();
      }
    },
    options,
  );
  load();
});
</script>
<template>
  <div
    class="sea-home"
    :aria-busy="transitioning"
    :data-transitioning="transitioning"
  >
    <a class="skip-link" href="#training" @click.prevent="enter"
      >跳转到训练概览</a
    >
    <div
      v-show="showScene || (transitioning && !tideCovered)"
      :inert="!showScene || transitioning || undefined"
      ref="cover"
      class="home-voyage"
      tabindex="-1"
      aria-label="工作室海景"
    >
      <OceanHero
        :active="showScene || (transitioning && !tideCovered)"
        :copy="auth.user ? memberHome.content?.member_sea : content?.guest_sea"
        :hint="auth.user ? memberHome.content?.member_hint : content?.guest_hint"
        @enter="enter"
        @return-home="returnToSea()"
      />
    </div>
    <main
      class="training-screen"
      :class="{ 'guest-screen': !auth.user }"
      ref="trainingScreen"
      v-show="!showScene || transitioning"
      :inert="showScene || transitioning || undefined"
    >
      <SeaReturn v-if="!showScene && !transitioning" @return="returnToSea()" />
      <div v-if="!auth.user" class="guest-theme-tools">
        <WorkspaceThemeToggle />
      </div>
      <section
        id="training"
        ref="training"
        tabindex="-1"
        aria-label="个人训练概览"
      >
        <Workspace
          v-if="auth.user"
          :key="auth.user.id"
          embedded
          @return-home="returnToSea()"
        />
        <div v-else class="home-locked">
          <h2>{{ content?.guest_training?.title ?? "登录后，继续你的训练。" }}</h2>
          <p class="published-copy">
            {{ content?.guest_training?.body ?? "登录后才能查看全部内容，包括个人题库、每日一题、提交记录和训练统计。" }}
          </p>
          <div class="guest-actions">
            <RouterLink class="guest-login" to="/login"
              >登录查看全部内容</RouterLink
            >
            <StudioIntroduction />
          </div>
        </div>
      </section>
      <section id="about" class="home-about" aria-label="关于工作室">
        <div>
          <h2>{{ about.title }}</h2>
          <p class="published-copy">{{ about.body }}</p>
          <a :href="recruitmentUrl">查看纳新展厅 <span aria-hidden="true">↗</span></a>
          <div v-if="error" role="alert">
            <p>{{ error }}</p>
            <button
              type="button"
              class="secondary"
              :disabled="busy"
              @click="load"
            >
              重试读取介绍
            </button>
          </div>
        </div>
        <div id="contact">
          <h2>{{ contact.title }}</h2>
          <p class="published-copy">{{ contact.body }}</p>
          <p class="contact-number">招新 QQ 群 <strong>{{ recruitmentGroup }}</strong></p>
          <div class="contact-actions">
            <button class="secondary" type="button" @click="copyGroup">复制群号</button>
            <a :href="recruitmentUrl + '#join'">查看加群二维码 <span aria-hidden="true">↗</span></a>
          </div>
          <p v-if="copyStatus" class="contact-status" role="status">{{ copyStatus }}</p>
        </div>
      </section>
      <SiteFooter />
    </main>
    <VoyageTransition ref="voyage" />
  </div>
</template>
<style scoped>
.sea-home {
  background: var(--paper);
}
.training-screen {
  min-height: 100svh;
  isolation: isolate;
}
.guest-theme-tools {
  display: flex;
  justify-content: flex-end;
  padding: 16px 24px;
}
.guest-screen {
  display: flex;
  flex-direction: column;
}
.guest-screen #training {
  display: flex;
  flex: 1;
}
.guest-screen .home-locked {
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.guest-screen > .site-footer {
  margin-top: auto;
}
.home-voyage {
  position: fixed;
  inset: 0;
  z-index: 100;
  overflow-y: auto;
  overscroll-behavior: contain;
  background: var(--sea);
}
#training {
  scroll-margin-top: 0;
  position: relative;
  background: var(--paper);
}
.home-locked {
  width: 100%;
  box-sizing: border-box;
  padding: 64px 8vw;
  border-bottom: 1px solid #d3d6cd;
}
.home-locked h2,
.home-about h2 {
  font:
    400 28px/1.5 Georgia,
    "Songti SC",
    "SimSun",
    serif;
  color: #254650;
  margin: 0 0 16px;
}
.home-locked p,
.home-about p {
  font-size: 14px;
  line-height: 1.9;
  color: #4c6168;
  max-width: 70ch;
  margin: 0 0 18px;
}
.home-locked a,
.home-about a {
  color: #254650;
  font-size: 13px;
  text-underline-offset: 5px;
}
.guest-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-top: 28px;
  font-size: 14px;
}
.home-locked .guest-login {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  box-sizing: border-box;
  padding: 10px 24px;
  border: 1px solid var(--sea);
  border-radius: 99px;
  background: var(--sea);
  color: var(--cream);
  font-size: 14px;
  text-decoration: none;
}
.guest-login:hover {
  background: var(--sea-hover);
}
.home-about {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 8vw;
  padding: 72px 8vw;
}
.published-copy {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.contact-number strong {
  margin-inline-start: 8px;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}
.contact-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 20px;
}
.home-about .contact-status {
  margin-top: 12px;
}
@media (max-width: 700px) {
  .home-about {
    grid-template-columns: 1fr;
    padding: 42px 24px;
    gap: 32px;
  }
  .home-locked {
    padding: 42px 24px;
  }
  .home-locked h2,
  .home-about h2 {
    font-size: 24px;
  }
}
</style>
