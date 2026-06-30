import "@fontsource-variable/fraunces";
import "@fontsource-variable/hanken-grotesk";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./styles.css";
import {
  flush,
  init,
  isEncrypted,
  isUnlocked,
  lock,
  type InitStatus,
} from "./state";
import { hasSessionPin } from "./crypto/pin";
import { lockView } from "./views/lock";
import { onboardingView } from "./views/onboarding";
import { listView } from "./views/list";
import { editorView } from "./views/editor";
import { settingsView } from "./views/settings";
import { statsView } from "./views/stats";
import type { Entry } from "./models/types";

const root = document.getElementById("app")!;

type Route =
  | { name: "list" }
  | { name: "editor"; entry: Entry | null }
  | { name: "settings" }
  | { name: "stats" };

let route: Route = { name: "list" };
let status: InitStatus = "empty";

function show(node: HTMLElement): void {
  root.replaceChildren(node);
}

function renderApp(): void {
  switch (route.name) {
    case "list":
      show(listView({
        onOpen: (e) => { route = { name: "editor", entry: e }; renderApp(); },
        onNew: () => { route = { name: "editor", entry: null }; renderApp(); },
        onSettings: () => { route = { name: "settings" }; renderApp(); },
        onStats: () => { route = { name: "stats" }; renderApp(); },
      }));
      break;
    case "editor":
      show(editorView(route.entry, () => { route = { name: "list" }; renderApp(); }));
      break;
    case "settings":
      show(settingsView(() => { route = { name: "list" }; renderApp(); }));
      break;
    case "stats":
      show(statsView(() => { route = { name: "list" }; renderApp(); }));
      break;
  }
}

function render(): void {
  if (status === "empty") {
    show(onboardingView(() => { status = "ready"; route = { name: "list" }; renderApp(); }));
    return;
  }
  if (status === "locked" && !isUnlocked()) {
    show(lockView(() => { renderApp(); }));
    return;
  }
  renderApp();
}

// --- Soft-lock: drop the key after inactivity so the PIN/password is needed again.
const IDLE_MS = 5 * 60 * 1000;
let idleTimer: ReturnType<typeof setTimeout> | null = null;

function softLock(): void {
  if (!isEncrypted() || !isUnlocked()) return;
  void flush();
  lock();
  status = "locked";
  render();
}

function resetIdle(): void {
  if (idleTimer) clearTimeout(idleTimer);
  // Only worth re-locking when there's a faster way back in than the full password.
  if (isEncrypted() && hasSessionPin()) {
    idleTimer = setTimeout(softLock, IDLE_MS);
  }
}

for (const ev of ["pointerdown", "keydown", "visibilitychange"]) {
  window.addEventListener(ev, () => {
    if (document.visibilityState === "visible") resetIdle();
  });
}

window.addEventListener("pagehide", () => { void flush(); });

async function boot(): Promise<void> {
  status = await init();
  render();
  resetIdle();
}

void boot();
