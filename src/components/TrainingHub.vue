<script setup lang="ts">
import { computed, provide, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import TrainingTasks from "./TrainingTasks.vue";
import TrainingTopics from "./TrainingTopics.vue";
import TrainingPresets from "./TrainingPresets.vue";
import RecoveryList from "./RecoveryList.vue";
import ContestReviews from "./ContestReviews.vue";
import TrainingCenterActions from "./TrainingCenterActions.vue";
const refreshRevision = ref(0),
  cacheEpoch = ref(0);
provide("training-refresh", refreshRevision);
function cleared() {
  cacheEpoch.value++;
  router.replace({ path: "/workspace/training", query: { panel: "plans" } });
}
const route = useRoute();
const router = useRouter();
const panels = [
  { id: "plans", label: "训练计划", component: TrainingTasks },
  { id: "topics", label: "专题训练", component: TrainingTopics },
  { id: "presets", label: "预设题单", component: TrainingPresets },
  { id: "recovery", label: "待补题", component: RecoveryList },
  { id: "reviews", label: "比赛复盘", component: ContestReviews },
];
const groups = [
  {
    id: "plans",
    label: "训练安排",
    panels: ["plans", "recovery"],
    hint: "从示例题库选一道题，安排目标日期并查看练习状态。",
  },
  {
    id: "presets",
    label: "预设题单",
    panels: ["presets"],
    hint: "选择一份经典题单，一键导入为自己的专题。",
  },
  {
    id: "topics",
    label: "专题题单",
    panels: ["topics"],
    hint: "查看已导入的题单，或整理自己的算法专题。",
  },
  {
    id: "reviews",
    label: "比赛复盘",
    panels: ["reviews"],
    hint: "记录比赛反思，按需展开赛事关联和分析。",
  },
];
const current = computed(
  () => panels.find((p) => p.id === route.query.panel) || panels[0]!,
);
const group = computed(() =>
  groups.find((g) => g.panels.includes(current.value.id))!,
);
function switchPanel(event: Event) {
  router.push({
    path: "/workspace/training",
    query: { panel: (event.target as HTMLSelectElement).value },
  });
}
</script>

<template>
  <nav class="training-panels" aria-label="训练分类">
    <RouterLink
      v-for="panel in groups"
      :key="panel.id"
      :to="{ path: '/workspace/training', query: { panel: panel.id } }"
      :aria-current="group.id === panel.id ? 'page' : undefined"
      :class="{ selected: group.id === panel.id }"
      :title="panel.hint"
      >{{ panel.label }}</RouterLink
    >
  </nav>
  <div class="training-toolbar">
    <label v-if="group.panels.length > 1"
      >查看内容<select
        :value="current.id"
        aria-label="训练中心内容"
        @change="switchPanel"
      >
        <option
          v-for="p in panels.filter((p) => group.panels.includes(p.id))"
          :key="p.id"
          :value="p.id"
        >
          {{ p.label }}
        </option>
      </select></label
    >
    <p>{{ group.hint }}</p>
  </div>
  <TrainingCenterActions @refresh="refreshRevision++" @cleared="cleared" />
  <KeepAlive :key="cacheEpoch">
    <component :is="current.component" :key="current.id" />
  </KeepAlive>
</template>

<style scoped>
.training-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px 28px;
  margin: 0 0 20px;
}
.training-toolbar label {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
  margin: 0;
  font-size: 13px;
}
.training-toolbar select {
  width: auto;
  min-width: 160px;
  margin: 0;
}
.training-toolbar p {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.7;
}
.training-panels {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 24px;
  padding: 6px;
  border-radius: 16px;
  background: var(--surface-muted);
  width: fit-content;
  max-width: 100%;
}
.training-panels a {
  padding: 10px 20px;
  border-radius: 99px;
  font-size: 13px;
  font-weight: 500;
  color: var(--muted);
}
.training-panels a:hover {
  background: var(--surface);
  color: var(--navy);
}
.training-panels a.selected {
  background: var(--navy);
  color: var(--cream);
}
@media (max-width: 600px) {
  .training-panels {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    width: 100%;
  }
  .training-panels a {
    text-align: center;
    min-height: 44px;
  }
}
</style>
