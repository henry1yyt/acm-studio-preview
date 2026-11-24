<script setup lang="ts">
import { useWorkspaceTheme } from "../workspace-theme";
const { theme, toggleTheme } = useWorkspaceTheme();
</script>
<template>
  <button
    type="button"
    class="workspace-theme-toggle secondary"
    :aria-pressed="theme === 'dark'"
    :aria-label="theme === 'dark' ? '切换为日间模式' : '切换为夜间模式'"
    :title="theme === 'dark' ? '切换为日间模式' : '切换为夜间模式'"
    @click="toggleTheme"
  >
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <template v-if="theme === 'dark'">
        <circle cx="12" cy="12" r="4" />
        <path
          d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"
        />
      </template>
      <path v-else d="M20.5 14A8.5 8.5 0 0 1 10 3.5 8.5 8.5 0 1 0 20.5 14Z" />
    </svg>
    <span>{{ theme === "dark" ? "日间模式" : "夜间模式" }}</span>
  </button>
</template>
<style scoped>
.workspace-theme-toggle {
  min-height: 44px;
  gap: 7px;
  padding-inline: 13px;
  font-size: 12px;
  flex-shrink: 0;
}
.workspace-theme-toggle svg {
  flex: none;
}
</style>
