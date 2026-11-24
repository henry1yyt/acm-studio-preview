<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from "vue";
import { useRoute } from "vue-router";

const emit = defineEmits<{ return: [] }>();
const route = useRoute();
const visible = ref(false);
const keyboardAction = ref(false);
const listeners = new AbortController();
let distance = 0;
let lastWheel = 0;
let touchY = 0;
let touchEligible = false;

function hide() {
  visible.value = false;
  distance = 0;
}
function blocked(target: EventTarget | null) {
  return (
    !!document.querySelector('dialog[open], [role="dialog"]') ||
    (target instanceof Element &&
      !!target.closest(
        'aside, input, textarea, select, [contenteditable]:not([contenteditable="false"])',
      ))
  );
}
function atTop(target: EventTarget | null) {
  if (window.scrollY > 1) return false;
  // A list, code sample or other inner scroller must consume its own gesture.
  for (
    let node = target instanceof Element ? target : null;
    node && node !== document.body && node !== document.documentElement;
    node = node.parentElement
  ) {
    if (
      node.scrollTop > 1 &&
      /auto|scroll/.test(getComputedStyle(node).overflowY)
    )
      return false;
  }
  return true;
}
watch(() => route.fullPath, hide);
onMounted(() => {
  const options = { signal: listeners.signal, passive: true };
  window.addEventListener(
    "wheel",
    (event) => {
      if (
        event.ctrlKey ||
        event.metaKey ||
        blocked(event.target) ||
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
      )
        return;
      keyboardAction.value = false;
      if (event.deltaY >= 0 || !atTop(event.target)) {
        hide();
        return;
      }
      const now = performance.now();
      if (now - lastWheel > 220) distance = 0;
      lastWheel = now;
      distance +=
        -event.deltaY *
        (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
      if (distance >= 45) visible.value = true;
    },
    options,
  );
  window.addEventListener(
    "scroll",
    () => {
      if (window.scrollY > 1) hide();
    },
    options,
  );
  window.addEventListener(
    "keydown",
    (event) => {
      if (
        blocked(event.target) ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      )
        return;
      keyboardAction.value = true;
      if (
        event.key === "Escape" ||
        ["ArrowDown", "PageDown", "End", " "].includes(event.key)
      )
        hide();
      else if (
        ["ArrowUp", "PageUp", "Home"].includes(event.key) &&
        atTop(event.target)
      )
        visible.value = true;
    },
    { signal: listeners.signal },
  );
  window.addEventListener(
    "touchstart",
    (event) => {
      keyboardAction.value = false;
      touchEligible =
        event.touches.length === 1 &&
        !blocked(event.target) &&
        atTop(event.target);
      touchY = event.touches[0]?.clientY ?? 0;
    },
    options,
  );
  window.addEventListener(
    "touchmove",
    (event) => {
      if (event.touches.length !== 1 || blocked(event.target)) return;
      const delta = event.touches[0]!.clientY - touchY;
      if (delta < -8 || !atTop(event.target)) hide();
      else if (touchEligible && delta > 55) visible.value = true;
    },
    options,
  );
});
onUnmounted(() => listeners.abort());
function returnToSea() {
  hide();
  emit("return");
}
</script>

<template>
  <Transition name="sea-return" :css="!keyboardAction">
    <div v-if="visible" class="sea-return-prompt">
      <button
        type="button"
        class="secondary sea-return-button"
        aria-label="返回海景主页"
        @click="returnToSea"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          aria-hidden="true"
        >
          <path d="M12 20V5m-6 6 6-6 6 6" />
        </svg>
        <span>海景主页</span>
      </button>
    </div>
  </Transition>
</template>

<style scoped>
.sea-return-prompt {
  position: fixed;
  top: max(10px, env(safe-area-inset-top));
  left: 50%;
  transform: translateX(-50%);
  z-index: 80;
}
.sea-return-button {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  white-space: nowrap;
  background: var(--paper);
  box-shadow: 0 4px 18px #183a4514;
}
.sea-return-enter-active,
.sea-return-leave-active {
  transition:
    opacity 180ms cubic-bezier(0.23, 1, 0.32, 1),
    transform 180ms cubic-bezier(0.23, 1, 0.32, 1);
}
.sea-return-enter-from,
.sea-return-leave-to {
  opacity: 0;
  transform: translate(-50%, -12px);
}
@media (prefers-reduced-motion: reduce) {
  .sea-return-enter-active,
  .sea-return-leave-active {
    transition: none;
  }
}
</style>
