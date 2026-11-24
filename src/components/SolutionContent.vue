<script setup lang="ts">
import { computed, defineAsyncComponent } from "vue";
import { splitSolution } from "../utils/solutionContent";
import SolutionCode from "./SolutionCode.vue";
const ProblemProse = defineAsyncComponent(() => import("./ProblemProse.vue"));
const props = defineProps<{ text: string; rich?: boolean }>();
const parts = computed(() => splitSolution(props.text));
</script>
<template>
  <div class="solution-content">
    <template v-for="(part, index) in parts" :key="index">
      <SolutionCode
        v-if="part.kind === 'code'"
        :code="part.text"
        :language="part.language"
      />
      <ProblemProse v-else-if="rich" :text="part.text" />
      <div v-else class="solution-prose">{{ part.text }}</div>
    </template>
  </div>
</template>
<style scoped>
.solution-content {
  min-width: 0;
}
.solution-prose {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 1.9;
  max-width: 74ch;
}
</style>
