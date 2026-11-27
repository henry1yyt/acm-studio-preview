<script setup lang="ts">
import StudioBrand from "../components/StudioBrand.vue";
import StudioIntroduction from "./StudioIntroduction.vue";
import { studioLogoUrl } from "../brand";
import { useNotices } from "../stores/notices";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useAuth } from "../stores/auth";
import { useRouter } from "vue-router";
import { DevelopmentAccess } from "../development";
import { mountOcean } from "../scene/ocean.js";
import { recruitmentPage, type HomeCopy } from "../homeContent";

const props = withDefaults(
  defineProps<{ active?: boolean; accountPage?: boolean; copy?: HomeCopy | null; hint?: HomeCopy | null }>(),
  {
    active: true,
    accountPage: false,
  },
);
const emit = defineEmits<{ enter: []; returnHome: [] }>();
const heading = computed(() => props.copy?.title.split("\n") ?? ["把思考，", "写向远方。"]);
const headingWidth = computed(() => Math.max(1, ...heading.value.map((line) => [...line].length)) * 1.04);
const intro = "在星途学习站，与热爱算法的人同行。\n从每日一题到团队赛场，留下每一次思考与成长。";
const recruitmentUrl = import.meta.env.BASE_URL + recruitmentPage + "#join";
const auth = useAuth(),
  router = useRouter();
