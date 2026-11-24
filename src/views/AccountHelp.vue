<script setup lang="ts">
import StudioBrand from "../components/StudioBrand.vue";
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { ojPlatforms, ojProfileUrl, ojSettingsUrl } from "../ojPlatforms";
import { useRoute, useRouter } from "vue-router";
const route = useRoute(),
  router = useRouter();
const guides = ojPlatforms;
const handle = ref(
  typeof route.query.handle === "string" ? route.query.handle : "",
);
watch(
  () => route.query.handle,
  (value) => (handle.value = typeof value === "string" ? value : ""),
);

const guide = computed(
  () => guides.find((g) => g.id === route.query.platform) || guides[0]!,
);
const profileUrl = computed(() => ojProfileUrl(guide.value.id, handle.value));
const settingsUrl = computed(() => ojSettingsUrl(guide.value.id, handle.value));
const imageDialog = ref<HTMLDialogElement | null>(null);
const preview = ref<{ src: string; name: string; alt: string } | null>(null);
let imageOpener: HTMLElement | null = null;
let previousOverflow = "";
function openImage(event: MouseEvent) {
  if (!guide.value.screenshot || imageDialog.value?.open) return;
  imageOpener = event.currentTarget as HTMLElement;
  preview.value = {
    src: guide.value.screenshot,
    name: guide.value.name,
    alt: imageOpener.querySelector("img")?.alt || guide.value.name + "操作截图",
  };
  previousOverflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = "hidden";
  imageDialog.value?.showModal();
}
function closeImage() {
  if (!preview.value) return;
  imageDialog.value?.close();
  preview.value = null;
  document.documentElement.style.overflow = previousOverflow;
  if (imageOpener?.isConnected) imageOpener.focus({ preventScroll: true });
  imageOpener = null;
}
watch(() => route.fullPath, closeImage);
onBeforeUnmount(closeImage);
function choose(id: string) {
  handle.value = "";
  router.replace({ query: { platform: id }, hash: route.hash });
}
</script>
<template>
  <div class="account-help">
    <header class="help-header">
      <StudioBrand />
      <div>
        <span>帮助中心</span
        ><RouterLink
          :to="{
            path: '/workspace/profile',
            query: { panel: 'accounts', platform: guide.id },
          }"
          >返回平台绑定</RouterLink
        >
      </div>
    </header>
    <main class="help-layout">
      <aside class="help-sidebar">
        <h2>账号与记录</h2>
        <nav aria-label="帮助目录">
          <RouterLink :to="{ hash: '#binding' }">账号绑定教程</RouterLink>
          <RouterLink :to="{ hash: '#sync' }">同步范围</RouterLink>
          <RouterLink :to="{ hash: '#ownership' }">重复账号处理</RouterLink>
          <RouterLink :to="{ hash: '#questions' }">常见问题</RouterLink>
        </nav>
        <p>选择你使用的平台</p>
        <nav aria-label="平台教程" class="help-platforms">
          <button
            v-for="g in guides"
            :key="g.id"
            :aria-pressed="guide.id === g.id"
            @click="choose(g.id)"
          >
            {{ g.name }}
          </button>
        </nav>
        <p class="sidebar-note">
          不收集平台密码或 Cookie，所有验证由你在本人 OJ 资料中完成。
        </p>
      </aside>
      <article class="help-article">
        <h1>绑定账号与同步记录</h1>
        <p class="help-lead">
          从找到账号标识，到验证和同步，按下面的步骤完成。
        </p>
        <nav class="platform-shortcuts" aria-label="平台快捷入口">
          <a :href="guide.home" target="_blank" rel="noopener noreferrer"
            >打开{{ guide.name }}网站</a
          >
          <a
            v-if="settingsUrl"
            :href="settingsUrl"
            target="_blank"
            rel="noopener noreferrer"
            >进入{{ guide.name }}个人资料设置</a
          >
          <a
            v-if="profileUrl"
            :href="profileUrl"
            target="_blank"
            rel="noopener noreferrer"
            >查看该账号公开主页</a
          >
        </nav>
        <label class="help-handle"
          >{{
            ["luogu", "nowcoder"].includes(guide.id)
              ? "你的数字 UID"
              : "你的平台用户名"
          }}
          <input
            v-model="handle"
            :inputmode="
              ['luogu', 'nowcoder'].includes(guide.id) ? 'numeric' : 'text'
            "
            maxlength="80"
            :placeholder="guide.example"
            autocomplete="off"
          />
          <span>填写本人标识后，上方链接会指向你的主页和修改入口。</span>
        </label>
        <p class="shortcut-note">
          平台链接均在新标签页打开；请先在对应平台登录本人账号。{{
            !profileUrl
              ? "从绑定账号旁的教程进入，还可直接查看该账号的公开主页。"
              : ""
          }}{{
            guide.id === "qoj"
              ? "QOJ 暂无可用资料设置直达入口，请登录后使用站内个人菜单。"
              : ""
          }}
        </p>
        <section id="binding" aria-labelledby="guide-title">
          <div class="guide-title">
            <h2 id="guide-title">{{ guide.name }} 绑定教程</h2>
            <span>{{
              guide.id === "qoj" ? "当前受限" : "公开资料验证码验证"
            }}</span>
          </div>
          <p class="muted">
            {{
              guide.screenshot
                ? "第3步为真实平台操作截图，其余为操作位置示意。截图中的账号和验证码仅用于展示位置，请使用本站本次生成的验证码。"
                : "下图为操作位置示意，网址与验证码均是示例，不是真实平台截图。"
            }}
          </p>
          <div class="help-instructions">
            <section class="guide-step">
              <div>
                <h3><span>1</span>找到本人账号标识</h3>
                <p>
                  登录 {{ guide.name }} 并打开本人主页，复制网址最后一段{{
                    ["luogu", "nowcoder"].includes(guide.id)
                      ? "数字 UID"
                      : "用户名"
                  }}。不要填写昵称或整个网址。
                </p>
              </div>
              <figure class="guide-figure">
                <figcaption>本人主页网址 · 示意</figcaption>
                <div class="guide-url">
                  {{ guide.url.slice(0, -guide.example.length)
                  }}<mark>{{ guide.example }}</mark>
                </div>
                <p>复制高亮的这一段</p>
              </figure>
            </section>
            <section class="guide-step">
              <div>
                <h3><span>2</span>保存标识并生成验证码</h3>
                <p>
                  回到本站“平台绑定”，选择
                  {{ guide.name }}、保存标识，再点击“去验证”。{{
                    guide.id === "qoj"
                      ? "QOJ 当前不能生成验证码，只能保存标识备忘。"
                      : "在验证页点击“生成验证码”，复制本次完整验证码。"
                  }}
                </p>
                <RouterLink
                  :to="{
                    path: '/workspace/profile',
                    query: { panel: 'accounts', platform: guide.id },
                  }"
                  >去保存 {{ guide.name }} 账号</RouterLink
                >
              </div>
              <figure class="guide-figure">
                <figcaption>本站平台绑定 · 示意</figcaption>
                <dl class="guide-form">
                  <div>
                    <dt>平台</dt>
                    <dd>{{ guide.name }}</dd>
                  </div>
                  <div>
                    <dt>
                      {{
                        ["luogu", "nowcoder"].includes(guide.id)
                          ? "数字 UID"
                          : "用户名"
                      }}
                    </dt>
                    <dd>
                      <mark>{{ guide.example }}</mark>
                    </dd>
                  </div>
                </dl>
                <p>保存标识 → 去验证 → 生成验证码</p>
              </figure>
            </section>
            <section
              class="guide-step"
              :class="{ 'guide-step-with-screenshot': guide.screenshot }"
            >
              <div>
                <h3><span>3</span>把验证码放进指定字段</h3>
                <p>{{ guide.note }}</p>
                <a
                  v-if="settingsUrl"
                  :href="settingsUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  >打开 {{ guide.name }} 资料设置</a
                >
              </div>
              <figure
                v-if="guide.screenshot"
                class="guide-figure real-platform-shot"
              >
                <figcaption>{{ guide.name }} 真实页面操作示例</figcaption>
                <button
                  type="button"
                  class="screenshot-open"
                  :aria-label="'放大查看 ' + guide.name + ' 操作截图'"
                  aria-haspopup="dialog"
                  @click="openImage"
                >
                  <img
                    :src="guide.screenshot"
                    :alt="
                      guide.id === 'codeforces'
                        ? 'Codeforces SOCIAL设置：箭头指向Last name (English)，将该项完整替换为验证码。'
                        : guide.id === 'luogu'
                          ? '洛谷本人主页：点击签名，在原内容后用空格分隔追加验证码。'
                          : '牛客竞赛主页：点击右上角编辑，在个人简介后用空格分隔追加验证码并确认。'
                    "
                    loading="lazy"
                    decoding="async"
                  />
                </button>
                <p>
                  点击图片放大查看，点击空白区域或右上角 ×
                  返回。请勿照抄截图中的账号或验证码。
                </p>
              </figure>
              <figure v-else class="guide-figure">
                <figcaption>{{ guide.name }} 公开资料 · 字段示意</figcaption>
                <div class="guide-field">
                  <span>{{ guide.field }}</span
                  ><code>{{
                    guide.id === "qoj"
                      ? "当前未开放此验证流程"
                      : guide.id === "codeforces"
                        ? "DLU-ACM-一次性验证码"
                        : "原有内容 DLU-ACM-一次性验证码"
                  }}</code>
                </div>
                <p>
                  {{
                    guide.id === "codeforces"
                      ? "整项替换为验证码；验证后可恢复原姓氏"
                      : "完整验证码放在这里，与原内容用空格分隔"
                  }}
                </p>
              </figure>
            </section>
            <section class="guide-step guide-final">
              <div>
                <h3><span>4</span>检查成功后开始同步</h3>
                <p v-if="guide.id !== 'qoj'">
                  保存平台资料后，回到本站点击“检查公开资料”。验证成功后可以删除公开验证码，再到“数据同步”启用账号并同步。
                </p>
                <p v-else>
                  QOJ
                  的匿名资料和提交列表要求登录，暂不可验证或同步。本站不会将登录页当作空记录或同步成功。
                </p>
              </div>
              <div class="guide-timing">
                <strong>验证码有效期 15 分钟</strong
                ><span
                  >最多检查 5 次，每次间隔 30 秒；一分钟后可重新生成。</span
                >
              </div>
            </section>
          </div>
        </section>
        <section id="sync" class="help-section">
          <h2>能同步哪些真实记录？</h2>
          <p>{{ guide.scope }}</p>
          <p>
            一键同步分别处理各账号，待验证、停用或受限账号会显示原因。任务进度由服务端保存，关闭页面不取消任务。未匹配不代表未通过。
          </p>
          <RouterLink to="/workspace/profile?panel=sync"
            >前往数据同步</RouterLink
          >
        </section>
        <section id="ownership" class="help-section">
          <h2>重复账号如何处理？</h2>
          <p>
            只填写别人的 ID
            无法获得控制权。新的账号必须用本次验证码证明能够修改该 OJ
            的公开资料。验证成功后，新绑定生效，旧绑定的验证、同步任务和每日计划停用。
          </p>
          <p>
            旧账号的私人题目、笔记和历史提交保留，不转移给新账号；此前未验证的记录不会自动获得认证。
          </p>
        </section>
        <section id="questions" class="help-section">
          <h2>常见问题</h2>
          <details open>
            <summary>公开资料里有验证码，为什么仍然验证失败？</summary>
            <p>
              核对是否使用本次完整验证码、是否修改指定字段、主页是否公开。平台更新可能延迟，等待
              30 秒后再检查；过期、次数耗尽或标识变化时重新生成。
            </p>
          </details>
          <details>
            <summary>同步失败会清空原有记录吗？</summary>
            <p>
              不会。平台要求登录、隐私限制或网络异常时保留已成功保存的记录和游标，失败批次会说明原因。你可以在同步页查看进度、取消未完成项或重试失败项。
            </p>
          </details>
          <details>
            <summary>洛谷为什么没有按天新增的提交数量？</summary>
            <p>
              当前来源只有已通过题目快照，没有提交 ID
              或通过时间。快照不被伪造成带时间的提交，也不计入按时间统计的新增
              AC 和排行榜。
            </p>
          </details>
        </section>
      </article>
    </main>
    <Teleport to="body">
      <dialog
        ref="imageDialog"
        class="screenshot-dialog"
        aria-labelledby="screenshot-dialog-title"
        @cancel.prevent="closeImage"
        @click.self="closeImage"
      >
        <h2 id="screenshot-dialog-title" class="screenshot-title">
          {{ preview?.name }} 操作截图
        </h2>
        <button
          type="button"
          class="screenshot-close"
          aria-label="关闭截图，返回教程"
          autofocus
          @click="closeImage"
        >
          <span aria-hidden="true">×</span>
        </button>
        <img v-if="preview" :src="preview.src" :alt="preview.alt" />
      </dialog>
    </Teleport>
  </div>
