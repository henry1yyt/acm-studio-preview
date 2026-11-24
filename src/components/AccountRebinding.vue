<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from "vue";
import {
  request,
  type PlatformAccount,
  type RebindingState,
} from "../api/client";
const props = defineProps<{ accounts: PlatformAccount[] }>();
const emit = defineEmits<{ changed: [] }>();
const account = computed(() =>
  props.accounts.find((a) => a.platform === "codeforces"),
);
const data = ref<RebindingState | null>(null),
  busy = ref(false),
  error = ref("");
const target = ref(""),
  password = ref(""),
  code = ref(""),
  consent = ref(false);
watch(target, () => {
  consent.value = false;
  code.value = "";
});
let generation = 0;
onUnmounted(() => {
  generation++;
  password.value = code.value = "";
});
const date = (n: number) =>
  new Date(n * 1000).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" });
const labels: Record<string, string> = {
  never: "尚未发起换绑",
  pending: "等待新账号公开资料更新",
  checking: "检查中或上次请求中断，请刷新确认",
  invalid_code: "验证码不匹配",
  not_found: "新账号公开资料中未找到完整验证码",
  upstream_error: "官方资料暂不可读",
  cancelled: "换绑请求已取消",
  rebound: "已完成换绑；同步保持关闭",
  binding_changed: "绑定已变化，须重新确认",
  conflict: "目标账号已有其他认领，无法换绑",
};
async function load(clearError = true) {
  const id = ++generation,
    key = account.value?.id;
  data.value = null;
  if (clearError) error.value = "";
  password.value = code.value = target.value = "";
  consent.value = false;
  if (!key) {
    busy.value = false;
    return;
  }
  busy.value = true;
  try {
    const result = await request<RebindingState>(`/accounts/${key}/rebind`);
    if (id === generation) {
      data.value = result.data;
      target.value = result.data.active ? result.data.target_handle || "" : "";
    }
  } catch (e) {
    if (id === generation) error.value = (e as Error).message;
  } finally {
    if (id === generation) busy.value = false;
  }
}
watch(
  [() => account.value?.id, () => account.value?.binding_version],
  () => load(false),
  {
    immediate: true,
  },
);
async function action(kind: "start" | "check" | "cancel") {
  if (!account.value || !data.value || busy.value) return;
  const id = ++generation,
    path = `/accounts/${account.value.id}/rebind`;
  const before = data.value;
  const payload =
    kind === "cancel"
      ? undefined
      : {
          current_password: password.value,
          binding_version: data.value.binding_version,
          consent: consent.value,
          ...(kind === "start"
            ? { target_handle: target.value }
            : { code: code.value }),
        };
  password.value = "";
  busy.value = true;
  error.value = "";
  try {
    const result = await request<RebindingState>(
      kind === "check" ? path + "/check" : path,
      kind === "cancel" ? "DELETE" : "POST",
      payload,
    );
    if (id !== generation) return;
    const { code: generated, ...state } = result.data;
    data.value = state;
    if (generated) code.value = generated;
    if (kind === "cancel" || state.rebound) {
      code.value = "";
      consent.value = false;
      target.value = "";
    }
    if (state.rebound) emit("changed");
  } catch (e) {
    if (id !== generation) return;
    error.value =
      (e as Error).message + "；写入结果不确定时先刷新确认当前标识，再重试。";
    data.value = null;
    try {
      const current = await request<RebindingState>(path);
      if (id === generation) {
        data.value = current.data;
        if (current.data.binding_version !== account.value?.binding_version)
          emit("changed");
        if (
          current.data.binding_version !== before.binding_version ||
          current.data.target_handle !== before.target_handle ||
          current.data.expires_at !== before.expires_at
        ) {
          code.value = "";
          consent.value = false;
          target.value = current.data.active
            ? current.data.target_handle || ""
            : "";
        }
      }
    } catch {
      /* Explicit refresh is available when both requests fail. */
    }
  } finally {
    if (id === generation) busy.value = false;
  }
}
</script>
<template>
  <section class="panel rebinding-panel" :aria-busy="busy">
    <h2>Codeforces 受控换绑</h2>
    <p>
      先证明新账号控制权，再确认切换。原题目、笔记、提交和同步历史全部保留，旧导入记录保留原来源标识，无法确定的旧来源不补写；统计仍会包含这些记录，不把新账号验证当作全部历史成绩认证。
    </p>
    <p>
      成功后新标识的同步与每日计划关闭、历史扫描重新从第一页开始；请核对后自主启用。活动同步任务须先取消或等待结束。生成验证码不会更改当前账号。
    </p>
    <p v-if="!account" class="muted">
      请先保存 Codeforces 标识；其他平台暂不支持此流程。
    </p>
    <template v-else>
      <p v-if="data">
        当前标识：<strong>{{ data.current_handle }}</strong> · 绑定版本
        {{ data.binding_version }}
      </p>
      <p v-if="data?.rebound" class="rebinding-result" role="status">
        服务器已记录换绑至
        {{
          data.current_handle
        }}，同步和每日计划保持关闭。无需再次提交，可从新账号公开资料移除验证码。
      </p>
      <p v-if="data?.active">
        本次固定目标：<strong>{{ data.target_handle }}</strong
          >。将新账号的英文姓氏完整替换为验证码：
        <a
            href="https://codeforces.com/settings/social"
          target="_blank"
          rel="noopener noreferrer"
            >Last name (English)</a
        >
        并保存，再次输入本站密码后检查并确认。无需提供平台密码、Cookie 或 API
        密钥。
      </p>
      <div class="rebinding-fields">
        <label
          >新 CF 标识<input
            v-model="target"
            aria-label="换绑新CF标识"
            maxlength="24"
            autocomplete="off"
            spellcheck="false"
            :disabled="busy || !!data?.active"
        /></label>
        <label
          >本站当前密码<input
            v-model="password"
            aria-label="换绑本站当前密码"
            type="password"
            maxlength="128"
            autocomplete="current-password"
            :disabled="busy"
        /></label>
      </div>
      <label class="check-line"
        ><input
          v-model="consent"
          type="checkbox"
          :disabled="busy"
        />我确认保留旧记录，并在新账号证明通过后切换标识；统计将继续包含旧记录</label
      >
      <label v-if="data?.active"
        >换绑完整验证码<input
          v-model.trim="code"
          aria-label="换绑完整验证码"
          maxlength="40"
          autocomplete="off"
          spellcheck="false"
          :disabled="busy"
      /></label>
      <div class="rebinding-actions">
        <button
          class="secondary"
          :disabled="busy || !data || !target || !password || !consent"
          @click="action('start')"
        >
          生成换绑验证码
        </button>
        <button
          :disabled="busy || !data?.active || !password || !consent || !code"
          @click="action('check')"
        >
          验证新账号并确认换绑
        </button>
        <button
          class="secondary"
          :disabled="busy || !data?.active"
          @click="action('cancel')"
        >
          取消换绑请求
        </button>
        <button class="text-button" :disabled="busy" @click="load()">
          刷新换绑状态
        </button>
      </div>
      <p v-if="data" class="muted" role="status">
        {{ labels[data.last_result] || data.last_result
        }}<span v-if="data.expires_at && !data.rebound"
          >；验证码期限 {{ date(data.expires_at) }}（北京时间），剩余
          {{ data.attempts_remaining }} 次，{{
            data.active ? "当前可检查" : "当前不可用，须重新生成"
          }}</span
        >。15 分钟有效、最多 5 次检查，每次间隔 30
        秒；至少一分钟后可重新生成。关闭页面不保留明文验证码或密码，可粘贴本次原码或重新生成。
      </p>
    </template>
    <p v-if="busy" role="status">正在读取或检查换绑…</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </section>
</template>
<style scoped>
.rebinding-panel {
  margin-top: 24px;
}
.rebinding-panel p {
  max-width: 75ch;
  line-height: 1.7;
  overflow-wrap: anywhere;
}
.rebinding-fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
.rebinding-fields > * {
  min-width: 0;
}
.rebinding-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 20px;
}
.rebinding-panel .check-line {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  gap: 8px;
  line-height: 1.6;
}
.check-line input {
  width: auto;
  margin-top: 6px;
  flex-shrink: 0;
}
.rebinding-result {
  color: var(--ink);
  font-weight: 600;
}
@media (max-width: 650px) {
  .rebinding-fields {
    grid-template-columns: 1fr;
    gap: 0;
  }
}
</style>
