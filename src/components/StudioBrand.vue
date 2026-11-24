<script setup lang="ts">
import { studioLogoUrl } from "../brand";
withDefaults(defineProps<{ to?: string; label?: string }>(), {
  to: "/",
  label: "DLU ACM Studio 首页",
});
</script>
<template>
  <RouterLink class="studio-brand" :to="to" :aria-label="label">
    <img
      :src="studioLogoUrl"
      width="52"
      height="52"
      alt="大连大学 ACM 工作室标识"
    />
    <span>DLU ACM<small>大连大学程序设计工作室</small></span>
  </RouterLink>
</template>
<style scoped>
.studio-brand {
  display: inline-flex;
  align-items: center;
  gap: 14px;
  color: inherit;
  text-decoration: none;
  flex-shrink: 0;
}
.studio-brand img {
  flex-shrink: 0;
  display: block;
  width: 52px;
  height: 52px;
  object-fit: contain;
  border-radius: 50%;
  background: white;
}
.studio-brand span {
  font: 400 22px/1.2 var(--font-display);
  letter-spacing: 0.15em;
}
.studio-brand small {
  display: block;
  font: 400 10px/1.6 var(--font-ui);
  letter-spacing: 0.08em;
  margin-top: 7px;
  color: inherit;
}
@media (max-width: 900px) {
  .studio-brand span {
    font-size: 19px;
    letter-spacing: 0.1em;
  }
  .studio-brand {
    gap: 10px;
  }
}
@media (max-width: 600px) {
  .studio-brand span {
    font-size: 17px;
    letter-spacing: 0.08em;
  }
  .studio-brand img {
    width: 44px;
    height: 44px;
  }
  .studio-brand small {
    font-size: 9px;
  }
}
</style>
