<script setup lang="ts">
import { ref } from "vue";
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
    const alreadyOnStudioHome = router.currentRoute.value.path === "/";
    if (router.currentRoute.value.fullPath !== "/") await router.replace("/");
    if (alreadyOnStudioHome) emit("returnHome");
  } catch (failure) {
    error.value = (failure as Error).message;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div v-if="inline" class="preview-actions">
    <button class="button" type="button" :disabled="busy" @click="enter('member')">成员入口</button>
    <button class="secondary" type="button" :disabled="busy" @click="enter('admin')">管理员入口</button>
    <p v-if="error" role="alert">{{ error }}</p>
  </div>
  <template v-else>
    <button ref="trigger" type="button" :class="compact ? 'text-button' : 'secondary'" @click="dialog?.showModal()">
      {{ compact ? "切换身份" : "快速进入" }}
    </button>
    <Teleport to="body">
      <dialog ref="dialog" class="preview-dialog" aria-label="选择进入身份" @cancel.prevent="close">
        <div class="preview-heading">
          <h2>选择进入身份</h2>
          <DialogClose label="关闭身份选择" :disabled="busy" @close="close" />
        </div>
        <div class="preview-actions">
          <button class="button" type="button" :disabled="busy" @click="enter('member')">成员入口</button>
          <button class="secondary" type="button" :disabled="busy" @click="enter('admin')">管理员入口</button>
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
.preview-heading { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 16px; }
.preview-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.preview-actions > button {
  width: 100%;
  min-height: 44px;
  padding: 10px 12px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  line-height: 1.35;
}
.preview-actions > [role="alert"] { grid-column: 1 / -1; }
@media (max-width: 360px) {
  .preview-actions { grid-template-columns: minmax(0, 1fr); }
}
.preview-heading h2 { margin: 0; }
</style>
