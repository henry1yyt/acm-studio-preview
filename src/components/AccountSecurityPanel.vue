<script setup lang="ts">
import { useAuth } from "../stores/auth";
import { DevelopmentAccess } from "../development";

const auth = useAuth();
</script>
<template>
  <section class="panel security-actions" aria-label="登录与安全">
    <h2>登录与安全</h2>
    <div class="security-action">
      <div><h3>登录邮箱</h3><p>{{ auth.user?.username }}</p></div>
      <button class="secondary" disabled>更换邮箱</button>
    </div>
    <div class="security-action">
      <div><h3>密码</h3><p>演示身份无需密码或验证码。</p></div>
      <button class="secondary" disabled>修改密码</button>
    </div>
    <div class="security-action">
      <div><h3>账号权限</h3><p>{{ auth.user?.role === "admin" ? "管理员" : "普通成员" }}</p></div>
      <DevelopmentAccess compact />
    </div>
    <div class="security-action">
      <div><h3>登录设备</h3><p>当前标签页内的体验身份。</p></div>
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
.security-action button {
  flex-shrink: 0;
}
</style>
