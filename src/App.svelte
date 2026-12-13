<script lang="ts">
  import {
    flush,
    getPersistError,
    getPersistState,
    getDateLocale,
    getJournalName,
    getTimezone,
    getVault,
    init,
    isEncrypted,
    isUnlocked,
    lock,
    setEncryption,
    wipeAll,
    type InitStatus,
  } from "./state";
  import { hasSessionPin } from "./crypto/pin";
  import { hasBiometricUnlock } from "./crypto/biometric";
  import { resolveTimeZone } from "./lib/datetime";
  import { entryHash, listHash, newHash, newOnDayHash, parseRoute, settingsHash, statsHash, trendHash, type Route } from "./router";
  import { stateVersion } from "./lib/store.svelte";
  import { tick } from "svelte";

  import TopBar from "./components/TopBar.svelte";
  import ConfirmDialog from "./components/ConfirmDialog.svelte";
  import PromptDialog from "./components/PromptDialog.svelte";
  import Onboarding from "./views/Onboarding.svelte";
  import Lock from "./views/Lock.svelte";
  import { applyUpdate, pwaUpdate } from "./lib/pwa/update.svelte";
  import List from "./views/List.svelte";
  import Editor from "./views/Editor.svelte";
  // Settings, Stats and TrendDetail load on first visit, keeping the
  // initial bundle under Vite's chunk-size limit. The service worker
  // precaches every chunk, so this still works offline.
  const loadSettings = () => import("./views/Settings.svelte");
  const loadStats = () => import("./views/Stats.svelte");
  const loadTrendDetail = () => import("./views/TrendDetail.svelte");

  // `null` = still booting (checking IndexedDB) -- deliberately distinct from
  // "empty" so the onboarding/new-password flow can never render before we
  // actually know whether a vault already exists on this device.
  let status = $state<InitStatus | null>(null);
  let bootError = $state<string | null>(null);
  let showWipeConfirm = $state(false);
  let route = $state<Route>(parseRoute(location.hash));
  const routeKey = $derived.by(() => {
    const r = route; // snapshot so TS can narrow the discriminated union below
    if (r.name === "editor") return `editor:${r.entryId ?? `new:${r.day ?? ""}`}`;
    // Keyed by metric so switching charts from the URL remounts the page.
    if (r.name === "trend") return `trend:${r.metric}`;
    return r.name;
  });

  const showLock = $derived.by(() => {
    stateVersion();
    return status === "locked" && !isUnlocked();
  });

  const journalTitle = $derived.by(() => {
    stateVersion();
    return getJournalName() || "Journal";
  });

  // Today's date, shown under the wordmark on the list. Cutoff-agnostic — this
  // is the actual calendar day, an almanac header, not a journal-day label.
  const todayAlmanac = $derived.by(() => {
    stateVersion();
    return new Date()
      .toLocaleDateString(getDateLocale(), {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: resolveTimeZone(getTimezone()),
      })
      .toUpperCase();
  });

  const currentEntry = $derived.by(() => {
    stateVersion();
    const r = route;
    if (r.name !== "editor" || !r.entryId) return null;
    // The vault may not be loaded yet (still booting, or locked). getVault()
    // throws while locked, and a null result here would bounce a valid deep
    // link to the list (see the effect below) -- so wait until it's readable.
    // Reading `status` keeps this reactive to boot completing.
    if (status === null || !isUnlocked()) return null;
    return getVault().entries.find((e) => e.id === r.entryId) ?? null;
  });

  // A stale/deep link to a *genuinely* missing entry falls back to the list --
  // but only once the vault is actually loaded, otherwise we'd redirect every
  // direct #/entry/:id link before the user has even unlocked. stateVersion()
  // re-runs this after unlock (emit bumps it); `status` covers plain boot.
  $effect(() => {
    stateVersion();
    const r = route;
    if (status === null || !isUnlocked()) return;
    if (r.name === "editor" && r.entryId && !currentEntry) go(listHash);
  });

  /** Navigate to a hash (adds a history entry so Back/Forward work). */
  function go(hash: string): void {
    if (location.hash !== hash) location.hash = hash;
    else route = parseRoute(hash);
  }

  // Back is deterministic, not a history replay: it returns to the page the
  // subpage was opened from, or to the list. `toolbarOrigin` remembers where
  // the user entered the Stats/Settings area (the list or an entry); hopping
  // between Stats and Settings keeps it, so Back skips the hops. It resets on
  // reload/deep link, where the list is the only sensible target.
  let toolbarOrigin: string | null = null;

  /** Open Stats/Settings. Hops between them replace the history entry, so the
   *  browser/gesture Back also skips them and agrees with the Back button. */
  function goToolbar(hash: string): void {
    const from = route.name;
    // Remember where Stats/Settings was opened from. A new/unsaved entry (#/new)
    // is transient: returning to it would spawn a fresh blank entry, so an
    // existing entry returns to itself and everything else falls back to the list.
    if (from === "list" || from === "editor")
      toolbarOrigin = route.name === "editor" && route.entryId ? location.hash : listHash;
    if (from === "stats" || from === "settings" || from === "trend") location.replace(hash);
    else go(hash);
  }

  /** The Back button: editor -> list; a trend chart -> the Stats page it was
   *  expanded from; stats/settings -> where they were entered from. */
  function goBack(): void {
    if (route.name === "editor") return go(listHash);
    if (route.name === "trend") return go(statsHash);
    go(toolbarOrigin ?? listHash);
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
    // A failed flush is surfaced via persistState (see below), not here.
    flush().catch(() => {});
    lock();
    status = "locked";
  }

  // Manual lock from the top bar. An encrypted journal locks at once. An
  // unencrypted one has nothing to lock with, so the button first asks for a
  // password, turns encryption on with it, and then locks.
  let showLockPassword = $state(false);
  let lockPasswordError = $state("");
  function lockNow(): void {
    if (isEncrypted()) {
      softLock();
      return;
    }
    lockPasswordError = "";
    showLockPassword = true;
  }
  async function encryptAndLock(pw: string): Promise<void> {
    if (pw.length < 6) {
      lockPasswordError = "Password must be at least 6 characters.";
      showLockPassword = true;
      return;
    }
    try {
      await setEncryption(true, pw);
    } catch (e) {
      lockPasswordError = `Couldn’t turn on encryption${e instanceof Error ? ` (${e.message})` : ""}.`;
      showLockPassword = true;
      return;
    }
    softLock();
  }

  // --- Persist failures: autosave has no submit button, so a write that fails
  // silently would be data loss. state.ts records the outcome of every write;
  // this is the one place it is shown.
  const persistFailed = $derived.by(() => {
    stateVersion();
    return getPersistState() === "failed";
  });
  const persistError = $derived.by(() => {
    stateVersion();
    return getPersistError();
  });

  // --- Focus after unlock. The view under the lock screen is unmounted while
  // locked (see the template), so the element that had focus no longer exists;
  // the next best landing is the page title, which every main route renders.
  let unlockNotice = $state("");
  async function onUnlocked(): Promise<void> {
    unlockNotice = "Unlocked";
    await tick();
    document.querySelector<HTMLElement>("#app [data-focus-target]")?.focus();
  }
  function resetIdle(): void {
    if (idleTimer) clearTimeout(idleTimer);
    // Only worth re-locking when there's a faster way back in than the full password.
    if (isEncrypted() && (hasSessionPin() || hasBiometricUnlock())) {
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
      flush().catch(() => {});
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      for (const ev of ["pointerdown", "keydown", "visibilitychange"]) {
        window.removeEventListener(ev, onActivity);
      }
      window.removeEventListener("pagehide", onPageHide);
    };
  });

  async function boot(): Promise<void> {
    bootError = null;
    try {
      status = await init();
      resetIdle();
    } catch (e) {
      // Never fall through to the onboarding/new-password flow on failure --
      // that flow can create and persist a brand-new vault, which would
      // silently overwrite whatever's actually on disk if `init()` just
      // couldn't *read* it. Surface the failure and require an explicit,
      // confirmed choice to erase before that path is reachable again.
      console.error("Failed to load the journal", e);
      bootError = e instanceof Error ? e.message : "Something went wrong loading your journal.";
    }
  }

  async function eraseAndStartOver(): Promise<void> {
    await wipeAll();
    bootError = null;
    status = "empty";
  }

  $effect(() => {
    void boot();
  });
