import { defineStore } from "pinia";
import { ref } from "vue";
import { request, type User } from "../api/client";
export const useAuth = defineStore("auth", () => {
  const user = ref<User | null>(null);
  const loginNoticeFor = ref<number | null>(null);
  let generation = 0;
  async function restore() {
    const id = ++generation;
    try {
      const restored = (await request<User>("/users/me")).data;
      if (id === generation) user.value = restored;
    } catch {
      if (id === generation) user.value = null;
    }
  }
  async function login(username: string, password: string) {
    const id = ++generation;
    const signedIn = (
      await request<{ user: User }>("/auth/login", "POST", {
        username,
        password,
        client: "web",
      })
    ).data.user;
    if (id === generation) {
      user.value = signedIn;
      loginNoticeFor.value = signedIn.id;
    }
  }
  function acceptSession(signedIn: User, announceLogin = false) {
    generation++;
    user.value = signedIn;
    loginNoticeFor.value = announceLogin ? signedIn.id : null;
  }
  function takeLoginNotice() {
    if (!user.value || loginNoticeFor.value !== user.value.id) return false;
    loginNoticeFor.value = null;
    return true;
  }
  async function logout() {
    const id = ++generation;
    await request("/auth/logout", "POST");
    if (id === generation) {
      user.value = null;
      loginNoticeFor.value = null;
    }
  }
  function forget() {
    generation++;
    user.value = null;
    loginNoticeFor.value = null;
  }
  return {
    user,
    restore,
    login,
    logout,
    forget,
    acceptSession,
    loginNoticeFor,
    takeLoginNotice,
  };
});