const notices = useNotices();
const hero = ref<HTMLElement | null>(null);
const settings = ref<HTMLElement | null>(null);
const settingsTrigger = ref<HTMLButtonElement | null>(null);
const settingsOpen = ref(false);
const paused = ref(false);
let scene: ReturnType<typeof mountOcean> | undefined;
onMounted(() => {
  document.addEventListener("click", dismissOutsideSettings);
  document.addEventListener("keydown", dismissSettingsOnEscape, true);
  if (hero.value) {
    scene = mountOcean(hero.value);
    scene.setVisible(props.active && !notices.visible);
  }
});
watch(
  () => props.active,
  (value) => {
    if (!value) settingsOpen.value = false;
    scene?.setVisible(value && !notices.visible);
  },
  { flush: "sync" },
);
watch(
  () => notices.visible,
  (value) => {
    if (value) settingsOpen.value = false;
    scene?.setVisible(props.active && !value);
  },
  { flush: "sync" },
);
onUnmounted(() => {
  document.removeEventListener("click", dismissOutsideSettings);
  document.removeEventListener("keydown", dismissSettingsOnEscape, true);
  scene?.dispose();
});
function dismissOutsideSettings(event: MouseEvent) {
  if (
    settingsOpen.value &&
    event.target instanceof Node &&
    !settings.value?.contains(event.target)
  ) {
    settingsOpen.value = false;
  }
}
function closeSettingsOnFocusOut(event: FocusEvent) {
  if (
    event.relatedTarget instanceof Node &&
    !settings.value?.contains(event.relatedTarget)
  ) {
    settingsOpen.value = false;
  }
}
function dismissSettingsOnEscape(event: KeyboardEvent) {
  if (event.key !== "Escape" || !settingsOpen.value) return;
  event.preventDefault();
  event.stopPropagation();
  settingsOpen.value = false;
  settingsTrigger.value?.focus();
}
function toggleMotion() {
  paused.value = !paused.value;
  scene?.setPaused(paused.value);
}
function enter() {
  if (auth.user) emit("enter");
  else void router.push("/login");
}
</script>
<template>
  <section
    ref="hero"
    class="hero day ocean-hero"
    :class="{ 'account-hero': accountPage }"
    :aria-labelledby="accountPage ? 'account-title' : 'ocean-title'"
  >
    <div class="visual" aria-hidden="true">
      <div class="sky-layer day"></div>
      <div class="sky-layer sunset"></div>
      <div class="sky-layer night"></div>
      <div class="aurora-atmosphere"></div>
      <canvas id="aurora"></canvas><canvas id="stars"></canvas>
      <div class="clouds"></div>
      <div class="clouds second"></div>
      <div class="sun-bloom-back"></div>
      <div class="sun-bloom-mid"></div>
      <div class="sun-diffusion"></div>
      <div class="sun-streaks"></div>
      <div class="sun-lens"></div>
      <div class="light-scatter"></div>
      <div class="sun-aura"></div>
      <div class="sun-corona"></div>
      <div class="sun-disc"></div>
      <div class="moon"></div>
      <div class="horizon-fog"></div>
      <canvas id="fallbackSea"></canvas><canvas id="sea3d"></canvas>
      <div id="fallbackBoat" aria-label="乘风破浪的帆船（2D 兼容预览）">
        <svg
          viewBox="0 0 270 260"
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="hullPaint" x1="0" y1="0" x2="0" y2="1">
              <stop stop-color="#52798b" />
              <stop offset=".35" stop-color="#294e63" />
              <stop offset="1" stop-color="#0e263c" />
            </linearGradient>
            <linearGradient id="deckPaint" x1="0" y1="0" x2="1" y2=".4">
              <stop stop-color="#e2b88a" />
              <stop offset=".5" stop-color="#a9764c" />
              <stop offset="1" stop-color="#79533e" />
            </linearGradient>
            <linearGradient id="mainCloth" x1="0" y1="0" x2="1" y2=".55">
              <stop stop-color="#fffef6" />
              <stop offset=".45" stop-color="#f1f0df" />
              <stop offset="1" stop-color="#9db4c1" />
            </linearGradient>
            <clipPath id="studioSailBadge">
              <circle cx="96" cy="137" r="21" />
            </clipPath>
            <linearGradient id="jibCloth" x1="0" y1="0" x2="1" y2="1">
              <stop stop-color="#fffef8" />
              <stop offset="1" stop-color="#d5e5ed" />
            </linearGradient>
            <linearGradient id="wakeFade" x1="0" y1="0" x2="1" y2="0">
              <stop stop-color="#ebfbff" stop-opacity="0" />
              <stop offset=".7" stop-color="#ebfbff" stop-opacity=".45" />
              <stop offset="1" stop-color="#ebfbff" stop-opacity="0" />
            </linearGradient>
          </defs>
          <g
            class="wake-lines"
            fill="none"
            stroke="url(#wakeFade)"
            stroke-linecap="round"
          >
            <path
              d="M34 212Q72 206 100 211 M148 214Q204 205 258 218"
              stroke-width="2.5"
            />
            <path
              d="M20 225Q75 218 105 223 M155 224Q207 216 267 232"
              stroke-width="1.7"
            />
          </g>
          <g class="boat-body">
            <path
              d="M42 194 Q128 184 233 190 L247 194 Q222 231 155 237 L89 229 Q61 220 42 194Z"
              fill="url(#hullPaint)"
              stroke="#b1bfc2"
              stroke-width="1.2"
            />
            <path
              d="M44 194 Q123 176 232 188 Q171 205 85 203 Z"
              fill="url(#deckPaint)"
              stroke="#f7e2ba"
              stroke-width="2"
            />
            <path
              d="M47 204 Q135 213 239 196"
              fill="none"
              stroke="#e2d9c5"
              stroke-width="1.8"
            />
            <path
              d="M54 215 Q128 230 220 209"
              fill="none"
              stroke="#97b5c2"
              stroke-opacity=".64"
              stroke-width="1.2"
            />
            <path
              d="M66 187L69 160 M215 184L214 161 M78 184L79 165 M202 183L202 166"
              stroke="#ece0c2"
              stroke-width="2"
            />
            <path
              d="M65 159Q138 154 217 161"
              stroke="#e6dfcb"
              stroke-width="1.9"
              fill="none"
            />
            <path
              d="M172 181L181 166 Q195 164 207 169L213 184Z"
              fill="#d9e0df"
              stroke="#d3b38d"
              stroke-width="1.5"
            />
            <path
              d="M180 173Q194 169 205 174L207 181L182 181Z"
              fill="#315e71"
              stroke="#eef6ee"
              stroke-width="1.2"
            />
            <path d="M193 170L193 183" stroke="#d8e0d9" stroke-width="1.5" />
            <path
              d="M81 195 Q143 200 205 189"
              fill="none"
              stroke="#f0d6a9"
              stroke-width=".8"
              opacity=".8"
            />
            <path d="M126 29L127 199" stroke="#5a5e64" stroke-width="5" />
            <path d="M125 29L126 199" stroke="#f9edd5" stroke-width="1.8" />
            <path
              d="M128 32L71 187 M128 32L230 187 M127 54L45 192 M127 54L215 193"
              fill="none"
              stroke="#f4e9d8"
              stroke-opacity=".8"
              stroke-width=".95"
            />
            <g class="sail-main">
              <path
                d="M120 45L99 50Q79 111 51 179Q92 193 123 185Z"
                fill="url(#mainCloth)"
                stroke="#e9e0d5"
                stroke-width="1.25"
              />
              <path
                d="M120 65Q90 131 65 177 M122 93Q96 146 75 180 M121 123Q99 159 86 183"
                fill="none"
                stroke="#b2bcc0"
                stroke-opacity=".47"
                stroke-width=".7"
              />
              <image
                :href="studioLogoUrl"
                x="75"
                y="116"
                width="42"
                height="42"
                preserveAspectRatio="xMidYMid meet"
                clip-path="url(#studioSailBadge)"
              />
            </g>
            <g class="sail-jib">
              <path
                d="M133 67 Q175 115 229 184 Q184 193 133 184Z"
                fill="url(#jibCloth)"
                stroke="#f9f4e8"
                stroke-width="1.1"
              />
              <path
                d="M143 100 Q175 155 216 184 M142 136Q171 173 201 188"
                fill="none"
                stroke="#8fa5b0"
                stroke-opacity=".43"
                stroke-width=".75"
              />
            </g>
            <path d="M53 185L130 188" stroke="#af8769" stroke-width="2.6" />
            <path d="M127 26L136 27" stroke="#edd7ad" stroke-width="3" />
            <path
              class="boat-pennant"
              d="M129 27 Q149 22 162 30L147 38L129 35Z"
              fill="#eed8aa"
              stroke="#fff3db"
              stroke-width="1"
            />
          </g>
        </svg>
      </div>
      <canvas id="birds"></canvas>
      <div class="scene-vignette"></div>
    </div>
    <header class="ocean-header">
      <StudioBrand class="ocean-wordmark" />
      <nav v-if="accountPage" aria-label="账号页导航">
        <RouterLink to="/">返回首页</RouterLink>
      </nav>
      <nav v-else aria-label="首页导航">
        <button
          type="button"
          class="notice-trigger"
          @click="notices.show('sea')"
        >
          公告
        </button>
        <StudioIntroduction />
        <button type="button" class="ocean-header-enter" @click="enter">
          {{ auth.user ? "训练概览" : "成员登录" }}
          <span aria-hidden="true">↘</span>
        </button>
      </nav>
      <div
        ref="settings"
        class="scene-settings"
        @focusout="closeSettingsOnFocusOut"
      >
        <button
          ref="settingsTrigger"
          type="button"
          class="scene-settings-trigger"
          aria-label="海景设置"
          aria-controls="ocean-scene-settings"
          :aria-expanded="settingsOpen"
          title="海景设置"
          @click="settingsOpen = !settingsOpen"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <polygon
              points="9.5 4.7 10.4 2.1 13.6 2.1 14.5 4.7 15.4 5.1 17.9 3.9 20.1 6.1 18.9 8.6 19.3 9.5 21.9 10.4 21.9 13.6 19.3 14.5 18.9 15.4 20.1 17.9 17.9 20.1 15.4 18.9 14.5 19.3 13.6 21.9 10.4 21.9 9.5 19.3 8.6 18.9 6.1 20.1 3.9 17.9 5.1 15.4 4.7 14.5 2.1 13.6 2.1 10.4 4.7 9.5 5.1 8.6 3.9 6.1 6.1 3.9 8.6 5.1"
            />
            <circle cx="12" cy="12" r="3.2" />
          </svg>
        </button>
        <div
          v-show="settingsOpen"
          id="ocean-scene-settings"
          class="scene-controls"
          role="region"
          aria-label="海景设置"
          @wheel.stop
          @touchstart.stop
          @touchend.stop
          @keydown.stop
        >
          <div class="scene-controls-top">
            <div class="beijing-time">
              北京时间 <time id="cnTime" aria-label="北京时间">--:--:--</time>
            </div>
            <span id="sceneModeText" aria-live="polite">自动跟随中国时间</span>
          </div>
          <div class="switcher" role="group" aria-label="自动或手动切换风景">
            <button
              type="button"
              id="autoScene"
              aria-pressed="true"
              title="按北京时间自动切换场景"
            >
              自动
            </button>
            <span class="scene-divider" aria-hidden="true"></span>
            <button type="button" data-scene="day" aria-pressed="true">
              晴昼
            </button>
            <button type="button" data-scene="sunset" aria-pressed="false">
              日落
            </button>
            <button type="button" data-scene="night" aria-pressed="false">
              星夜
            </button>
          </div>
          <div class="render-switch-row">
            <div class="render-switch" role="group" aria-label="海洋渲染模式">
              <button
                id="render3d"
                type="button"
                aria-pressed="true"
                title="Three.js 真实 3D 海浪与立体帆船"
              >
                立体
              </button>
              <button
                id="render2d"
                type="button"
                aria-pressed="false"
                title="Canvas 2D 风格化动态海面"
              >
                简约
              </button>
            </div>
            <button
              class="motion-toggle"
              type="button"
              :aria-pressed="paused"
              @click="toggleMotion"
            >
              {{ paused ? "播放海景" : "暂停海景" }}
            </button>
          </div>
          <p id="renderStatus" role="status">海景加载中…</p>
        </div>
      </div>
    </header>
    <div v-if="accountPage" class="ocean-account"><slot /></div>
    <div v-else class="ocean-copy">
      <h1 id="ocean-title" :style="copy ? { '--heading-columns': headingWidth } : undefined">
        {{ heading[0] }}<template v-if="heading[1]"><br /><em>{{ heading[1] }}</em></template>
      </h1>
      <p class="ocean-intro">
        {{ copy?.body ?? intro }}
      </p>
      <div v-if="auth.user" class="ocean-welcome">
        <p>{{ auth.user.display_name }}，欢迎回到工作室。</p>
        <div class="ocean-actions">
          <RouterLink to="/workspace/daily" class="ocean-primary"
            >今日的每日一题 <span aria-hidden="true">↗</span></RouterLink
          >
          <button
            type="button"
            class="ocean-text-link overview-link"
            @click="enter"
          >
            查看训练概览 <span aria-hidden="true">↘</span>
          </button>
        </div>
      </div>
      <div v-else class="ocean-guest">
        <div class="ocean-actions">
          <RouterLink id="home-login" to="/login" class="ocean-primary">
            登录 <span aria-hidden="true">↗</span>
          </RouterLink>
          <DevelopmentAccess @return-home="emit('returnHome')" />
        </div>
        <div class="ocean-login-help">
          <a :href="recruitmentUrl">招新咨询 <span aria-hidden="true">↗</span></a>
        </div>
      </div>
    </div>
    <div v-if="!accountPage" class="ocean-bottom">
      <span>{{ hint?.title ?? "算法 · 竞赛 · 协作" }}</span
      ><button type="button" :aria-label="hint?.body ?? '向下进入训练区'" @click="emit('enter')">
        <span>{{ hint?.body ?? "向下，进入训练区" }}</span>
        <svg
          width="32"
          height="32"
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M4 7h12l-6 7z" />
        </svg>
      </button>
    </div>
    <div hidden aria-hidden="true">
      <span id="voyageMeters"></span><span id="voyageKnots"></span>
    </div>
  </section>
