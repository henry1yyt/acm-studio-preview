<script setup lang="ts">
import { recruitmentPage } from "../homeContent";

defineProps<{ inWorkspace?: boolean }>();
const recruitmentUrl = import.meta.env.BASE_URL + recruitmentPage;
</script>

<template>
  <a
    :class="inWorkspace ? 'studio-introduction-nav' : 'studio-introduction'"
    :href="recruitmentUrl"
  >
    <svg
      v-if="inWorkspace"
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linejoin="round"
    ><path d="M3 16h14M10 3v11H4l6-11zM12 7l4 7h-4" /></svg>
    <span :data-voyage-label="inWorkspace || undefined">
      工作室介绍
    </span>
  </a>
</template>
<style scoped>
.studio-introduction {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 10px 20px;
  box-sizing: border-box;
  border: 1px solid currentColor;
  border-radius: 99px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-decoration: none;
  white-space: nowrap;
}
.studio-introduction:hover {
  text-decoration: underline;
  text-underline-offset: 4px;
}
.studio-introduction:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 4px;
}
</style>
