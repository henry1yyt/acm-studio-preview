<script setup lang="ts">
import StudioBrand from "../components/StudioBrand.vue";
import StudioIntroduction from "../components/StudioIntroduction.vue";
import SiteFooter from "../components/SiteFooter.vue";
import SeaReturn from "../components/SeaReturn.vue";
import WorkspaceThemeToggle from "../components/WorkspaceThemeToggle.vue";
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAuth } from "../stores/auth";
import { useNotices } from "../stores/notices";
import { workspaceGroups, workspaceSections } from "../navigation";
import { DevelopmentAccess } from "../development";
const notices = useNotices();
defineProps<{ embedded?: boolean }>();
const emit = defineEmits<{ returnHome: [] }>();

const auth = useAuth(),
  router = useRouter(),
  route = useRoute();
const error = ref(""),
  menuOpen = ref(false);
const current = computed(
  () =>
    workspaceSections.find((item) => item.id === route.params.section) ||
    workspaceSections[0]!,
);
const groups = computed(() =>
  workspaceGroups.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) => !("admin" in item) || auth.user?.role === "admin",
    ),
  })),
);
const currentGroup = computed(
  () =>
    workspaceGroups.find((group) =>
      group.items.some((item) => item.id === current.value.id),
    )?.label,
);
function focusWorkspace() {
  document.getElementById("main")?.focus();
}
watch(
  () => route.fullPath,
  () => {
    menuOpen.value = false;
  },
);
async function logout() {
  try {
    await auth.logout();
    router.push("/workspace/overview");
  } catch (e) {
    error.value = (e as Error).message;
  }
}
</script>
<template>
  <div class="app-shell" :class="{ 'embedded-shell': embedded }">
    <SeaReturn v-if="!embedded" @return="router.push('/')" />
    <a class="skip-link" href="#main" @click.prevent="focusWorkspace">跳转到主要内容</a>
    <aside class="sidebar">
      <div class="sidebar-header">
        <StudioBrand
          class="brand"
          to="/workspace/overview"
          label="DLU ACM Studio 训练概览"
        />
        <button
          class="mobile-menu-button"
          data-voyage-label
          :aria-expanded="menuOpen"
          aria-controls="workspace-navigation"
          @click="menuOpen = !menuOpen"
        >
          {{ menuOpen ? "收起导航" : "切换栏目" }}
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
          >
            <path
              :d="menuOpen ? 'M5 5l10 10M15 5L5 15' : 'M3 5h14M3 10h14M3 15h14'"
            />
          </svg>
        </button>
      </div>
      <nav
        id="workspace-navigation"
        aria-label="工作台导航"
        :class="{ 'menu-open': menuOpen }"
      >
        <section
          v-for="group in groups"
          :key="group.label"
          class="nav-group"
          :aria-label="group.label"
        >
          <h2 class="nav-group-label" data-voyage-label>{{ group.label }}</h2>
          <RouterLink
            v-for="item in group.items"
            :key="item.id"
            :to="'/workspace/' + item.id"
            :class="{ 'is-current': current.id === item.id }"
            :aria-current="current.id === item.id ? 'page' : undefined"
          >
            <svg
              aria-hidden="true"
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path :d="item.icon" />
            </svg>
            <span class="nav-item-label" data-voyage-label>{{
              item.label
            }}</span>
          </RouterLink>
          <StudioIntroduction v-if="group.label === '工作室'" in-workspace />
        </section>
      </nav>
      <div class="sidebar-bottom">
        <button
          v-if="embedded"
          class="sidebar-home"
          data-voyage-label
          type="button"
          @click="emit('returnHome')"
        >
          返回工作室首页
        </button>
        <RouterLink v-else to="/" data-voyage-label>返回工作室首页</RouterLink>
        <small data-voyage-label>DLU ACM Studio</small>
      </div>
    </aside>
    <div class="workspace">
      <header class="topbar">
        <span class="workspace-breadcrumb"
          >{{ currentGroup }} <span aria-hidden="true">/</span>
          <strong>{{ current.label }}</strong></span
        >
        <div>
          <WorkspaceThemeToggle />
          <button
            type="button"
            class="text-button"
            @click="notices.show('training')"
          >
            公告
          </button>
          <span v-if="auth.user" class="account-role"
            >{{ auth.user.role === "admin" ? "管理员" : "普通成员"
            }}{{ auth.user.is_development_account ? " · 测试" : "" }}</span
          >
          <DevelopmentAccess
            v-if="auth.user?.is_development_account"
            compact
            @return-home="emit('returnHome')"
          />
          <span class="workspace-user">{{
            auth.user?.display_name || "加载中"
          }}</span
          ><button class="text-button" @click="logout">退出登录</button>
        </div>
      </header>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <main id="main" tabindex="-1"><slot /></main>
      <SiteFooter v-if="!embedded" />
    </div>
  </div>
</template>
<style scoped>
.nav-item-label {
  display: inline-block;
}
.sidebar-home {
  border: 0;
  padding: 0;
  background: none;
  color: var(--cream);
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}
.sidebar-home:hover {
  text-decoration: underline;
  text-underline-offset: 4px;
}
.embedded-shell {
  background: var(--paper);
}
.embedded-shell .sidebar {
  position: sticky;
  inset: 0 auto auto 0;
  height: 100svh;
  align-self: flex-start;
}
.embedded-shell .workspace {
  margin-left: 0;
}
@media (max-width: 900px) {
  .embedded-shell .sidebar {
    position: relative;
    height: auto;
    align-self: auto;
  }
}
</style>
