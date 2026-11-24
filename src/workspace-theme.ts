import { onMounted, onUnmounted, ref, watch, type Ref } from "vue";

const storageKey = "dlu-acm.workspace-theme";
type Theme = "light" | "dark";
function readTheme(): Theme {
  try {
    return localStorage.getItem(storageKey) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}
const theme = ref<Theme>(readTheme());
const activeScopes = new Set<symbol>();
function applyTheme() {
  if (activeScopes.size) {
    document.documentElement.dataset.workspaceTheme = theme.value;
  } else {
    delete document.documentElement.dataset.workspaceTheme;
  }
}

export function useWorkspaceTheme() {
  function toggleTheme() {
    theme.value = theme.value === "dark" ? "light" : "dark";
    applyTheme();
    try {
      localStorage.setItem(storageKey, theme.value);
    } catch {
      // Storage may be disabled; the current window still switches normally.
    }
  }
  return { theme, toggleTheme };
}

// Native top-layer dialogs and body Teleports must inherit the same palette.
// Only active training surfaces acquire the root attribute; the sea and login
// retain their original appearance, including during same-route sea transitions.
export function useWorkspaceThemeScope(active: Ref<boolean>) {
  const scope = Symbol("workspace-theme");
  watch(
    [active, theme],
    ([enabled]) => {
      if (enabled) activeScopes.add(scope);
      else activeScopes.delete(scope);
      applyTheme();
    },
    { immediate: true, flush: "sync" },
  );
  onUnmounted(() => {
    activeScopes.delete(scope);
    applyTheme();
  });
}

export function useWorkspaceThemeStorage() {
  function update(event: StorageEvent) {
    if (event.key !== storageKey && event.key !== null) return;
    theme.value = readTheme();
    applyTheme();
  }
  onMounted(() => window.addEventListener("storage", update));
  onUnmounted(() => window.removeEventListener("storage", update));
}
