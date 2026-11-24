import { defineStore } from "pinia";
import { computed, ref, watch } from "vue";
import { request, type StudioPost } from "../api/client";
import { useAuth } from "./auth";

const PAGE_SIZE = 20;
export const useNotices = defineStore("studio-notices", () => {
  const auth = useAuth();
  const visible = ref(false),
    theme = ref<"sea" | "training">("sea");
  const rows = ref<StudioPost[]>([]),
    index = ref(0),
    page = ref(1),
    total = ref(0);
  const busy = ref(false),
    error = ref("");
  const current = computed(() => rows.value[index.value] ?? null);
  const position = computed(() =>
    current.value ? (page.value - 1) * PAGE_SIZE + index.value + 1 : 0,
  );
  let epoch = 0;
  let requestedPage = 1, requestedLast = false;
  let requestedNotice: number | null = null;
  function hide() {
    visible.value = false;
    epoch++;
    busy.value = false;
  }
  watch(
    () => auth.user?.id,
    () => {
      hide();
      rows.value = [];
      index.value = 0;
      page.value = 1;
      total.value = 0;
      error.value = "";
    },
    { flush: "sync" },
  );
  async function load(
    targetPage = requestedPage,
    last = requestedLast,
    noticeId = requestedNotice,
  ) {
    if (!auth.user) return;
    const id = ++epoch,
      owner = auth.user.id;
    busy.value = true;
    error.value = "";
    requestedPage = targetPage;
    requestedLast = last;
    requestedNotice = noticeId;
    try {
      const result = await request<StudioPost[]>(
        `/studio-posts?kind=announcement&page=${targetPage}&size=${PAGE_SIZE}`,
      );
      if (id !== epoch || auth.user?.id !== owner || !visible.value) return;
      const count = Number(result.meta?.total ?? 0);
      const lastPage = Math.max(1, Math.ceil(count / PAGE_SIZE));
      if (targetPage > lastPage) {
        await load(lastPage, true);
        return;
      }
      rows.value = result.data;
      page.value = targetPage;
      total.value = count;
      index.value = last
        ? Math.max(0, rows.value.length - 1)
        : Math.max(0, rows.value.findIndex((notice) => notice.id === noticeId));
    } catch (e) {
      if (id === epoch) error.value = (e as Error).message;
    } finally {
      if (id === epoch) busy.value = false;
    }
  }
  function show(style: "sea" | "training") {
    theme.value = style;
    visible.value = true;
    error.value = "";
    if (auth.user) void load(page.value, false, current.value?.id ?? null);
  }
  async function move(direction: 1 | -1) {
    if (busy.value) return;
    const next = index.value + direction;
    if (next >= 0 && next < rows.value.length) {
      index.value = next;
    } else if (direction > 0 && position.value < total.value) {
      await load(page.value + 1, false, null);
    } else if (direction < 0 && page.value > 1) {
      await load(page.value - 1, true, null);
    }
  }
  return {
    visible,
    theme,
    rows,
    index,
    page,
    total,
    busy,
    error,
    current,
    position,
    show,
    hide,
    load,
    move,
  };
});
