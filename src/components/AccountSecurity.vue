<script setup lang="ts">
import { onUnmounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { request } from "../api/client";
import { useAuth } from "../stores/auth";
import EmailCode, { type MailProof } from "./EmailCode.vue";
const auth = useAuth(),
  router = useRouter();
const props = defineProps<{ initialMode?: "password" | "revoke" }>();
const emit = defineEmits<{ busy: [value: boolean] }>();
const mode = ref(props.initialMode || "password"),
  current = ref(""),
  password = ref(""),
  confirmation = ref(""),
  consent = ref(false),
  busy = ref(false),
  error = ref("");
let alive = true;
watch(busy, (value) => emit("busy", value), { flush: "sync" });
const method = ref("password");
const proof = ref<MailProof>({ request_id: "", verification_code: "" });
function clear() {
  current.value = "";
  password.value = "";
  confirmation.value = "";
  consent.value = false;
}
onUnmounted(() => {
  alive = false;
  clear();
});
async function submit() {
  if (busy.value || !consent.value) return;
  error.value = "";
  if (
    mode.value === "password" &&
    (password.value !== confirmation.value ||
      password.value.length < 12 ||
      password.value.length > 128 ||
      password.value !== password.value.trim())
  ) {
    clear();
    error.value =
      "新密码须为12–128个字符、首尾不含空白，且两次填写一致。请重新填写。";
    return;
  }
  const data = {
    ...(mode.value === "password" && method.value === "email"
      ? proof.value
      : { current_password: current.value }),
    consent: true,
    ...(mode.value === "password"
      ? { new_password: password.value, confirmation: confirmation.value }
      : {}),
  };
  const path =
    mode.value === "password"
      ? method.value === "email"
        ? "/auth/password/email"
        : "/auth/password"
      : "/auth/sessions/revoke-all";
  clear();
  busy.value = true;
  try {
    await request(path, "POST", data);
    if (!alive) return;
    auth.forget();
    await router.replace({
      path: "/login",
      query: { reason: "account-security" },
    });
  } catch (e) {
    if (alive)
      error.value =
        (e as Error).message +
        "；输入已清空。网络中断时操作可能已完成，请重新登录核实，不会自动重试。";
  } finally {
    if (alive) busy.value = false;
  }
}
</script>
<template>
  <section class="panel account-security" aria-label="账号安全">
    <h2>账号安全</h2>
    <p>
      修改本站密码可使用原密码或已绑定邮箱验证码；退出全部会话需原密码确认。
    </p>
    <p class="muted">
      仅退出会话不阻止知道密码的人再次登录；密码泄露时请修改密码。训练数据和平台绑定保留，已启用的每日同步继续运行。
    </p>
    <form @submit.prevent="submit">
      <fieldset :disabled="busy">
        <label v-if="!initialMode"
          >安全操作<select
            v-model="mode"
            aria-label="安全操作"
            @change="
              clear();
              error = '';
            "
          >
            <option value="password">修改密码并退出全部会话</option>
            <option value="revoke">仅退出全部会话</option>
          </select></label
        >
        <label v-if="mode === 'password'"
          >验证方式<select v-model="method" @change="clear">
            <option value="password">输入原密码</option>
            <option value="email" :disabled="!auth.user?.email_verified">
              邮箱验证码
            </option>
          </select></label
        >
        <template v-if="mode === 'password' && method === 'email'"
          ><p>验证码发往 {{ auth.user?.email }}</p>
          <EmailCode v-model="proof" purpose="password" :disabled="busy"
        /></template>
        <label v-else
          >当前密码<input
            v-model="current"
            aria-label="当前密码"
            type="password"
            autocomplete="current-password"
            @input="error = ''"
            required
            maxlength="128"
        /></label>
        <template v-if="mode === 'password'">
          <label
            >新密码<input
              v-model="password"
              aria-label="新密码"
              type="password"
              autocomplete="new-password"
              @input="error = ''"
              required
              minlength="12"
              maxlength="128"
          /></label>
          <label
            >确认新密码<input
              v-model="confirmation"
              aria-label="确认新密码"
              type="password"
              autocomplete="new-password"
              @input="error = ''"
              required
              minlength="12"
              maxlength="128"
          /></label>
          <p class="muted">12–128个字符，首尾不含空白，须与当前密码不同。</p>
        </template>
        <label class="security-consent"
          ><input v-model="consent" type="checkbox" />
          我确认退出全部登录会话，包括当前窗口</label
        >
        <p v-if="error" class="error" role="alert">
          {{ error }} <RouterLink to="/login">返回登录页</RouterLink>
        </p>
        <button class="button" :disabled="busy || !consent">
          {{
            busy
              ? "正在处理…"
              : mode === "password"
                ? "修改密码并全部退出"
                : "退出全部会话"
          }}
        </button>
      </fieldset>
    </form>
  </section>
</template>
<style scoped>
fieldset {
  border: 0;
  margin: 0;
  padding: 0;
  min-width: 0;
}
label {
  display: block;
  margin: 14px 0;
}
input:not([type="checkbox"]),
select {
  display: block;
  width: 100%;
  margin-top: 6px;
}
.security-consent {
  display: flex;
  flex-direction: row;
  gap: 8px;
  align-items: baseline;
}
input[type="checkbox"] {
  width: auto;
  flex: none;
}
.error a {
  text-decoration: underline;
}
</style>