</script>

{#if bootError}
  <div class="lock-card">
    <h1>Couldn’t load your journal</h1>
    <p class="muted mt-3.5">{bootError}</p>
    <p class="muted small mt-3.5">
      Your data on this device hasn’t been touched — this is safe to retry.
    </p>
    <button type="button" class="primary mt-3.5 w-full" onclick={boot}>Try again</button>
    <button type="button" class="danger mt-3.5 w-full" onclick={() => (showWipeConfirm = true)}>
      Erase local data &amp; start over
    </button>
  </div>
  <ConfirmDialog
    bind:open={showWipeConfirm}
    title="Erase local data?"
    description="This erases everything currently stored on this device. This cannot be undone -- only do this if you have a backup file to import, or don't need the existing data."
    confirmLabel="Erase and start over"
    danger
    onConfirm={eraseAndStartOver}
  />
{:else if status === null}
  <!-- booting: deliberately blank rather than flashing onboarding/lock -->
{:else if status === "empty"}
  <Onboarding onDone={handleOnboardingDone} />
{:else if showLock}
  <Lock {onUnlocked} />
{:else}
  {#if pwaUpdate.available}
    <div class="mt-4 flex items-center justify-between gap-3 rounded-md border border-ember-line bg-dusk px-3.5 py-2 text-[0.9rem]" role="status">
      <span>A new version is available.</span>
      <button type="button" class="primary shrink-0 !px-3 !py-1.5" onclick={() => void applyUpdate()}>Reload</button>
    </div>
  {/if}
  {#if persistFailed}
    <p class="error mt-4" role="alert">
      Couldn’t save your latest changes{persistError ? ` (${persistError})` : ""}. Edits since the last
      successful save exist only in this tab — export a backup from Settings before closing it.
    </p>
  {/if}
  <p class="sr-only" role="status">{unlockNotice}</p>
  {#key routeKey}
    {#if route.name === "list"}
      <TopBar title={journalTitle} subtitle={todayAlmanac} onStats={() => goToolbar(statsHash)} onSettings={() => goToolbar(settingsHash)}
        onLock={lockNow} />
      <List
        onOpen={(e) => go(entryHash(e.id))}
        onNew={() => go(newHash)}
        onNewOnDay={(day) => go(newOnDayHash(day))}
        onStats={() => goToolbar(statsHash)}
        onOpenTrend={(metric) => go(trendHash(metric))}
      />
    {:else if route.name === "editor"}
      <TopBar
        title={currentEntry ? "Edit entry" : "New entry"}
        onBack={goBack}
        onStats={() => goToolbar(statsHash)}
        onSettings={() => goToolbar(settingsHash)}
        onLock={lockNow}
      />
      <Editor existing={currentEntry} initialDay={route.day ?? null} onLeave={goBack} />
    {:else if route.name === "settings"}
      <TopBar
        title="Settings"
        onBack={goBack}
        active="settings"
        onStats={() => goToolbar(statsHash)}
        onSettings={() => goToolbar(settingsHash)}
        onLock={lockNow}
      />
      {#await loadSettings() then { default: Settings }}
        <Settings onJournal={() => go(listHash)} onStats={() => goToolbar(statsHash)} />
      {/await}
    {:else if route.name === "stats"}
      <TopBar
        title="Statistics"
        onBack={goBack}
        active="stats"
        onStats={() => goToolbar(statsHash)}
        onSettings={() => goToolbar(settingsHash)}
        onLock={lockNow}
      />
      {#await loadStats() then { default: Stats }}
        <Stats
          onJournal={() => go(listHash)}
          onStats={() => goToolbar(statsHash)}
          onOpenTrend={(metric) => go(trendHash(metric))}
        />
      {/await}
    {:else if route.name === "trend"}
      <TopBar
        title="Trend"
        onBack={goBack}
        active="stats"
        onStats={() => goToolbar(statsHash)}
        onSettings={() => goToolbar(settingsHash)}
        onLock={lockNow}
      />
      {#await loadTrendDetail() then { default: TrendDetail }}
        <TrendDetail metric={route.metric} onOpenEntry={(id) => go(entryHash(id))} />
      {/await}
    {/if}
  {/key}
  <PromptDialog
    bind:open={showLockPassword}
    title="Set a password to lock"
    description="This journal isn’t encrypted yet. Choose a password: the journal is encrypted with it on this device and locked, and you’ll need it to unlock. There is no way to reset it."
    label="New password"
    type="password"
    confirm
    showStrength
    errorText={lockPasswordError}
    confirmLabel="Encrypt and lock"
    onSubmit={(pw) => void encryptAndLock(pw)}
  />
{/if}
