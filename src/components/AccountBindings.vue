<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { request, type PlatformAccount } from "../api/client";
import {
  ojName,
  ojPlatforms,
  ojProfileUrl,
  ojSettingsUrl,
} from "../ojPlatforms";
const props = defineProps<{ accounts: PlatformAccount[] }>();
const emit = defineEmits<{ changed: [] }>();
const platform = ref("codeforces"),
  handle = ref(""),
  saving = ref(false),
  error = ref(""),
  message = ref("");
const route = useRoute();
watch(
  () => route.query.platform,
  (value) => {
    if (ojPlatforms.some((g) => g.id === value)) platform.value = String(value);
  },
  { immediate: true },
);
const knownAccounts = computed(() =>
  ojPlatforms.flatMap((g) => props.accounts.filter((a) => a.platform === g.id)),
);
const input = ref<HTMLInputElement | null>(null);
const guide = computed(() => ojPlatforms.find((g) => g.id === platform.value)!);
const current = computed(() =>
  props.accounts.find((a) => a.platform === platform.value),
);
const numeric = computed(() => ["luogu", "nowcoder"].includes(platform.value));
const unchanged = computed(() => current.value?.handle === handle.value.trim());
watch(
  platform,
  () => {
    handle.value = current.value?.handle || "";
    error.value = "";
    message.value = "";
  },
  { immediate: true },
);
// Initial asynchronous load may supply an existing account; polling must not overwrite a draft.
watch(
  () => props.accounts,
  (rows, old) => {
    if (!handle.value && !old?.some((a) => a.platform === platform.value))
      handle.value =
        rows.find((a) => a.platform === platform.value)?.handle || "";
  },
);
async function edit(a: PlatformAccount) {
  platform.value = a.platform;
  await nextTick();
  handle.value = a.handle;
  input.value?.focus();
}
async function save() {
  if (saving.value) return;
  saving.value = true;
  error.value = "";
  message.value = "";
  try {
    const result = await request<PlatformAccount>("/accounts", "PUT", {
      platform: platform.value,
      handle: handle.value.trim(),
      enabled: current.value?.enabled ?? true,
    });
    message.value = result.data.verified
      ? "标识已保存，可前往数据同步。"
      : "标识已保存，下一步验证账号控制权。";
    emit("changed");
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    saving.value = false;
  }
}
</script>
<template>
  <section class="panel binding-panel" :aria-busy="saving">
    <div class="panel-heading">
      <div>
        <h2>平台账号绑定</h2>
        <p class="muted">保存本人账号，验证控制权后同步训练记录。</p>
      </div>
      <RouterLink
        to="/help/accounts"
        target="_blank"
        rel="noopener noreferrer"
        title="在新标签页打开"
        >图文绑定教程</RouterLink
      >
    </div>
    <ol class="binding-workflow" aria-label="绑定流程">
      <li>
        <strong>保存标识</strong
        ><a :href="guide.home" target="_blank" rel="noopener noreferrer"
          >打开 {{ guide.name }}，查找本人标识</a
        >
      </li>
      <li>
        <strong>验证控制权</strong
        ><a
          v-if="ojSettingsUrl(platform, handle.trim())"
          :href="ojSettingsUrl(platform, handle.trim())!"
          target="_blank"
          rel="noopener noreferrer"
          >前往资料设置</a
        ><span v-else>{{
          platform === "qoj" ? "暂不支持匿名验证" : "填写标识后直达修改入口"
        }}</span>
      </li>
      <li>
        <strong>同步记录</strong
        ><RouterLink to="/workspace/profile?panel=sync"
          >前往数据同步</RouterLink
        >
      </li>
    </ol>
    <div class="binding-editor">
      <div class="binding-form-area">
        <h3>{{ current ? "编辑平台账号" : "添加平台账号" }}</h3>
        <form @submit.prevent="save">
          <label
            >平台<select
              v-model="platform"
              aria-label="平台"
              :disabled="saving"
            >
              <option v-for="g in ojPlatforms" :key="g.id" :value="g.id">
                {{ g.name }}
              </option>
            </select></label
          >
          <label
            >{{ numeric ? "数字 UID（不是昵称）" : "用户名（不是主页网址）"
            }}<input
              ref="input"
              v-model="handle"
              required
              maxlength="80"
              pattern="[A-Za-z0-9_.-]+"
              :inputmode="numeric ? 'numeric' : 'text'"
              :placeholder="numeric ? '例如：123456' : '例如：your_handle'"
              :disabled="saving"
              aria-describedby="binding-handle-hint"
          /></label>
          <p id="binding-handle-hint" class="muted">
            {{
              numeric
                ? "从本人主页网址中复制数字 UID，不填写昵称。"
                : "填写本人主页中的用户名，不粘贴完整网址。"
            }}
          </p>
          <p v-if="ojProfileUrl(platform, handle.trim())">
            <a
              :href="ojProfileUrl(platform, handle.trim())!"
              target="_blank"
              rel="noopener noreferrer"
              >核对 {{ guide.name }} 账号主页</a
            >
          </p>
          <div class="binding-form-actions">
            <button
              class="button"
              :disabled="saving || !handle.trim() || unchanged"
            >
              {{ saving ? "正在保存…" : "保存账号标识" }}</button
            ><RouterLink
              v-if="current"
              :to="{
                path: '/workspace/profile',
                query: { panel: 'verification', account: current.id },
              }"
              >{{
                current.verified ? "管理验证" : "下一步：验证控制权"
              }}</RouterLink
            >
          </div>
          <p v-if="message" class="success" role="status">{{ message }}</p>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
        </form>
      </div>
      <aside class="binding-tutorial" aria-label="所选平台绑定提示">
        <h3>{{ guide.name }} 怎么绑定？</h3>
        <div class="platform-shortcuts">
          <a :href="guide.home" target="_blank" rel="noopener noreferrer"
            >打开{{ guide.name }}</a
          >
          <a
            v-if="ojSettingsUrl(platform, handle.trim())"
            :href="ojSettingsUrl(platform, handle.trim())!"
            target="_blank"
            rel="noopener noreferrer"
            >进入个人资料设置</a
          >
          <a
            v-if="ojProfileUrl(platform, handle.trim())"
            :href="ojProfileUrl(platform, handle.trim())!"
            target="_blank"
            rel="noopener noreferrer"
            >查看该账号主页</a
          >
        </div>
        <p>
          {{
            guide.id === "qoj"
              ? "当前只能保存标识，公开资料要求登录，验证与同步暂不可用。"
              : `在本人资料的「${guide.field}」中添加本站生成的一次性验证码。`
          }}
        </p>
        <figure>
          <figcaption>主页标识位置 · 示意图</figcaption>
          <div class="binding-example">
            {{ guide.url.slice(0, -guide.example.length)
            }}<mark>{{ guide.example }}</mark>
          </div>
          <p>高亮部分是需要保存的标识</p>
        </figure>
        <RouterLink
          :to="{
            path: '/help/accounts',
            query: {
              platform,
              handle: ojProfileUrl(platform, handle.trim())
                ? handle.trim()
                : undefined,
            },
          }"
          target="_blank"
          rel="noopener noreferrer"
          title="在新标签页打开"
          >查看 {{ guide.name }} 图文教程</RouterLink
        >
      </aside>
    </div>
    <div class="binding-list-heading">
      <h3>
        已保存的账号 <span>{{ knownAccounts.length }}</span>
      </h3>
      <RouterLink to="/workspace/profile?panel=sync">前往数据同步</RouterLink>
    </div>
    <div
      v-if="knownAccounts.length"
      class="binding-list"
      role="list"
      aria-label="已绑定的平台账号"
    >
      <div class="binding-list-head" aria-hidden="true">
        <span>平台 / 账号</span><span>控制权状态</span><span>同步状态</span
        ><span>操作</span>
      </div>
      <div
        v-for="a in knownAccounts"
        :key="a.id"
        class="binding-list-row"
        role="listitem"
      >
        <div class="binding-identity">
          <strong>{{ ojName(a.platform) }}</strong
          ><span>{{ a.handle }}</span>
        </div>
        <span
          class="account-state"
          :class="a.verified ? 'is-verified' : 'is-pending'"
          >{{
            a.binding_state === "replaced"
              ? "已被其他账号验证替换"
              : a.verified
                ? "已验证"
                : "待验证"
          }}</span
        >
        <span class="binding-sync-state">{{
          !a.sync_supported
            ? "暂不支持"
            : !a.verified
              ? "验证后可用"
              : a.enabled
                ? "已启用"
                : "已停用"
        }}</span>
        <div class="binding-row-actions">
          <button class="text-button" :disabled="saving" @click="edit(a)">
            编辑</button
          ><RouterLink
            :to="{
              path: '/workspace/profile',
              query: { panel: 'verification', account: a.id },
            }"
            >{{ a.verified ? "管理验证" : "去验证" }}</RouterLink
          ><RouterLink
            :to="{
              path: '/help/accounts',
              query: { platform: a.platform, handle: a.handle },
            }"
            target="_blank"
            rel="noopener noreferrer"
            title="在新标签页打开"
            >教程</RouterLink
          >
        </div>
      </div>
    </div>
    <p v-else class="binding-empty">
      还没有保存账号。从上方选择平台，填写本人的用户名或 UID 开始。
    </p>
    <p class="binding-footnote">
      本站不收集 OJ 密码或 Cookie。新的控制权验证成功后会替换同一 OJ
      账号的旧绑定，历史私人记录保留。已有历史的换绑按平台限制处理。
    </p>
  </section>
