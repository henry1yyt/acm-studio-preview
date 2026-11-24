<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { request } from "../api/client";
import EmailCode, { type MailProof } from "./EmailCode.vue";
const emit = defineEmits<{ done: [email: string]; cancel: [] }>();
const email = ref(""),
  password = ref(""),
  confirmation = ref(""),
  consent = ref(false),
  busy = ref(false),
  error = ref("");
const proof = ref<MailProof>({ request_id: "", verification_code: "" });
let alive = true;
onUnmounted(() => {
  alive = false;
  password.value = "";
  confirmation.value = "";
});
async function submit() {
  if (busy.value || !consent.value) return;
  if (
    password.value !== confirmation.value ||
    password.value !== password.value.trim()
  ) {
    error.value = "请核对新密码，两次填写须一致，首尾不含空白。";
    return;
  }
  busy.value = true;
  error.value = "";
  const data = {
    ...proof.value,
    email: email.value,
    new_password: password.value,
    confirmation: confirmation.value,
    consent: true,
  };
  password.value = "";
  confirmation.value = "";
  try {
    await request("/auth/password/recover", "POST", data);
    if (alive) emit("done", email.value);
  } catch (e) {
    if (alive)
      error.value =
        (e as Error).message +
        "；网络中断时请先用新密码尝试登录，不会自动重试。";
  } finally {
    data.new_password = "";
    data.confirmation = "";
    data.verification_code = "";
    if (alive) busy.value = false;
  }
}
</script>
<template>
  <section aria-label="通过邮箱找回账号">
    <p>
      验证码将发送到账号已验证的邮箱。重设密码后，旧登录会话全部退出，训练数据保留。
    </p>
    <form @submit.prevent="submit">
      <fieldset :disabled="busy">
        <label
          >账号绑定的邮箱<input
            v-model="email"
            type="email"
            autocomplete="email"
            maxlength="254"
            required
        /></label>
        <EmailCode
          v-model="proof"
          purpose="recover"
          :email="email"
          :disabled="busy"
        />
        <label
          >恢复后的新密码<input
            v-model="password"
            type="password"
            minlength="12"
            maxlength="128"
            autocomplete="new-password"
            required
        /></label>
        <label
          >再次确认恢复后的新密码<input
            v-model="confirmation"
            type="password"
            minlength="12"
            maxlength="128"
            autocomplete="new-password"
            required
        /></label>
        <label class="reset-consent"
          ><input
            v-model="consent"
            type="checkbox"
          />我确认重设密码并使旧登录会话失效</label
        >
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <button :disabled="busy || !consent || !proof.request_id">
          {{ busy ? "正在重设…" : "重设本站密码" }}
        </button>
      </fieldset>
    </form>
    <button class="text-button" :disabled="busy" @click="emit('cancel')">
      返回登录
    </button>
  </section>
</template>
<style scoped>
fieldset {
  border: 0;
  padding: 0;
  margin: 0;
  min-width: 0;
}
.reset-consent {
  display: flex;
  flex-direction: row;
  align-items: start;
  gap: 10px;
}
.reset-consent input {
  width: 18px;
  flex: none;
  margin-top: 4px;
}
</style>
