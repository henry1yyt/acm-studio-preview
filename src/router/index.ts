import { createRouter, createWebHashHistory } from "vue-router";
import Studio from "../views/Studio.vue";
import Login from "../views/Login.vue";
import Workspace from "../views/Workspace.vue";
import AccountHelp from "../views/AccountHelp.vue";
export default createRouter({
  history: createWebHashHistory(),
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) return savedPosition;
    if (["#training", "#about", "#contact", "#binding", "#sync", "#ownership", "#questions"].includes(to.hash))
      return { el: to.hash };
    return { top: 0 };
  },
  routes: [
    { path: "/", component: Studio },
    { path: "/about", component: Studio },
    { path: "/workspace", redirect: "/workspace/overview" },
    { path: "/workspace/overview", component: Studio },
    { path: "/login", component: Login },
    { path: "/help/accounts", component: AccountHelp },
    { path: "/help", redirect: "/help/accounts" },
    ...["problems", "submissions"].map((view) => ({
      path: `/workspace/${view}`,
      redirect: (to: import("vue-router").RouteLocation) => ({
        path: "/workspace/overview",
        query: { ...to.query, view },
        hash: to.hash,
      }),
    })),
    ...["recovery", "reviews"].map((panel) => ({
      path: `/workspace/${panel}`,
      redirect: (to: import("vue-router").RouteLocation) => ({
        path: "/workspace/training",
        query: { ...to.query, panel },
        hash: to.hash,
      }),
    })),
    {
      path: "/workspace/topics",
      redirect: (to) => ({
        path: "/workspace/training",
        query: { ...to.query, panel: "topics" },
        hash: to.hash,
      }),
    },
    { path: "/workspace/:section?", component: Workspace },
    { path: "/:pathMatch(.*)*", redirect: "/" },
  ],
});
