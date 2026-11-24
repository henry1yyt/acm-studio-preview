import { defineStore } from "pinia";
import { ref, watch } from "vue";
import { request } from "../api/client";
import type { MemberHome } from "../homeContent";
import { useAuth } from "./auth";

export const useMemberHome = defineStore("member-home", () => {
  const auth = useAuth();
  const content = ref<MemberHome | null>(null);
  let generation = 0;
  let loading = false;

  watch(() => auth.user?.id, () => {
    generation++;
    loading = false;
    content.value = null;
  }, { flush: "sync" });

  async function load() {
    if (!auth.user || loading) return;
    const current = ++generation;
    loading = true;
    try {
      const result = await request<MemberHome>("/studio-home/member");
      if (current === generation) content.value = result.data;
    } catch {
      if (current === generation) content.value = null;
    } finally {
      if (current === generation) loading = false;
    }
  }

  return { content, load };
});
