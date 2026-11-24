<script setup lang="ts">
import { useRouter } from "vue-router";
import OceanHero from "../components/OceanHero.vue";
import FormBack from "../components/FormBack.vue";
import { DevelopmentAccess } from "../development";

const router = useRouter();
</script>

<template>
  <OceanHero account-page>
    <div class="login-panel">
      <div class="account-heading">
        <FormBack @back="router.push('/')" />
        <h1 id="account-title">登录训练空间</h1>
      </div>
      <p>选择成员或管理员体验身份。所有内容均为示例，刷新页面会重置本次修改。</p>
      <div class="development-login-entry">
        <DevelopmentAccess :inline="true" />
      </div>
    </div>
  </OceanHero>
</template>
<style scoped>
.login-panel {
  width: min(100%, 440px);
  padding: 24px;
  border-radius: 20px;
  border: 1px solid #fff1d580;
  background: #153341e8;
  color: #fff7e5;
  box-shadow: 0 20px 72px #102b3c45;
}
.account-heading { display: flex; align-items: center; gap: 12px; }
.account-heading h1 { margin: 0; font-size: clamp(24px, 5vw, 36px); }
.login-panel p { margin: 12px 0 20px; }
</style>
