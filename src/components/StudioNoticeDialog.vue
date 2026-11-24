<script setup lang="ts">
import { nextTick, onUnmounted, ref, watch } from "vue";
import { useNotices } from "../stores/notices";
import { useAuth } from "../stores/auth";
import seaPlate from "../assets/notices/sea/notice_blank.png";
import seaConfirm from "../assets/notices/sea/button_confirm.png";
import seaLater from "../assets/notices/sea/button_later.png";
import seaClose from "../assets/notices/sea/button_close.png";
import trainingPlate from "../assets/notices/training/notice_blank.png";
import trainingConfirm from "../assets/notices/training/button_confirm.png";
import trainingLater from "../assets/notices/training/button_later.png";
import trainingClose from "../assets/notices/training/button_close.png";

const notices = useNotices(),
  auth = useAuth();
const dialog = ref<HTMLDialogElement | null>(null),
  body = ref<HTMLElement | null>(null);
const assets = {
  sea: {
    plate: seaPlate,
    confirm: seaConfirm,
    later: seaLater,
    close: seaClose,
  },
  training: {
    plate: trainingPlate,
    confirm: trainingConfirm,
    later: trainingLater,
    close: trainingClose,
  },
};
let opener: HTMLElement | null = null,
  previousOverflow = "",
  locked = false,
  alive = true;
function restore() {
  if (locked) {
    document.documentElement.style.overflow = previousOverflow;
    locked = false;
  }
}
watch(
  () => notices.visible,
  async (visible) => {
    if (visible) {
      opener =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      if (!locked) {
        previousOverflow = document.documentElement.style.overflow;
        locked = true;
        document.documentElement.style.overflow = "hidden";
      }
      await nextTick();
      if (!alive || !notices.visible) return;
      if (!dialog.value?.open) dialog.value?.showModal();
      body.value?.focus({ preventScroll: true });
    } else {
      dialog.value?.close();
      restore();
      if (opener?.isConnected && !opener.closest("[inert]"))
        opener.focus({ preventScroll: true });
      opener = null;
    }
  },
);
watch(
  () => notices.current?.id,
  () => {
    if (body.value) body.value.scrollTop = 0;
  },
);
onUnmounted(() => {
  alive = false;
  dialog.value?.close();
  restore();
});
function date(value: number | null) {
  return value
    ? new Intl.DateTimeFormat("zh-CN", {
        timeZone: "Asia/Shanghai",
        dateStyle: "long",
      }).format(value * 1000)
    : "";
}
</script>
<template>
  <dialog
    ref="dialog"
    class="studio-notice"
    :class="'notice-' + notices.theme"
    aria-labelledby="studio-notice-title"
    @cancel.prevent="notices.hide()"
    @close="notices.hide()"
  >
    <div v-if="notices.visible" class="notice-frame">
      <img
        class="notice-art"
        :src="assets[notices.theme].plate"
        alt=""
        aria-hidden="true"
      />
      <button
        class="notice-close"
        type="button"
        aria-label="关闭公告"
        @click="notices.hide()"
      >
        <img :src="assets[notices.theme].close" alt="" />
      </button>
      <section
        ref="body"
        class="notice-copy"
        tabindex="-1"
        :aria-busy="notices.busy"
      >
        <template v-if="!auth.user">
          <h2 id="studio-notice-title">工作室成员公告</h2>
          <p>请登录后查看工作室已发布的公告。</p>
          <RouterLink to="/login" @click="notices.hide()"
            >前往成员登录</RouterLink
          >
        </template>
        <template v-else>
          <h2 id="studio-notice-title">
            {{ notices.current?.title || "工作室公告" }}
          </h2>
          <p v-if="notices.busy" role="status">正在读取已发布公告…</p>
          <div v-else-if="notices.error" role="alert">
            <p>{{ notices.error }}</p>
            <button class="secondary" type="button" @click="notices.load()">
              重试读取
            </button>
          </div>
          <p v-else-if="!notices.current">
            暂无已发布公告。管理员可在“公告与活动”中维护。
          </p>
          <template v-else>
            <p class="notice-date">
              {{ date(notices.current.published_at) }} · 工作室发布
            </p>
            <div class="notice-body">{{ notices.current.body }}</div>
          </template>
        </template>
      </section>
      <nav
        v-if="auth.user && notices.current"
        class="notice-pagination"
        aria-label="切换公告"
      >
        <button
          type="button"
          :disabled="notices.busy || notices.position <= 1"
          @click="notices.move(-1)"
        >
          上一页
        </button>
        <span aria-live="polite">第 {{ notices.position }} / {{ notices.total }} 页</span>
        <button
          type="button"
          :disabled="notices.busy || notices.position >= notices.total"
          @click="notices.move(1)"
        >
          下一页
        </button>
      </nav>
      <div class="notice-actions">
        <button
          type="button"
          :aria-label="notices.theme === 'sea' ? '确认公告' : '我知道了'"
          @click="notices.hide()"
        >
          <img :src="assets[notices.theme].confirm" alt="" />
        </button>
        <button type="button" aria-label="稍后查看公告" @click="notices.hide()">
          <img :src="assets[notices.theme].later" alt="" />
        </button>
      </div>
    </div>
  </dialog>