</template>
<style scoped>
.platform-shortcuts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  font-size: 13px;
  margin-bottom: 16px;
}
.binding-panel h2,
.binding-panel h3 {
  margin: 0;
}
.binding-panel .panel-heading {
  align-items: flex-start;
  gap: 20px;
}
.panel-heading p {
  margin: 8px 0 0;
}
.binding-workflow {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 24px;
  margin: 24px 0 32px;
  padding: 20px 24px 20px 44px;
  background: var(--surface-muted);
  border-radius: 10px;
}
.binding-workflow strong,
.binding-workflow span {
  display: block;
}
.binding-workflow span {
  font-size: 13px;
  color: var(--muted);
  margin-top: 6px;
  line-height: 1.6;
}
.binding-editor {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(260px, 0.8fr);
  gap: 40px;
  align-items: start;
  margin-bottom: 36px;
}
.binding-form-area h3,
.binding-tutorial h3 {
  font-size: 16px;
  margin: 0 0 20px;
}
form {
  display: grid;
  gap: 16px;
  margin: 0;
  max-width: none;
}
label {
  margin: 0;
}
form .muted {
  margin: -4px 0 0;
  font-size: 13px;
  line-height: 1.6;
}
.binding-form-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 20px;
}
.binding-tutorial {
  padding-left: 32px;
  border-left: 1px solid var(--line);
}
.binding-tutorial p {
  font-size: 14px;
  line-height: 1.8;
  margin: 12px 0 20px;
}
figure {
  margin: 0 0 16px;
}
figcaption {
  font-size: 12px;
  color: var(--muted);
  margin-bottom: 10px;
}
.binding-example {
  padding: 16px;
  background: var(--surface-muted);
  border-radius: 8px;
  overflow-wrap: anywhere;
  font:
    13px/1.9 ui-monospace,
    monospace;
}
mark {
  display: inline-block;
  color: var(--ink);
  background: var(--accent-soft);
  padding: 3px;
}
figure p {
  font-size: 12px !important;
  margin: 8px 0 0 !important;
}
.binding-list-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
}
.binding-list-heading h3 {
  font-size: 16px;
}
.binding-list-heading h3 span {
  font-weight: 400;
  color: var(--muted);
  margin-left: 8px;
}
.binding-list-head,
.binding-list-row {
  display: grid;
  grid-template-columns:
    minmax(160px, 1.4fr) minmax(90px, 0.65fr) minmax(100px, 0.75fr)
    minmax(190px, 1fr);
  align-items: center;
  gap: 16px;
  padding: 16px;
}
.binding-list-head {
  background: var(--surface-muted);
  font-size: 12px;
  color: var(--muted);
  padding-top: 12px;
  padding-bottom: 12px;
}
.binding-list-row {
  border-bottom: 1px solid var(--line);
  font-size: 14px;
}
.binding-identity {
  display: grid;
  gap: 6px;
  min-width: 0;
}
.binding-identity span {
  color: var(--muted);
  overflow-wrap: anywhere;
}
.binding-row-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 16px;
}
.binding-row-actions .text-button {
  padding: 8px 0;
}
.account-state {
  justify-self: start;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
}
.account-state::before {
  content: "";
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
.is-verified {
  color: #24604c;
}
.is-pending {
  color: #805020;
}
.binding-sync-state {
  font-size: 13px;
  color: var(--muted);
}
.binding-footnote {
  font-size: 12px;
  line-height: 1.8;
  color: var(--muted);
  margin: 20px 0 0;
  max-width: 90ch;
}
.binding-empty {
  padding: 24px 0;
  border-top: 1px solid var(--line);
  color: var(--muted);
  line-height: 1.8;
}
@media (max-width: 1100px) {
  .binding-editor {
    gap: 24px;
  }
  .binding-tutorial {
    padding-left: 24px;
  }
  .binding-list-head,
  .binding-list-row {
    grid-template-columns: minmax(130px, 1.2fr) 80px 90px minmax(160px, 1fr);
    gap: 12px;
    padding: 14px 8px;
  }
}
@media (max-width: 1000px) {
  .binding-editor {
    grid-template-columns: 1fr;
  }
  .binding-tutorial {
    border-left: 0;
    border-top: 1px solid var(--line);
    padding: 24px 0 0;
  }
  .binding-workflow {
    gap: 12px;
    padding: 16px 16px 16px 32px;
  }
  .binding-workflow span {
    font-size: 12px;
  }
  .binding-list-head {
    display: none;
  }
  .binding-list-row {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 12px;
    padding: 18px 0;
  }
  .binding-row-actions {
    grid-column: 1/-1;
  }
  .binding-sync-state {
    grid-column: 1/-1;
  }
  .panel-heading {
    flex-wrap: wrap;
  }
}
@media (max-width: 640px) {
  .binding-workflow {
    grid-template-columns: 1fr;
    gap: 10px;
  }
  .binding-workflow strong,
  .binding-workflow span {
    display: inline;
  }
  .binding-workflow strong {
    font-size: 13px;
  }
  .binding-workflow span {
    margin-left: 12px;
  }
}
button:disabled {
  cursor: not-allowed;
}
</style>
