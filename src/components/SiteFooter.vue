<script setup lang="ts">
const year = new Intl.DateTimeFormat("en", {
  year: "numeric",
  timeZone: "Asia/Shanghai",
}).format(new Date());
</script>
<template>
  <footer class="site-footer">
    <p class="footer-brand">
      <span>© {{ year }} DLU ACM Studio 版权所有</span>
      <span>静态演示 · 示例数据</span>
    </p>
  </footer>
</template>
<style scoped>
.site-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 20px 16px;
  border-top: 1px solid var(--line);
  background: var(--surface-muted);
  color: var(--muted);
  text-align: center;
  font:
    12px/1.6 "Segoe UI",
    "Microsoft YaHei",
    sans-serif;
  letter-spacing: normal;
}
.footer-brand {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 4px 16px;
  margin: 0;
  font-size: 12px;
}
.footer-brand > span {
  display: inline;
}
</style>
