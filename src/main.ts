import { createApp } from "vue";
import { createPinia } from "pinia";
import router from "./router";
import App from "./App.vue";
import "./assets/tokens.css";
import "./assets/style.css";
import "./assets/studio-theme.css";
import "./assets/workspace-night.css";
createApp(App).use(createPinia()).use(router).mount("#app");
