<script setup lang="ts">
import { computed, onMounted, watch } from "vue";
import { useRoute } from "vue-router";
import { useAuth } from "./stores/auth";
import { useNotices } from "./stores/notices";
import StudioNoticeDialog from "./components/StudioNoticeDialog.vue";
import SyncToast from "./components/SyncToast.vue";
import {
  useWorkspaceThemeScope,
  useWorkspaceThemeStorage,
} from "./workspace-theme";
const auth = useAuth();
const route = useRoute();
useWorkspaceThemeStorage();
useWorkspaceThemeScope(
  computed(
    () =>
      route.path.startsWith("/workspace/") &&
      route.path !== "/workspace/overview",
  ),
);
const notices = useNotices();
watch(
  () => route.fullPath,
  () => notices.hide(),
);
onMounted(() => auth.restore());
</script>
<template>
  <RouterView
    :key="
      route.path.startsWith('/workspace')
        ? (auth.user?.id ?? 'anonymous')
        : route.path
    "
  />
  <StudioNoticeDialog />
  <SyncToast />
</template>
