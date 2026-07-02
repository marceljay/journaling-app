<script lang="ts">
  import { flush, getVault, init, isEncrypted, isUnlocked, lock, type InitStatus } from "./state";
  import { hasSessionPin } from "./crypto/pin";
  import { entryHash, listHash, newHash, parseRoute, settingsHash, statsHash, type Route } from "./router";
  import { stateVersion } from "./lib/store.svelte";

  import TopBar from "./components/TopBar.svelte";
  import Onboarding from "./views/Onboarding.svelte";
  import Lock from "./views/Lock.svelte";
  import List from "./views/List.svelte";
  import Editor from "./views/Editor.svelte";
  import Settings from "./views/Settings.svelte";
  import Stats from "./views/Stats.svelte";

  let status = $state<InitStatus>("empty");
  let route = $state<Route>(parseRoute(location.hash));
  const routeKey = $derived.by(() => {
    const r = route; // snapshot so TS can narrow the discriminated union below
    return r.name === "editor" ? `editor:${r.entryId ?? "new"}` : r.name;
  });

  const showLock = $derived.by(() => {
    stateVersion();
    return status === "locked" && !isUnlocked();
  });

  const currentEntry = $derived.by(() => {
    stateVersion();
    const r = route;
    if (r.name !== "editor") return null;
    if (!r.entryId) return null;
    return getVault().entries.find((e) => e.id === r.entryId) ?? null;
  });

  // A stale/deep link to a missing entry falls back to the list.
  $effect(() => {
    const r = route;
    if (r.name === "editor" && r.entryId && !currentEntry) go(listHash);
  });

  /** Navigate to a hash (adds a history entry so Back/Forward work). */
  function go(hash: string): void {
    if (location.hash !== hash) location.hash = hash;
    else route = parseRoute(hash);
  }
  /** Pop the history stack; fall back to the list if there's nowhere to go. */
  function goBack(): void {
    if (history.length > 1) history.back();
    else go(listHash);
  }

  function handleOnboardingDone(): void {
    status = "ready";
    history.replaceState(null, "", listHash); // normalize any deep-link hash
    route = parseRoute(listHash);
  }

  // Browser Back/Forward (and the Android/gesture back button) change the hash.
  $effect(() => {
    const onHashChange = () => {
      route = parseRoute(location.hash);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  });

  // --- Soft-lock: drop the key after inactivity so the PIN/password is needed again.
  const IDLE_MS = 5 * 60 * 1000;
  let idleTimer: ReturnType<typeof setTimeout> | null = null;

  function softLock(): void {
    if (!isEncrypted() || !isUnlocked()) return;
    void flush();
    lock();
    status = "locked";
  }
  function resetIdle(): void {
    if (idleTimer) clearTimeout(idleTimer);
    // Only worth re-locking when there's a faster way back in than the full password.
    if (isEncrypted() && hasSessionPin()) {
      idleTimer = setTimeout(softLock, IDLE_MS);
    }
  }

  $effect(() => {
    const onActivity = () => {
      if (document.visibilityState === "visible") resetIdle();
    };
    for (const ev of ["pointerdown", "keydown", "visibilitychange"]) {
      window.addEventListener(ev, onActivity);
    }
    const onPageHide = () => {
      void flush();
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      for (const ev of ["pointerdown", "keydown", "visibilitychange"]) {
        window.removeEventListener(ev, onActivity);
      }
      window.removeEventListener("pagehide", onPageHide);
    };
  });

  $effect(() => {
    (async () => {
      status = await init();
      resetIdle();
    })();
  });
</script>

{#if status === "empty"}
  <Onboarding onDone={handleOnboardingDone} />
{:else if showLock}
  <Lock onUnlocked={() => {}} />
{:else}
  {#key routeKey}
    {#if route.name === "list"}
      <TopBar title="Journal" onStats={() => go(statsHash)} onSettings={() => go(settingsHash)} />
      <List onOpen={(e) => go(entryHash(e.id))} onNew={() => go(newHash)} />
    {:else if route.name === "editor"}
      <TopBar
        title={currentEntry ? "Edit entry" : "New entry"}
        onBack={goBack}
        onStats={() => go(statsHash)}
        onSettings={() => go(settingsHash)}
      />
      <Editor existing={currentEntry} onLeave={goBack} />
    {:else if route.name === "settings"}
      <TopBar
        title="Settings"
        onBack={goBack}
        active="settings"
        onStats={() => go(statsHash)}
        onSettings={() => go(settingsHash)}
      />
      <Settings />
    {:else if route.name === "stats"}
      <TopBar
        title="Statistics"
        onBack={goBack}
        active="stats"
        onStats={() => go(statsHash)}
        onSettings={() => go(settingsHash)}
      />
      <Stats />
    {/if}
  {/key}
{/if}
