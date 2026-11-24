<!--
Adapted from WUSTACM/WUST-Algo-Frontend, src/components/Rank.vue
Commit d7cdc0767bf6ff1a2f4cda9dc165b5aab43e1a7b. MIT.
Original notice: Copyright (c) 2020 go-kratos.
Full license: public/third-party/WUST-Algo-Frontend-LICENSE.txt.
DLU changes (2026-10-25): privacy-safe API fields, semantic list, supplied ranks,
period/total scores, empty state; removed avatars, profile routing and change arrows.
-->
<template>
  <div class="rankContainer">
    <ol class="rankList" aria-label="成员排名">
      <li v-for="(item, index) in props.data" :key="index" class="rankItem">
        <span class="rank" :aria-label="`第${item.rank}名`">{{
          formatRank(item.rank)
        }}</span>
        <span class="name">{{ item.display_name }}</span>
        <span class="score"
          ><strong>{{ item.period_ac }}</strong>
          {{ period === "all" ? "累计 AC" : "本期 AC"
          }}<small v-if="period !== 'all'"
            >累计 {{ item.total_ac }} 题</small
          ></span
        >
      </li>
    </ol>
    <p v-if="!props.data.length" class="empty">
      暂无公开成员。可在账号设置中选择参与累计榜或阶段榜。
    </p>
  </div>
</template>

<script setup lang="ts">
import type { RankEntry } from "../api/client";
const props = defineProps<{ data: RankEntry[]; period: string }>();
const formatRank = (rank: number) => {
  const value = Number(rank || 0);
  return value > 0 ? `#${value}` : "-";
};
</script>

<style scoped>
.rankContainer,
.rankList {
  width: 100%;
  min-width: 0;
}
.rankList {
  list-style: none;
  padding: 0;
  margin: 16px 0;
}
.rankItem {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 18px 4px;
  border-bottom: 1px solid var(--line);
}
.rank {
  width: 64px;
  flex-shrink: 0;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.name {
  flex-grow: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.score {
  text-align: right;
  flex-shrink: 0;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}
.score small {
  display: block;
  color: var(--muted);
  margin-top: 4px;
}
@media (max-width: 480px) {
  .rank {
    width: 36px;
  }
  .rankItem {
    gap: 10px;
  }
}
</style>