</template>
<style scoped src="../assets/ocean.css"></style>
<style scoped>
.ocean-hero {
  --cream: #fff1d5;
  --ocean-gutter: clamp(18px, 6vw, 108px);
  font-family: "Segoe UI", "Microsoft YaHei", sans-serif;
}
.ocean-hero:not(.account-hero) {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto 1fr auto;
  min-height: 100svh;
  height: auto;
  --ocean-copy-shade: linear-gradient(
    90deg, #09243dc2 0%, #102c4596 30%, #0c294246 50%, transparent 72%
  );
}
.account-hero {
  display: flex;
  flex-direction: column;
  height: auto;
  min-height: 100svh;
}
.account-hero .ocean-header {
  order: -1;
  flex-shrink: 0;
}
.ocean-account {
  position: relative;
  z-index: 7;
  display: grid;
  align-content: center;
  min-height: calc(100svh - 92px);
  padding: 32px 6vw 64px;
}
.ocean-header {
  position: relative;
  z-index: 8;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 92px;
  margin: 0 var(--ocean-gutter);
  border-bottom: 1px solid #ffffff52;
  padding: 0;
}
.ocean-wordmark {
  display: flex;
  align-items: center;
  gap: 15px;
  color: #fff9ec;
  text-decoration: none;
}
.ocean-wordmark span {
  font:
    400 22px/1.2 Georgia,
    "Times New Roman",
    serif;
  letter-spacing: 0.15em;
}
.ocean-wordmark small {
  display: block;
  font:
    11px/1.5 "Microsoft YaHei",
    sans-serif;
  letter-spacing: 0.1em;
  margin-top: 7px;
}
.ocean-header nav {
  display: flex;
  align-items: center;
  margin-inline-start: auto;
  gap: clamp(8px, 1.8vw, 24px);
  font-size: 13px;
  text-shadow: 0 1px 5px #071b308c;
}
.ocean-header nav a {
  color: #fff9ec;
  text-decoration: none;
}
.ocean-header nav .notice-trigger,
.ocean-header nav :deep(.studio-introduction) {
  color: #fff9ec;
  border-color: transparent;
  padding-inline: 8px;
  background: transparent;
}
.ocean-header nav .notice-trigger:hover,
.ocean-header nav :deep(.studio-introduction:hover) {
  text-decoration: underline;
  text-underline-offset: 4px;
}
.ocean-header nav button {
  color: #fff9ec;
  background: #153449b0;
  border: 1px solid #ffffff8a;
  border-radius: 99px;
  padding: 12px 22px;
  min-height: 44px;
  min-width: 44px;
  font: inherit;
  cursor: pointer;
}
.ocean-header nav .ocean-header-enter:hover {
  background: #153449e8;
}
.ocean-copy {
  position: relative;
  z-index: 7;
  align-self: center;
  justify-self: start;
  min-width: 0;
  max-width: min(620px, 49vw);
  margin-inline: var(--ocean-gutter);
  padding-block: clamp(18px, 5svh, 48px);
}
.ocean-copy h1 {
  --heading-size: clamp(44px, min(6.4vw, 10.5svh), 96px);
  --heading-width: min(620px, 49vw);
  font:
    400 var(--heading-size)/1.2 Georgia,
    "Songti SC",
    "SimSun",
    serif;
  font-size: min(var(--heading-size), calc(var(--heading-width) / var(--heading-columns, 1)));
  letter-spacing: 0.015em;
  margin: 0 0 clamp(14px, 3svh, 26px);
  text-shadow: 0 3px 24px #071b3059;
  color: #fff9ec;
}
.ocean-copy h1 em {
  font-weight: 400;
  color: var(--cream);
}
.ocean-copy h1,
.ocean-bottom span {
  overflow-wrap: anywhere;
}
.ocean-intro {
  color: #fff9ec;
  font-size: clamp(14px, 1.1vw, 16px);
  line-height: 1.85;
  letter-spacing: 0.025em;
  margin: 0 0 clamp(16px, 3.2svh, 28px);
  text-shadow: 0 2px 8px #071b30;
  white-space: pre-line;
  text-wrap: pretty;
  overflow-wrap: anywhere;
}
.ocean-welcome p {
  color: var(--cream);
  font-size: 14px;
  margin: 0 0 14px;
  overflow-wrap: anywhere;
}
.ocean-primary {
  margin: 0;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 26px;
  height: 46px;
  padding: 0 23px;
  background: #fff3df;
  border: 1px solid #fff3df;
  color: #23465a;
  border-radius: 99px;
  font:
    500 13px "Microsoft YaHei",
    sans-serif;
  cursor: pointer;
  text-decoration: none;
  transition:
    background 0.2s,
    transform 0.2s;
}
.ocean-primary:hover {
  background: #fff9ec;
  transform: translateY(-2px);
}
.ocean-primary:disabled {
  opacity: 0.7;
  cursor: wait;
  transform: none;
}
.ocean-login-help {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 24px;
  margin-top: 8px;
  color: #fff1d5;
  font-size: 12px;
}
.ocean-login-help a,
.ocean-text-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  color: #fff9ec;
  text-underline-offset: 5px;
}
.ocean-login-help a:hover,
.ocean-text-link:hover {
  text-decoration: underline;
}
.ocean-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 24px;
}
.ocean-text-link {
  font-size: 13px;
}
.overview-link {
  border: 0;
  background: none;
  color: #fff9ec;
  padding: 12px 0;
  font-family: inherit;
  cursor: pointer;
}
.ocean-primary {
  text-decoration: none;
}
.ocean-bottom {
  position: relative;
  z-index: 7;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px clamp(16px, 4vw, 52px);
  margin-inline: var(--ocean-gutter);
  padding-block-end: max(clamp(12px, 3svh, 32px), env(safe-area-inset-bottom));
  color: #fff9ec;
  font-size: 12px;
  letter-spacing: 0.08em;
}
.ocean-bottom > span {
  color: #fff1d5;
}
.ocean-bottom button {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  border: 0;
  background: none;
  color: inherit;
  padding: 8px 0;
  font: inherit;
  letter-spacing: 0.05em;
  cursor: pointer;
}
.ocean-bottom button svg {
  flex-shrink: 0;
  padding: 4px;
  border: 1px solid #ffefcf80;
  border-radius: 50%;
}
.ocean-bottom button:hover svg {
  background: #fff1d529;
}
.ocean-hero :is(a, button, input):focus-visible {
  outline: 3px solid #fff0c9;
  outline-offset: 4px;
}
.account-hero
  .ocean-account
  :deep(.login-panel :is(a, button, input):focus-visible) {
  outline: 3px solid var(--focus);
  outline-offset: 3px;
}
.ocean-hero ::selection {
  background: #fff0c9;
  color: #102c42;
}
@media (max-width: 900px) {
  .ocean-hero {
    --ocean-gutter: clamp(18px, 6vw, 24px);
  }
  .ocean-account {
    min-height: 0;
    padding: 24px 24px 64px;
  }
  .ocean-header {
    height: 76px;
  }
  .ocean-wordmark span {
    font-size: 19px;
  }
}
@media (max-width: 600px) {
  .ocean-account {
    padding-inline: 20px;
  }
  .ocean-header {
    gap: 4px;
  }
  .ocean-wordmark {
    gap: 9px;
  }
  .ocean-wordmark span {
    font-size: 17px;
    letter-spacing: 0.08em;
  }
  .ocean-wordmark small {
    font-size: 9px;
  }
  .ocean-wordmark svg {
    width: 24px;
  }
  .ocean-header nav {
    gap: 0;
    font-size: 12px;
  }
  .ocean-header nav .ocean-header-enter {
    display: none;
  }
  .ocean-header nav .notice-trigger,
  .ocean-header nav :deep(.studio-introduction) {
    padding-inline: 4px;
  }
  .ocean-header nav :deep(.studio-introduction) {
    gap: 3px;
    padding-inline: 3px;
  }
  .ocean-header nav :deep(.studio-introduction svg) {
    width: 13px;
  }
  .ocean-header .scene-settings {
    margin-inline-start: 0;
  }
}
@media (max-width: 600px) and (orientation: portrait) {
  .ocean-hero:not(.account-hero) {
    --ocean-copy-shade: radial-gradient(
      ellipse 100% 46% at 4% 38%, #102b46c2 8%, #102b468a 63%, transparent 100%
    );
  }
  .ocean-copy {
    align-self: start;
    max-width: 440px;
    padding-block: clamp(20px, 6svh, 54px) 14px;
  }
  .ocean-copy h1 {
    --heading-size: clamp(34px, min(12.6vw, 7svh), 68px);
    --heading-width: min(440px, calc(100vw - 2 * var(--ocean-gutter)));
  }
  .ocean-intro {
    letter-spacing: 0;
    line-height: 1.75;
  }
}
@media (max-width: 389px) {
  .ocean-hero:not(.account-hero) .ocean-header {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-content: center;
    gap: 0 8px;
    height: auto;
    padding-block: 10px 4px;
  }
  .ocean-hero:not(.account-hero) .ocean-wordmark {
    grid-column: 1 / -1;
  }
  .ocean-hero:not(.account-hero) .ocean-header nav {
    margin-inline-start: 0;
  }
}
@media (max-height: 560px) and (orientation: landscape) {
  .ocean-hero:not(.account-hero) .ocean-header {
    height: 64px;
  }
  .ocean-copy {
    padding-block: 10px 6px;
  }
  .ocean-copy h1 {
    --heading-size: clamp(30px, 9.1svh, 48px);
    margin-bottom: 12px;
  }
  .ocean-intro {
    line-height: 1.55;
    margin-bottom: 12px;
  }
  .ocean-login-help {
    margin-top: 0;
  }
  .ocean-welcome p {
    margin-bottom: 8px;
  }
  .ocean-bottom {
    padding-block-end: max(6px, env(safe-area-inset-bottom));
  }
}
@media (prefers-reduced-motion: reduce) {
  .ocean-hero * {
    transition: none !important;
  }
  .ocean-primary:hover {
    transform: none;
  }
}
</style>
