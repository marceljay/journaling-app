import { mount } from "svelte";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/hanken-grotesk";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./app.css";
import { initTheme } from "./lib/theme";
import App from "./App.svelte";
import { registerSW } from "virtual:pwa-register";
import { checkForUpdate, markReady, setRegistration, setUpdater } from "./lib/pwa/update.svelte";
import { flush } from "./state";

initTheme();

// Service worker: a new version is downloaded in the background and then
// waits; the user applies it from the "new version" bar (see App.svelte)
// rather than having the page reload under them mid-entry. The browser only
// checks for one on navigation, and a home-screen app resumed from the
// background never navigates, so also check on every return to the
// foreground and hourly while open.
const UPDATE_CHECK_MS = 60 * 60 * 1000;
const updateSW = registerSW({
  onNeedRefresh() {
    markReady();
  },
  onRegisteredSW(_url, reg) {
    if (!reg) return;
    setRegistration(reg);
    const check = () => {
      if (navigator.onLine) void checkForUpdate();
    };
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") check();
    });
    setInterval(check, UPDATE_CHECK_MS);
  },
});
setUpdater(async () => {
  await flush().catch(() => {});
  await updateSW(true);
});

const app = mount(App, {
  target: document.getElementById("app")!,
});

export default app;
