<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from "vue";
import { request } from "../api/client";
export type MailProof = { request_id: string; verification_code: string };
const props = defineProps<{
  purpose:
    "recover" | "password" | "bind" | "login" | "email_old" | "email_new";
  email?: string;
  disabled?: boolean;
  authorizationId?: string;
  label?: string;
}>();
const proof = defineModel<MailProof>({ required: true });
const sending = ref(false),
  error = ref(""),
  message = ref(""),
  until = ref(0),
  tick = ref(Date.now());
const remaining = computed(() =>
  Math.max(0, Math.ceil((until.value - tick.value) / 1000)),
);
let generation = 0,
  alive = true;
const timer = window.setInterval(() => (tick.value = Date.now()), 1000);
watch(
  () => [
    props.purpose,
    props.email?.trim().toLowerCase(),
    props.authorizationId,
  ],
  () => {
    generation++;
    proof.value = { request_id: "", verification_code: "" };
    error.value = "";
    message.value = "";
  },
);
onUnmounted(() => {
  alive = false;
  generation++;
  clearInterval(timer);
  proof.value = { request_id: "", verification_code: "" };
});
async function send() {
  if (sending.value || props.disabled || remaining.value) return;
  if (
    !["password", "email_old"].includes(props.purpose) &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(props.email || "")
  ) {
    error.value = "请先填写有效邮箱。";
    return;
  }
  const id = ++generation;
  sending.value = true;
  error.value = "";
  message.value = "";
  proof.value = { request_id: "", verification_code: "" };
  try {
    const out = await request<{
      request_id: string;
      retry_after: number;
      message: string;
    }>("/auth/email/code", "POST", {
      purpose: props.purpose,
      ...(["password", "email_old"].includes(props.purpose)
        ? {}
        : { email: props.email }),
      ...(props.purpose === "email_new"
        ? { authorization_id: props.authorizationId }
        : {}),
    });
    if (alive && id === generation) {
      proof.value = { request_id: out.data.request_id, verification_code: "" };
      until.value = Date.now() + out.data.retry_after * 1000;
      tick.value = Date.now();
      message.value = out.data.message;
    }
  } catch (e) {
    if (alive && id === generation) error.value = (e as Error).message;
  } finally {
    if (alive) sending.value = false;
  }
}
</script>
<template>
  <div class="mail-proof">
    <label
      >{{ label || "邮箱验证码"
      }}<input
        v-model="proof.verification_code"
        inputmode="numeric"
        pattern="[0-9]{6}"
        maxlength="6"
        autocomplete="one-time-code"
        required
        :disabled="disabled || sending"
        placeholder="6位验证码"
    /></label>
    <button
      class="secondary"
      type="button"
      :disabled="disabled || sending || remaining > 0"
      @click="send"
    >
      {{
        sending
          ? "正在发送…"
          : remaining
            ? remaining + "秒后重发"
            : "获取验证码"
      }}
    </button>
    <p v-if="message" class="muted" role="status">{{ message }}</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </div>
</template>
<style scoped>
.mail-proof {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: end;
  margin: 14px 0;
}
.mail-proof label {
  flex: 1 1 160px;
  margin: 0;
}
.mail-proof input {
  display: block;
  width: 100%;
  margin-top: 6px;
}
.mail-proof p {
  flex-basis: 100%;
  margin: 0;
}
</style>
