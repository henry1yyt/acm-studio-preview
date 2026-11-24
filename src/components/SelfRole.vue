<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from "vue";
import { request, type User } from "../api/client";
import { useAuth } from "../stores/auth";
const auth = useAuth(),
  enabled = ref(false),
  ready = ref(false),
  target = ref("admin"),
  password = ref(""),
  busy = ref(false),
  error = ref(""),
  message = ref("");
let alive = true;
const emit = defineEmits<{ busy: [value: boolean] }>();
watch(busy, (value) => emit("busy", value), { flush: "sync" });
onUnmounted(() => {
  alive = false;
  password.value = "";
});
async function load() {
  try {
    const out = await request<{ enabled: boolean; role: string }>("/auth/role");
    if (alive) {
      enabled.value = out.data.enabled;
      target.value = out.data.role === "admin" ? "member" : "admin";
      ready.value = true;
    }
  } catch (e) {
    if (alive) error.value = (e as Error).message;
  }
}
onMounted(load);
async function submit() {
  if (busy.value || !password.value) return;
  busy.value = true;
  error.value = "";
  message.value = "";
  const data = {
    role: target.value,
    expected_role: auth.user?.role,
    switch_password: password.value,
  };
  password.value = "";
  try {
    const out = await request<{ user: User }>("/auth/role", "POST", data);
    if (alive) {
      auth.acceptSession(out.data.user);
      message.value = "权限已更新，其他设备的旧登录已退出。";
      await load();
    }
  } catch (e) {
    if (alive) {
      error.value = (e as Error).message;
      await load();
    }
  } finally {
    data.switch_password = "";
    if (alive) busy.value = false;
  }
}
</script>
<template>
  <section class="panel" aria-label="权限切换">
    <h2>权限切换</h2>
    <p>
      当前身份：{{
        auth.user?.role === "admin" ? "管理员" : "普通成员"
      }}。使用独立权限切换口令变更自己的身份。
    </p>
    <form v-if="ready && enabled" @submit.prevent="submit">
      <label
        >切换为<select v-model="target" :disabled="busy">
          <option :value="auth.user?.role === 'admin' ? 'member' : 'admin'">
            {{ auth.user?.role === "admin" ? "普通成员" : "管理员" }}
          </option>
        </select></label
      >
      <label
        >独立权限切换口令<input
          v-model="password"
          type="password"
          autocomplete="off"
          maxlength="128"
          required
          :disabled="busy"
      /></label>
      <button :disabled="busy">
        {{ busy ? "正在切换…" : "确认切换身份" }}
      </button>
    </form>
    <p v-else-if="ready" class="muted">此环境或账号未开放个人权限切换。</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="message" role="status">{{ message }}</p>
  </section>
</template>
<style scoped>
label {
  display: block;
  margin: 14px 0;
}
input,
select {
  display: block;
  width: 100%;
  margin-top: 6px;
}
</style>