</template>
<style scoped>
.screenshot-open {
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  cursor: zoom-in;
}
.screenshot-dialog {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100dvh;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 72px 20px 24px;
  box-sizing: border-box;
  border: 0;
  background: transparent;
  color: white;
}
.screenshot-dialog[open] {
  display: grid;
  place-items: center;
}
.screenshot-dialog::backdrop {
  background: rgb(8 24 35 / 92%);
}
.screenshot-dialog > img {
  display: block;
  width: auto;
  height: auto;
  max-width: 100%;
  max-height: calc(100dvh - 96px);
  object-fit: contain;
}
.screenshot-title {
  position: absolute;
  top: 24px;
  left: 20px;
  margin: 0;
  max-width: calc(100% - 96px);
  font-size: 16px;
}
.screenshot-close {
  position: absolute;
  top: 12px;
  right: 12px;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 1px solid rgb(255 255 255 / 55%);
  border-radius: 50%;
  background: #102b3c;
  color: white;
  font-size: 30px;
  line-height: 1;
}
.screenshot-close:hover {
  background: #254650;
}
.screenshot-close:focus-visible,
.screenshot-open:focus-visible {
  outline: 3px solid #eebf69;
  outline-offset: 4px;
}
.platform-shortcuts {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 24px;
  font-size: 14px;
}
.shortcut-note {
  font-size: 12px;
  color: var(--muted);
  line-height: 1.8;
  margin: 12px 0 28px;
}
.account-help {
  background: var(--paper);
  min-height: 100vh;
  color: var(--ink);
}
.help-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 24px;
  max-width: 1280px;
  margin: 0 auto;
  padding: 24px 32px;
  border-bottom: 1px solid var(--line);
}
.help-header > a {
  font-weight: 650;
}
.help-header > div {
  display: flex;
  align-items: center;
  gap: 24px;
  font-size: 14px;
}
.help-handle {
  display: block;
  max-width: 420px;
  margin: 20px 0;
}
.help-handle input {
  display: block;
  width: 100%;
  margin: 8px 0;
}
.help-handle span {
  display: block;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.8;
}
.guide-step.guide-step-with-screenshot {
  grid-template-columns: minmax(0, 1fr);
}
.real-platform-shot img {
  display: block;
  width: 100%;
  height: auto;
}
.help-header span {
  color: var(--muted);
}
.help-layout {
  display: grid;
  grid-template-columns: 190px minmax(0, 1fr);
  gap: 56px;
  max-width: 1280px;
  margin: 0 auto;
  padding: 40px 32px 80px;
  align-items: start;
}
.help-sidebar {
  position: sticky;
  top: 24px;
  min-width: 0;
}
.help-sidebar h2 {
  font-size: 16px;
  margin: 0 0 16px;
}
.help-sidebar > nav:first-of-type {
  display: grid;
  gap: 4px;
}
.help-sidebar nav > a {
  padding: 8px 0;
  font-size: 14px;
}
.help-sidebar > p {
  font-size: 12px;
  color: var(--muted);
  margin: 28px 0 12px;
  line-height: 1.8;
}
.help-platforms {
  display: grid;
  gap: 6px;
}
.help-platforms button {
  text-align: left;
  padding: 10px 14px;
  border-radius: 7px;
  font-size: 14px;
  background: transparent;
  color: var(--ink);
}
.help-platforms button[aria-pressed="true"] {
  background: var(--ink);
  color: var(--surface);
}
.help-platforms button:not([aria-pressed="true"]):hover {
  background: var(--accent-soft);
  color: var(--ink);
}
.help-sidebar .sidebar-note {
  padding-top: 20px;
  border-top: 1px solid var(--line);
}
.help-article {
  min-width: 0;
}
h1 {
  font-size: 30px;
  margin: 0 0 12px;
}
.help-lead {
  font-size: 16px;
  color: var(--muted);
  margin: 0 0 36px;
}
p {
  line-height: 1.85;
  max-width: 72ch;
}
.guide-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.guide-title h2 {
  font-size: 22px;
  margin: 0;
}
.guide-title > span {
  font-size: 12px;
  color: var(--muted);
}
#binding > .muted {
  font-size: 12px;
  margin-top: 12px;
}
section[id] {
  scroll-margin-top: 24px;
}
.guide-step {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr);
  gap: 28px;
  align-items: start;
  padding: 28px 0;
  border-bottom: 1px solid var(--line);
}
.guide-step h3 {
  display: flex;
  gap: 10px;
  align-items: center;
  font-size: 16px;
  margin: 0 0 12px;
}
.guide-step h3 > span {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  background: var(--accent-soft);
  border-radius: 50%;
  color: var(--ink);
  font-size: 13px;
}
.guide-step p,
.guide-step a {
  font-size: 14px;
}
.guide-step p {
  margin-bottom: 12px;
}
.guide-figure {
  margin: 0;
  padding: 20px;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: 12px;
  min-width: 0;
}
figcaption {
  font-size: 12px;
  color: var(--muted);
  margin-bottom: 16px;
}
.guide-url {
  overflow-wrap: anywhere;
  line-height: 2;
  font:
    13px/2 ui-monospace,
    monospace;
}
mark {
  display: inline-block;
  background: #d5eaf4;
  color: #123a51;
  padding: 3px;
}
.guide-figure p {
  font-size: 12px;
  margin: 14px 0 0;
  color: var(--muted);
}
.guide-form {
  display: grid;
  gap: 14px;
  margin: 0;
}
.guide-form > div {
  display: grid;
  grid-template-columns: 70px minmax(0, 1fr);
  gap: 12px;
  align-items: center;
  font-size: 13px;
}
dt {
  color: var(--muted);
}
dd {
  margin: 0;
  overflow-wrap: anywhere;
}
.guide-field {
  display: grid;
  gap: 10px;
  font-size: 13px;
}
code {
  overflow-wrap: anywhere;
  white-space: normal;
  background: var(--surface-muted);
  padding: 12px;
  border: 1px solid #beced8;
  border-radius: 6px;
  font-size: 12px;
  line-height: 1.8;
}
.guide-timing {
  display: grid;
  gap: 10px;
  padding: 20px;
  background: #eaf1f6;
  border-radius: 10px;
  font-size: 14px;
}
.guide-timing span {
  color: var(--muted);
  font-size: 13px;
  line-height: 1.8;
}
.help-section {
  padding-top: 36px;
}
.help-section h2 {
  font-size: 21px;
  margin: 0 0 16px;
}
.help-section p {
  font-size: 14px;
}
.help-section details {
  border-bottom: 1px solid var(--line);
  padding: 16px 0;
}
.help-section summary {
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
}
.help-section details p {
  padding-top: 12px;
  margin: 0;
}
@media (max-width: 1000px) {
  .help-layout {
    grid-template-columns: 160px minmax(0, 1fr);
    gap: 32px;
  }
  .guide-step {
    grid-template-columns: 1fr;
    gap: 20px;
  }
}
@media (max-width: 640px) {
  .help-header {
    padding: 20px;
  }
  .help-header > div {
    gap: 16px;
  }
  .help-header span {
    display: none;
  }
  .help-layout {
    grid-template-columns: 1fr;
    padding: 24px 20px 60px;
    gap: 28px;
  }
  .help-sidebar {
    position: static;
  }
  .help-sidebar h2,
  .help-sidebar > nav:first-of-type,
  .help-sidebar > p {
    display: none;
  }
  .help-platforms {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding-bottom: 20px;
    border-bottom: 1px solid var(--line);
  }
  .help-platforms button {
    padding: 9px 14px;
    border: 1px solid #a9bcc8;
  }
  h1 {
    font-size: 27px;
  }
  .help-lead {
    margin-bottom: 28px;
  }
  .guide-step {
    padding: 24px 0;
  }
}
</style>
