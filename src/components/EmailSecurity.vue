<script setup lang="ts">
import { onUnmounted, ref, watch } from "vue";
import EmailCode, { type MailProof } from "./EmailCode.vue";
import { request } from "../api/client";
import { useAuth } from "../stores/auth";
const auth = useAuth(),
  email = ref(""),
  current = ref(""),
  busy = ref(false),
  error = ref("");
const proof = ref<MailProof>({ request_id: "", verification_code: "" });
const emit = defineEmits<{ busy: [value: boolean] }>();
watch(busy, (value) => emit("busy", value), { flush: "sync" });
let alive = true;
onUnmounted(() => {
  alive = false;
  current.value = "";
});
async function bind() {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    await request("/auth/email/bind", "POST", {
      ...proof.value,
      email: email.value,
      current_password: current.value,
    });
    if (alive) await auth.restore();
  } catch (e) {
    if (alive) error.value = (e as Error).message;
  } finally {
    current.value = "";
    if (alive) busy.value = false;
  }
}
</script>
<template>
  <section class="panel" aria-label="绑定邮箱">
    <h2>绑定邮箱</h2>
    <p v-if="auth.user?.email_verified">
      已验证：{{ auth.user.email }}。找回账号及邮箱改密验证码将发送至此邮箱。
    </p>
    <form v-else @submit.prevent="bind">
      <p>
        首次绑定邮箱后，可通过验证码找回账号。绑定需同时验证邮箱和当前密码。
      </p>
      <label
        >绑定邮箱<input
          v-model="email"
          type="email"
          maxlength="254"
          autocomplete="email"
          required
          :disabled="busy"
      /></label>
      <EmailCode
        v-model="proof"
        purpose="bind"
        :email="email"
        :disabled="busy"
      />
      <label
        >当前密码<input
          v-model="current"
          type="password"
          autocomplete="current-password"
          maxlength="128"
          required
          :disabled="busy"
      /></label>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button :disabled="busy || !proof.request_id">
        {{ busy ? "正在绑定…" : "验证并绑定邮箱" }}
      </button>
    </form>
  </section>
</template>
<style scoped>
label {
  display: block;
  margin: 14px 0;
}
input {
  display: block;
  width: 100%;
  margin-top: 6px;
}
</style>
