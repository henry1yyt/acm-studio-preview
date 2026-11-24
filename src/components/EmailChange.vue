<script setup lang="ts">
import { onUnmounted, ref, watch } from "vue";
import { request, type User } from "../api/client";
import { useAuth } from "../stores/auth";
import EmailCode, { type MailProof } from "./EmailCode.vue";
const auth = useAuth();
const emit = defineEmits<{ busy: [value: boolean] }>();
const email = ref(""),
  method = ref("password"),
  password = ref(""),
  authorization = ref(""),
  busy = ref(false),
  error = ref(""),
  message = ref("");
const oldProof = ref<MailProof>({ request_id: "", verification_code: "" }),
  newProof = ref<MailProof>({ request_id: "", verification_code: "" });
let alive = true;
watch(busy, (value) => emit("busy", value), { flush: "sync" });
onUnmounted(() => {
  alive = false;
  password.value = "";
  authorization.value = "";
});
function restart() {
  authorization.value = "";
  newProof.value = { request_id: "", verification_code: "" };
  error.value = "";
  message.value = "";
}
async function authorize() {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  const data = {
    email: email.value,
    ...(method.value === "password"
      ? { current_password: password.value }
      : { old_proof: oldProof.value }),
  };
  password.value = "";
  try {
    const out = await request<{ authorization_id: string }>(
      "/auth/email/change/authorize",
      "POST",
      data,
    );
    if (alive) authorization.value = out.data.authorization_id;
  } catch (e) {
    if (alive) error.value = (e as Error).message;
  } finally {
    if ("current_password" in data) data.current_password = "";
    if (alive) busy.value = false;
  }
}
async function change() {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    const out = await request<{ user: User }>("/auth/email/change", "POST", {
      email: email.value,
      authorization_id: authorization.value,
      ...newProof.value,
    });
    if (alive) {
      auth.acceptSession(out.data.user);
      authorization.value = "";
      message.value = "邮箱和登录用户名已更新，其他设备的旧登录已退出。";
    }
  } catch (e) {
    if (alive) error.value = (e as Error).message;
  } finally {
    if (alive) busy.value = false;
  }
}
</script>
<template>
  <section aria-label="更换邮箱">
    <p>
      当前邮箱：{{
        auth.user?.email
      }}。先确认身份，再验证新邮箱；训练数据和平台绑定保留。
    </p>
    <p v-if="message" role="status">{{ message }}</p>
    <form v-else-if="!authorization" @submit.prevent="authorize">
      <label
        >新邮箱<input
          v-model="email"
          type="email"
          maxlength="254"
          autocomplete="email"
          required
          :disabled="busy"
      /></label>
      <label
        >确认身份的方式<select
          v-model="method"
          :disabled="busy"
          @change="
            password = '';
            error = '';
          "
        >
          <option value="password">当前密码</option>
          <option value="email">原邮箱验证码</option>
        </select></label
      >
      <label v-if="method === 'password'"
        >当前密码<input
          v-model="password"
          type="password"
          maxlength="128"
          autocomplete="current-password"
          required
          :disabled="busy"
      /></label>
      <EmailCode
        v-else
        v-model="oldProof"
        purpose="email_old"
        :disabled="busy"
        label="原邮箱验证码"
      />
      <button :disabled="busy">
        {{ busy ? "正在验证…" : "验证身份，继续" }}
      </button>
    </form>
    <form v-else @submit.prevent="change">
      <p>
        新邮箱：<strong>{{ email }}</strong
        >。验证通过前，原邮箱继续有效。
      </p>
      <EmailCode
        v-model="newProof"
        purpose="email_new"
        :email="email"
        :authorization-id="authorization"
        :disabled="busy"
        label="新邮箱验证码"
      />
      <button :disabled="busy || !newProof.request_id">
        {{ busy ? "正在更换…" : "确认更换邮箱" }}
      </button>
      <button class="secondary" type="button" :disabled="busy" @click="restart">
        重新选择邮箱或验证方式
      </button>
    </form>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </section>
</template>
<style scoped>
label {
  display: block;
  margin: 16px 0;
}
input,
select {
  display: block;
  width: 100%;
  margin-top: 6px;
}
</style>
