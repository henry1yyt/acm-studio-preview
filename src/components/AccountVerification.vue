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
  never: "尚未验证",
  pending: "等待公开资料更新",
  checking: "正在检查或上次请求已中断",
  invalid_code: "验证码不匹配",
  not_found: "公开资料指定字段中尚未找到完整验证码，请保存后再检查",
  upstream_error: "官方资料暂不可读，请稍后重试",
  verified: "已验证当时的账号控制权",
  revoked: "已撤销",
  binding_changed: "绑定变化，请重新生成验证码",
  conflict: "验证期间账号状态发生变化，请重新生成验证码重试",
  replaced: "控制权已被新验证替换，请验证本人账号后重新启用同步",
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
    <h2>验证账号控制权</h2>
    <p>
      先验证，再同步。只证明验证时能修改该账号公开资料，不认证身份或训练成绩。
    </p>
    <p class="muted">
      同一平台出现相同账号标识时，所有权验证成功后自动改绑到当前本站账号，旧绑定停止同步和自动计划，旧用户私人记录保留。仅保存标识或验证失败不会替换旧绑定。
    </p>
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
          >验证完成，前往同步记录</RouterLink
        >
      </p>
      <p v-if="data?.last_result === 'replaced'" role="status">
        此账号已被其他成员通过新的所有权证明绑定。你的有效绑定已解除，同步和自动计划已停止；私人历史保留。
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
        {{ data?.verified ? "已验证控制权" : "尚未验证控制权" }}
      </p>
      <p v-if="data?.verified && data.verified_at">
        验证时间：{{
          date(data.verified_at)
        }}（北京时间）。完成后可从公开资料移除验证码。
      </p>
      <p v-if="data && !data.supported" class="muted">
        {{ data.unsupported_reason }}
      </p>
      <ol v-if="data?.supported && !data.verified">
        <li>生成一次性验证码，15 分钟内有效，最多检查 5 次。</li>
        <li>
          在
          <a
            :href="data.settings_url || undefined"
            target="_blank"
            rel="noopener noreferrer"
            >该平台资料设置</a
          >的 {{ data.field }}
          <template v-if="account.platform === 'codeforces'"
            >整项替换为完整验证码并保存，不是在原内容后追加。</template
          >
          <template v-else>字段末尾，以空格分隔添加完整验证码并保存。</template
          >无需向本站提供平台密码或 Cookie。
        </li>
        <li>
          等待公开 API 更新后点击检查。每次检查需间隔 30
          秒；关闭页面后需粘贴原验证码，或等一分钟后重新生成。
        </li>
        <li>
          若同一平台账号已被其他本站账号保存，验证成功后当前绑定生效，旧绑定停用。旧账号私人记录不转移。
        </li>
      </ol>
      <label v-if="data?.supported && !data.verified"
        >完整验证码<input
          v-model.trim="code"
          aria-label="控制权验证码"
          autocomplete="off"
          spellcheck="false"
          maxlength="40"
          :disabled="busy"
          placeholder="生成后复制到平台指定的公开资料字段"
      /></label>
      <div class="verification-actions">
        <button
          v-if="data?.supported && !data.verified"
          class="secondary"
          :disabled="busy || !data"
          @click="action('start')"
        >
          生成验证码
        </button>
        <button
          v-if="data?.supported && !data.verified"
          class="button"
          :disabled="busy || !data?.active || !code"
          @click="action('check')"
        >
          检查公开资料
        </button>
        <button
          class="secondary"
          :disabled="busy || !data"
          @click="action('revoke')"
        >
          撤销验证与验证码
        </button>
        <button class="text-button" :disabled="busy" @click="load">
          刷新验证状态
        </button>
      </div>
      <p v-if="data" class="verification-state" role="status">
        {{ labels[data.last_result] || data.last_result
        }}<span v-if="!data.verified && data.expires_at"
          >；验证码期限 {{ date(data.expires_at) }}，剩余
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
.verification-panel p,
.verification-panel li {
  max-width: 75ch;
  line-height: 1.7;
  overflow-wrap: anywhere;
}
.verification-panel ol {
  padding-left: 22px;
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
