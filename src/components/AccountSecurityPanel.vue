<script setup lang="ts">
import { useAuth } from "../stores/auth";
import { DevelopmentAccess } from "../development";

const auth = useAuth();
</script>
<template>
  <section class="panel security-actions" aria-label="登录与安全">
    <h2>登录与安全</h2>
    <div class="security-action">
      <div><h3>账号权限</h3><p>{{ auth.user?.role === "admin" ? "管理员" : "普通成员" }}</p></div>
      <DevelopmentAccess compact />
    </div>
    <div class="security-action">
      <div><h3>当前会话</h3><p>身份保留在当前浏览器标签页。</p></div>
    </div>
  </section>
</template>
<style scoped>
.security-action {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 22px 0;
  border-top: 1px solid var(--line);
}
.security-action h3 {
  margin: 0 0 5px;
}
.security-action p {
  margin: 0;
  color: var(--muted);
  overflow-wrap: anywhere;
}
</style>
