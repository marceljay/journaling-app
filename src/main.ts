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
import { topBar } from "./views/topbar";
import { el } from "./ui/dom";
import { getVault } from "./state";
import {
  entryHash,
  listHash,
  newHash,
  parseRoute,
  settingsHash,
  statsHash,
} from "./router";

const root = document.getElementById("app")!;

let status: InitStatus = "empty";

function show(node: HTMLElement): void {
  root.replaceChildren(node);
}

/** Navigate to a hash (adds a history entry so Back/Forward work). */
function go(hash: string): void {
  if (location.hash !== hash) location.hash = hash;
  else render();
}

/** Pop the history stack; fall back to the list if there's nowhere to go. */
function goBack(): void {
  if (history.length > 1) history.back();
  else go(listHash);
}

function chrome(bar: HTMLElement, content: HTMLElement): void {
  show(el("div", { class: "app-shell" }, [bar, content]));
}

function renderApp(): void {
  const route = parseRoute(location.hash);
  const nav = { onStats: () => go(statsHash), onSettings: () => go(settingsHash) };

  switch (route.name) {
    case "list":
      chrome(
        topBar({ title: "Journal", ...nav }),
        listView({ onOpen: (e) => go(entryHash(e.id)), onNew: () => go(newHash) }),
      );
      break;
    case "editor": {
      const entry = route.entryId
        ? getVault().entries.find((e) => e.id === route.entryId) ?? null
        : null;
      // A stale/deep link to a missing entry falls back to the list.
      if (route.entryId && !entry) { go(listHash); return; }
      chrome(
        topBar({ title: entry ? "Edit entry" : "New entry", onBack: goBack, ...nav }),
        editorView(entry, goBack),
      );
      break;
    }
    case "settings":
      chrome(
        topBar({ title: "Settings", onBack: goBack, active: "settings", ...nav }),
        settingsView(),
      );
      break;
    case "stats":
      chrome(
        topBar({ title: "Statistics", onBack: goBack, active: "stats", ...nav }),
        statsView(),
      );
      break;
  }
}

function render(): void {
  if (status === "empty") {
    show(onboardingView(() => {
      status = "ready";
      history.replaceState(null, "", listHash); // normalize any deep-link hash
      renderApp();
    }));
    return;
  }
  if (status === "locked" && !isUnlocked()) {
    show(lockView(() => renderApp()));
    return;
  }
  renderApp();
}

// Browser Back/Forward (and the Android/gesture back button) change the hash.
window.addEventListener("hashchange", render);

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
