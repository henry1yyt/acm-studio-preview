<script setup lang="ts">
import { nextTick, ref } from "vue";
import { useRouter } from "vue-router";
import { request, type User } from "../api/client";
import { useAuth } from "../stores/auth";
import DialogClose from "./DialogClose.vue";

defineProps<{ compact?: boolean; inline?: boolean }>();
const emit = defineEmits<{ returnHome: [] }>();
const auth = useAuth(), router = useRouter();
const dialog = ref<HTMLDialogElement | null>(null);
const trigger = ref<HTMLButtonElement | null>(null);
const busy = ref(false), error = ref("");

function close() {
  dialog.value?.close();
  trigger.value?.focus();
}

async function enter(role: "member" | "admin") {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    const { data } = await request<{ user: User }>("/development/login", "POST", { role });
    close();
    auth.acceptSession(data.user);
    await nextTick();
    if (router.currentRoute.value.path === "/workspace/overview") emit("returnHome");
    else await router.push("/workspace/overview");
  } catch (failure) {
    error.value = (failure as Error).message;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div v-if="inline" class="preview-actions">
    <button class="button" type="button" :disabled="busy" @click="enter('member')">体验成员</button>
    <button class="secondary" type="button" :disabled="busy" @click="enter('admin')">体验管理员</button>
    <p v-if="error" role="alert">{{ error }}</p>
  </div>
  <template v-else>
    <button ref="trigger" type="button" :class="compact ? 'text-button' : 'secondary'" @click="dialog?.showModal()">
      {{ compact ? "切换体验身份" : "进入演示" }}
    </button>
    <Teleport to="body">
      <dialog ref="dialog" class="preview-dialog" aria-label="选择体验身份" @cancel.prevent="close">
        <div class="preview-heading">
          <h2>选择体验身份</h2>
          <DialogClose label="关闭体验身份选择" :disabled="busy" @close="close" />
        </div>
        <p>内容均为示例。刷新页面后会恢复示例数据。</p>
        <div class="preview-actions">
          <button class="button" type="button" :disabled="busy" @click="enter('member')">体验成员</button>
          <button class="secondary" type="button" :disabled="busy" @click="enter('admin')">体验管理员</button>
        </div>
        <p v-if="error" role="alert">{{ error }}</p>
      </dialog>
    </Teleport>
  </template>
</template>

<style scoped>
.preview-dialog {
  width: min(28rem, calc(100% - 2rem));
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 24px;
  background: var(--surface);
  color: var(--ink);
}
.preview-dialog::backdrop { background: #102b3c88; }
.preview-heading, .preview-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.preview-heading { justify-content: space-between; }
.preview-heading h2 { margin: 0; }
</style>