</template>
<style scoped>
.studio-notice {
  padding: 0;
  border: 0;
  background: transparent;
  overflow: visible;
  max-width: none;
  max-height: none;
  color: #193d4b;
}
.studio-notice::backdrop {
  background: #081d2cc2;
}
.notice-frame {
  --ratio: 1.3333;
  position: relative;
  width: min(1100px, 96vw, calc(90svh * var(--ratio)));
  aspect-ratio: var(--ratio);
}
.notice-training .notice-frame {
  --ratio: 1.47826;
}
.notice-art {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.notice-copy {
  position: absolute;
  left: 24%;
  top: 30%;
  width: 65%;
  height: 40%;
  overflow: auto;
  overscroll-behavior: contain;
  padding: 4px 14px 16px 0;
  scrollbar-color: #9b8870 transparent;
  outline: none;
}
.notice-training .notice-copy {
  left: 26%;
  top: 32%;
  width: 62%;
  height: 38%;
}
.notice-copy h2 {
  margin: 0 0 12px;
  font: 400 clamp(22px, 2.3vw, 30px)/1.4 var(--font-display);
  overflow-wrap: anywhere;
  color: inherit;
}
.notice-copy p {
  line-height: 1.8;
}
.notice-date {
  font: 12px/1.6 var(--font-ui);
  color: #546b70;
  margin: 0 0 18px;
}
.notice-body {
  font: 16px/1.9 var(--font-ui);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.notice-close {
  position: absolute;
  right: 6.5%;
  top: 12%;
  width: 44px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}
.notice-training .notice-close {
  right: 7%;
  top: 11%;
}
.notice-close img {
  width: 100%;
  display: block;
}
.notice-pagination {
  position: absolute;
  left: 24%;
  width: 65%;
  top: 71%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font: 12px var(--font-ui);
}
.notice-training .notice-pagination {
  left: 26%;
  width: 62%;
}
.notice-pagination button {
  border: 0;
  background: none;
  color: inherit;
  padding: 8px 2px;
  cursor: pointer;
  font: inherit;
}
.notice-pagination button:disabled {
  opacity: 0.45;
  cursor: default;
}
.notice-actions {
  position: absolute;
  left: 24%;
  width: 65%;
  top: 78%;
  display: flex;
  justify-content: center;
  gap: 24px;
}
.notice-training .notice-actions {
  left: 26%;
  width: 62%;
  top: 78%;
}
.notice-actions button {
  width: clamp(140px, 18vw, 220px);
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}
.notice-actions img {
  width: 100%;
  display: block;
}
.studio-notice button:focus-visible,
.notice-copy:focus-visible,
.notice-copy a:focus-visible {
  outline: 2px solid #234f63;
  outline-offset: 3px;
}
@media (max-width: 700px) {
  .studio-notice {
    max-height: 94svh;
    overflow: auto;
    overscroll-behavior: contain;
  }
  .notice-frame,
  .notice-training .notice-frame {
    width: min(94vw, 520px);
    height: min(86svh, 760px);
    min-height: 480px;
    aspect-ratio: auto;
    background: #f4e6c9;
    border: 1px solid #b19c77;
    border-radius: 16px;
    overflow: hidden;
  }
  .notice-training .notice-frame {
    background: #f5f4ee;
    border-color: #254650;
  }
  .notice-art {
    height: auto;
    clip-path: inset(0 0 calc(100% - 100px) 0);
  }
  .notice-copy,
  .notice-training .notice-copy {
    left: 22px;
    right: 22px;
    width: auto;
    top: 110px;
    bottom: 172px;
    height: auto;
    padding-right: 8px;
  }
  .notice-copy h2 {
    font-size: 24px;
  }
  .notice-close,
  .notice-training .notice-close {
    right: 10px;
    top: 12px;
    width: 40px;
  }
  .notice-pagination,
  .notice-training .notice-pagination {
    left: 22px;
    right: 22px;
    width: auto;
    top: auto;
    bottom: 138px;
  }
  .notice-actions,
  .notice-training .notice-actions {
    left: 20px;
    right: 20px;
    width: auto;
    top: auto;
    bottom: 14px;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }
  .notice-actions button {
    width: 220px;
    max-width: 100%;
  }
}
</style>
