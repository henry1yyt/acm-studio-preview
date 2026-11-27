<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { ojName, ojProfileUrl } from "../ojPlatforms";
import {
  request,
  type PlatformAccount,
  type VerificationState,
} from "../api/client";
const props = defineProps<{ accounts: PlatformAccount[] }>();
const emit = defineEmits<{ changed: [] }>();
const selectedId = ref<number | null>(null);
const route = useRoute();
watch(
  () => route.query.account,
  (value) => {
    const id = Number(value);
    selectedId.value = Number.isSafeInteger(id) && id > 0 ? id : null;
  },
  { immediate: true },
);
const account = computed(
  () =>
    props.accounts.find((a) => a.id === selectedId.value) || props.accounts[0],
);
watch(
  () => props.accounts,
  (rows) => {
    if (rows.length && !rows.some((a) => a.id === selectedId.value))
      selectedId.value = rows[0]?.id ?? null;
  },
  { immediate: true },
);
const data = ref<VerificationState | null>(null),
  code = ref(""),
  busy = ref(false),
  error = ref("");
let generation = 0;
onUnmounted(() => {
  generation++;
});
const date = (stamp: number) =>
  new Date(stamp * 1000).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" });
const labels: Record<string, string> = {
  never: "尚未确认",
  pending: "确认码已生成",
  invalid_code: "确认码不匹配",
  verified: "站内标识已确认",
  revoked: "已撤销确认",
};
async function load() {
  const id = ++generation;
  data.value = null;
  error.value = "";
  if (!account.value) {
    busy.value = false;
    return;
  }
  busy.value = true;
  try {
    const response = await request<VerificationState>(
      `/accounts/${account.value.id}/verification`,
    );
    if (id === generation) data.value = response.data;
  } catch (e) {
    if (id === generation) error.value = (e as Error).message;
  } finally {
    if (id === generation) busy.value = false;
  }
}
watch(
  [
    () => account.value?.id,
    () => account.value?.binding_version,
    () => account.value?.verified_at,
  ],
  () => {
    code.value = "";
    load();
  },
  { immediate: true },
);
async function action(kind: "start" | "check" | "revoke") {
  if (!account.value || busy.value) return;
  const accountId = account.value.id,
    id = ++generation;
  busy.value = true;
  error.value = "";
  const path = `/accounts/${accountId}/verification`;
  try {
    const response = await request<VerificationState>(
      kind === "check" ? path + "/check" : path,
      kind === "revoke" ? "DELETE" : "POST",
      kind === "check" ? { code: code.value } : undefined,
    );
    if (id !== generation) return;
    data.value = response.data;
    if (kind === "start") code.value = response.data.code || "";
    if (response.data.verified || kind === "revoke") code.value = "";
    emit("changed");
  } catch (e) {
    if (id !== generation) return;
    error.value = (e as Error).message;
    try {
      const current = await request<VerificationState>(path);
      if (id === generation) data.value = current.data;
    } catch {
      if (id === generation) data.value = null;
    }
  } finally {
    if (id === generation) busy.value = false;
  }
}
</script>
<template>
  <section class="panel verification-panel" :aria-busy="busy">
    <h2>账号标识核对</h2>
    <p>可在这里核对并确认已保存的站内标识。平台账号的归属和资料请在平台官网确认。</p>
    <RouterLink
      :to="{
        path: '/help/accounts',
        query: { platform: account?.platform, handle: account?.handle },
      }"
      target="_blank"
      rel="noopener noreferrer"
      title="在新标签页打开"
      >查看{{
        account ? ojName(account.platform) : "各平台"
      }}图文教程</RouterLink
    >
    <label v-if="accounts.length"
      >选择验证账号<select
        v-model="selectedId"
        :disabled="busy"
        aria-label="验证账号"
      >
        <option v-for="a in accounts" :key="a.id" :value="a.id">
          {{ ojName(a.platform) }} · {{ a.handle }}
        </option>
      </select></label
    >
    <p v-if="!account" class="muted">
      请先在“平台绑定”保存本人的账号标识，再生成验证码。
    </p>
    <template v-else>
      <p v-if="data?.verified">
        <RouterLink to="/workspace/profile?panel=sync"
          >标识已确认，前往核对记录</RouterLink
        >
      </p>
      <p v-if="ojProfileUrl(account.platform, account.handle)">
        <a
          :href="ojProfileUrl(account.platform, account.handle)!"
          target="_blank"
          rel="noopener noreferrer"
          >打开{{ ojName(account.platform) }}账号主页</a
        >
      </p>
      <p>
        <strong>{{ account.handle }}</strong> ·
        {{ data?.verified ? "站内已确认" : "等待确认" }}
      </p>
      <p v-if="data?.verified && data.verified_at">
        确认时间：{{
          date(data.verified_at)
        }}（北京时间）
      </p>
      <p v-if="data && !data.supported" class="muted">
        {{ data.unsupported_reason }}
      </p>
      <p v-if="data?.supported && !data.verified" class="muted">核对账号主页上的标识后，在本页生成确认码并提交即可。无需修改平台资料。</p>
      <label v-if="data?.supported && !data.verified"
        >站内确认码<input
          v-model.trim="code"
          aria-label="站内确认码"
          autocomplete="off"
          spellcheck="false"
          maxlength="40"
          :disabled="busy"
          placeholder="点击下方按钮生成"
      /></label>
      <div class="verification-actions">
        <button
          v-if="data?.supported && !data.verified"
          class="secondary"
          :disabled="busy || !data"
          @click="action('start')"
        >
          生成确认码
        </button>
        <button
          v-if="data?.supported && !data.verified"
          class="button"
          :disabled="busy || !data?.active || !code"
          @click="action('check')"
        >
          确认站内标识
        </button>
        <button
          class="secondary"
          :disabled="busy || !data"
          @click="action('revoke')"
        >
          撤销确认
        </button>
        <button class="text-button" :disabled="busy" @click="load">
          刷新确认状态
        </button>
      </div>
      <p v-if="data" class="verification-state" role="status">
        {{ labels[data.last_result] || ""
        }}<span v-if="!data.verified && data.expires_at"
          >，有效期至 {{ date(data.expires_at) }}，剩余
          {{ data.attempts_remaining }} 次<span v-if="!data.active"
            >（当前不可用，请重新生成）</span
          ></span
        ><span v-if="data.active && data.next_check_at"
          >；下次可检查 {{ date(data.next_check_at) }}</span
        >
      </p>
    </template>
    <p v-if="busy" role="status">正在读取或检查，请稍候…</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </section>
</template>
<style scoped>
.verification-panel {
  margin-top: 24px;
}
.verification-panel p {
  max-width: 75ch;
  line-height: 1.7;
  overflow-wrap: anywhere;
}
.verification-panel input {
  font-family: ui-monospace, monospace;
}
.verification-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 16px;
  align-items: center;
}
.verification-state {
  color: var(--muted);
  font-size: 13px;
}
</style>
