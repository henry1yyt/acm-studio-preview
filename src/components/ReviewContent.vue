<script setup lang="ts">
import type { ContestReview, SharedReviewDetail } from "../api/client";
defineProps<{ row: ContestReview | SharedReviewDetail }>();
</script>
<template>
  <div class="review-content">
    <h4>{{ row.title }}</h4>
    <p>
      {{ row.platform }} · {{ row.held_on }} ·
      {{ row.contest_ref || "未填写赛事标识" }}
    </p>
    <h5>比赛总结</h5>
    <p>{{ row.summary || "尚未填写总结" }}</p>
    <h5>经验与不足</h5>
    <p>{{ row.lessons || "尚未填写经验与不足" }}</p>
    <h5>后续行动</h5>
    <p>{{ row.next_steps || "尚未填写行动" }}</p>
    <h5>关联题目与逐题反思</h5>
    <p v-if="!row.problems.length">未关联题目。</p>
    <ol v-else>
      <li v-for="(p, i) in row.problems" :key="i">
        <strong
          >{{ p.platform }} · {{ "key" in p ? p.key : p.original_id }} ·
          {{ p.title }}</strong
        >
        <p>{{ p.notes || "尚未填写逐题反思" }}</p>
      </li>
    </ol>
  </div>
</template>
<style scoped>
.review-content {
  max-width: 72ch;
  overflow-wrap: anywhere;
}
p {
  white-space: pre-wrap;
}
h4 {
  margin: 0 0 0.5rem;
}
h5 {
  font-size: 1rem;
  margin: 1.25rem 0 0.4rem;
}
ol {
  padding-left: 1.5rem;
}
li {
  padding-block: 0.5rem;
}
</style>
