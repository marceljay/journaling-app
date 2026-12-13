<script lang="ts">
  import {
    changePassword,
    getDateLocale,
    getDayCutoff,
    getJournalName,
    getMasterKey,
    getTimezone,
    getVault,
    setDayCutoff,
    getSickThreshold,
    setSickThreshold,
    setJournalName,
    importVault,
    isAutosave,
    isEncrypted,
    isUse24Hour,
    setAutosave,
    setDateLocale,
    setEncryption,
    setTimezone,
    setUse24Hour,
    wipeAll,
  } from "../state";
  import { decryptImport, exportVault, pickImportFile, SchemaTooNewError } from "../sync/file";
  import { WrongPasswordError } from "../crypto/envelope";
  import { clearSessionPin, hasSessionPin, setSessionPin } from "../crypto/pin";
  import {
    biometricAvailable,
    clearBiometricUnlock,
    BiometricConfirmRequiredError,
    enableBiometricUnlock,
    finishBiometricSetup,
    hasBiometricUnlock,
  } from "../crypto/biometric";
  import { stateVersion } from "../lib/store.svelte";
  import { getThemeMode, setThemeMode, THEME_MODES, type ThemeMode } from "../lib/theme";
  import { DATE_LOCALE_EUROPEAN, DATE_LOCALE_US, timezoneOptions, zoneNowLabel } from "../lib/datetime";
  import { CATEGORIES, type CategoryId, type Vault } from "../models/types";
  import PromptDialog from "../components/PromptDialog.svelte";
  import ConfirmDialog from "../components/ConfirmDialog.svelte";
  import ImportMergeDialog from "../components/ImportMergeDialog.svelte";
  import ChecklistEditor from "../components/ChecklistEditor.svelte";
  import TimeInput from "../components/TimeInput.svelte";
  import Toggle from "../components/Toggle.svelte";
  import InfoTip from "../components/InfoTip.svelte";
  import PageNav from "../components/PageNav.svelte";
  import { buildDate, buildTime, commitShort, commitUrl, dirty, repoUrl } from "../lib/build-info";
  import { applyUpdate, checkForUpdate, pwaUpdate } from "../lib/pwa/update.svelte";

  const UPDATE_TEXT: Record<typeof pwaUpdate.check, string> = {
    idle: "Checks when you open the app",
    checking: "Checking…",
    current: "Up to date",
    ready: "Update ready",
    offline: "Offline — try again online",
    unsupported: "Not installed as an app here",
    failed: "Couldn’t reach the server",
  };
  import { canDownloadPacked, downloadPackedApp } from "../sync/packed";

  interface Props {
    onJournal: () => void;
    onStats: () => void;
  }
  let { onJournal, onStats }: Props = $props();

  // In-page search: filter which setting groups show by keyword, using the same
  // collapsible search as the list — scoped to this page.
  let query = $state("");
  const q = $derived(query.trim().toLowerCase());
  const SEC = {
    journal: "journal name lock screen backup",
    appearance: "appearance theme night day system",
    editing: "editing autosave save manual",
    statistics: "statistics stats sick days health threshold",
    checklist: "checklist questions categories habits",
    datetime: "date time 24-hour clock format timezone european us day cutoff new day starts",
    encryption: "encryption encrypt password pin session security",
    backup: "backup transfer export import file",
    offline: "offline copy download html single file portable usb no server standalone",
    danger: "danger zone erase delete wipe reset",
    about: "updates update version reload about build version commit source code github repository",
  };
  const show = (kw: string) => q === "" || kw.includes(q);
  // Sections that can't render in this build don't count as matches, or a search
  // for "usb" would suppress the "nothing matched" line and show nothing.
  const searchable = Object.entries(SEC)
    .filter(([id]) => id !== "offline" || canDownloadPacked)
    .map(([, kw]) => kw);
  const anyMatch = $derived(q === "" || searchable.some((k) => k.includes(q)));

  const encrypted = $derived.by(() => {
    stateVersion();
    return isEncrypted();
  });
  const autosave = $derived.by(() => {
    stateVersion();
    return isAutosave();
  });
  const use24Hour = $derived.by(() => {
    stateVersion();
    return isUse24Hour();
  });
  const timezone = $derived.by(() => {
    stateVersion();
    return getTimezone();
  });
  const dateEuropean = $derived.by(() => {
    stateVersion();
    return getDateLocale() !== DATE_LOCALE_US;
  });
  const tzOptions = timezoneOptions();

  // Ticks once a minute so the "current time" next to the timezone picker stays live.
  let clockTick = $state(0);
  $effect(() => {
    const id = setInterval(() => clockTick++, 60_000);
    return () => clearInterval(id);
  });
  const zoneClock = $derived.by(() => {
    clockTick;
    return zoneNowLabel(timezone, use24Hour);
  });
  // The session PIN lives in sessionStorage, written by crypto/pin.ts WITHOUT
  // going through state.ts's emit() — so stateVersion() alone never re-reads it.
  // `pinTick` is bumped by the set/remove handlers to force this re-evaluation;
  // stateVersion() still covers the paths that do emit (changePassword, disabling
  // encryption, both of which clear the PIN).
  let pinTick = $state(0);
  const pinSet = $derived.by(() => {
    stateVersion();
    pinTick;
    return hasSessionPin();
  });

  let questionCategory = $state<CategoryId>("sleep");

  let themeMode = $state<ThemeMode>(getThemeMode());
  function pickTheme(mode: ThemeMode) {
    themeMode = mode;
    setThemeMode(mode);
  }

  // Sick-day threshold on the same 0–10 scale as the Health slider; decimals
  // allowed, with a comma or a dot.
  const fmtScore = (n: number) => String(Math.round(n * 10) / 10);
  let sickText = $state(fmtScore(getSickThreshold()));
  const sickPct = $derived(Math.round(Number(sickText) * 10));
  function onSickThreshold(e: Event): void {
    const input = e.currentTarget as HTMLInputElement;
    const text = input.value.trim().replace(",", ".");
    const n = Number(text);
    // Write the field back directly: when the state value is unchanged,
    // Svelte would leave the typed text in place.
    if (text === "" || !Number.isFinite(n) || n < 0 || n > 10) {
      input.value = sickText = fmtScore(getSickThreshold()); // reject, show the stored value again
      return;
    }
    const rounded = Math.round(n * 10) / 10;
    input.value = sickText = fmtScore(rounded);
    void setSickThreshold(rounded);
    flash(`Days averaging Health below ${fmtScore(rounded)} now count as sick days.`);
  }

  // Day cutoff: bound to the TimeInput, persisted whenever it lands on a new
  // valid value (segment edits update the binding directly; there's no
  // change event to hook instead).
  let dayCutoff = $state(getDayCutoff());
  $effect(() => {
    const v = dayCutoff;
    if (v && v !== getDayCutoff()) {
      void setDayCutoff(v);
      flash(`Entries before ${v} now count for the previous day.`);
    }
  });

  let journalName = $state(getJournalName());
  async function renameJournal() {
    if (journalName.trim() === getJournalName()) return;
    await setJournalName(journalName);
    journalName = getJournalName();
    flash(journalName ? `Journal renamed to “${journalName}”.` : "Journal name removed.");
  }

  let status = $state("");
  let statusOk = $state(true);
  function flash(msg: string, isError = false) {
    status = msg;
    statusOk = !isError;
  }

  // --- Dialog open state, one per prompt/confirm ---
  let showDisableEncryption = $state(false);
  let showEnableEncryption = $state(false);
  let showChangePassword = $state(false);
  let showSetPin = $state(false);
  let showImportPassword = $state(false);
  let showWipeAll = $state(false);
  let pendingImportEnvelope: Awaited<ReturnType<typeof pickImportFile>> = null;
  let importPasswordError = $state("");
  let importSourceName = $state("");

  async function toggleEncryption() {
    if (encrypted) showDisableEncryption = true;
    else showEnableEncryption = true;
  }
  async function disableEncryption() {
    await setEncryption(false);
    flash("Encryption disabled.");
  }
  async function enableEncryption(pw: string) {
    if (pw.length < 6) return flash("Password must be at least 6 characters.", true);
    await setEncryption(true, pw);
    flash("Encryption enabled.");
  }
  async function submitChangePassword(pw: string) {
    if (pw.length < 6) return flash("Password must be at least 6 characters.", true);
    await changePassword(pw);
    flash("Password changed. Session PIN and biometric unlock cleared.");
  }
  function removeSessionPin() {
    clearSessionPin();
    pinTick++;
    flash("Session PIN removed.");
  }
  function toggleSessionPin() {
    if (pinSet) removeSessionPin();
    else showSetPin = true;
  }
  async function submitSetPin(pin: string) {
    const key = getMasterKey();
    if (!key) return flash("Unlock first.", true);
    if (!/^\d{4,}$/.test(pin)) return flash("PIN must be at least 4 digits.", true);
    await setSessionPin(key, pin);
    pinTick++;
    flash("Session PIN set. It lasts until you fully close the app.");
  }
  // Biometric unlock: stored in localStorage by crypto/biometric.ts without an
  // emit(), so bioTick forces re-reads like pinTick does for the PIN.
  const bioSupported = biometricAvailable();
  let bioTick = $state(0);
  let bioBusy = $state(false);
  const bioSet = $derived.by(() => {
    stateVersion();
    bioTick;
    return hasBiometricUnlock();
  });
  // Set when iOS created the passkey but needs a fresh tap to read its secret.
  let bioConfirm = $state(false);
  async function toggleBiometric() {
    if (bioSet || bioConfirm) {
      clearBiometricUnlock();
      bioConfirm = false;
      bioTick++;
      flash("Passkey unlock turned off. The passkey itself stays in your password manager; you can delete it there.");
      return;
    }
    const key = getMasterKey();
    if (!key) return flash("Unlock first.", true);
    bioBusy = true;
    try {
      await enableBiometricUnlock(key, getJournalName() || "Journal");
      flash("Passkey unlock is on.");
    } catch (e) {
      if (e instanceof BiometricConfirmRequiredError) {
        bioConfirm = true;
        return;
      }
      const cancelled = e instanceof DOMException && e.name === "NotAllowedError";
      if (!cancelled) flash(e instanceof Error ? e.message : "Couldn’t turn on passkey unlock.", true);
    } finally {
      bioBusy = false;
      bioTick++;
    }
  }
  async function confirmBiometric() {
    bioBusy = true;
    try {
      await finishBiometricSetup();
      bioConfirm = false;
      flash("Passkey unlock is on.");
    } catch (e) {
      const cancelled = e instanceof DOMException && e.name === "NotAllowedError";
      if (!cancelled) {
        bioConfirm = false;
        clearBiometricUnlock();
        flash(e instanceof Error ? e.message : "Couldn’t turn on passkey unlock.", true);
      }
    } finally {
      bioBusy = false;
      bioTick++;
    }
  }
  // Decrypted backup waiting on the merge dialog, plus the password that
  // decrypted it (null for unencrypted backups) so the user may adopt it.
  let pendingMergeVault: Vault | null = null;
  let pendingBackupPassword = $state<string | null>(null);
  let showMergeDialog = $state(false);
  let mergePreview = $state({ added: 0, updated: 0 });

  function openMergeDialog(incoming: Vault, backupPassword: string | null) {
    const ids = new Set(getVault().entries.map((e) => e.id));
    let added = 0;
    let updated = 0;
    for (const e of incoming.entries) ids.has(e.id) ? updated++ : added++;
    mergePreview = { added, updated };
    pendingMergeVault = incoming;
    pendingBackupPassword = backupPassword;
    showMergeDialog = true;
  }

  async function startImport() {
    try {
      const env = await pickImportFile();
      if (!env) return;
      importSourceName = env.name ?? "";
      if (env.encrypted) {
        pendingImportEnvelope = env;
        importPasswordError = "";
        showImportPassword = true;
        return;
      }
      openMergeDialog(await decryptImport(env, ""), null);
    } catch (e) {
      flash(e instanceof SchemaTooNewError ? e.message : "Import failed.", true);
    }
  }
  async function submitImportPassword(pw: string) {
    if (!pendingImportEnvelope) return;
    try {
      const vault = await decryptImport(pendingImportEnvelope, pw);
      pendingImportEnvelope = null;
      openMergeDialog(vault, pw);
    } catch (e) {
      if (e instanceof WrongPasswordError) {
        // Keep the picked file and re-prompt instead of making the user
        // select it again.
        importPasswordError = "Incorrect password — try again.";
        showImportPassword = true;
        return;
      }
      pendingImportEnvelope = null;
      flash("Import failed.", true);
    }
  }
  async function confirmMerge(passwordChoice: "keep" | "backup" | "new", newPassword?: string) {
    if (!pendingMergeVault) return;
    const { added, updated } = importVault(pendingMergeVault);
    pendingMergeVault = null;
    const pw = passwordChoice === "backup" ? pendingBackupPassword : passwordChoice === "new" ? newPassword : null;
    pendingBackupPassword = null;
    let msg = `Imported ${added} new, ${updated} updated entr${added + updated === 1 ? "y" : "ies"}.`;
    if (pw) {
      const hadPin = hasSessionPin();
      await changePassword(pw);
      msg += hadPin ? " Password changed; session PIN cleared." : " Password changed.";
    }
    flash(msg);
  }
  async function toggleAutosave() {
    await setAutosave(!autosave);
    flash(autosave ? "Autosave off — use the Save button." : "Autosave on.");
  }
  async function toggleUse24Hour() {
    await setUse24Hour(!use24Hour);
    flash(use24Hour ? "Switched to 12-hour time." : "Switched to 24-hour time.");
  }
  async function onTimezoneChange(e: Event) {
    await setTimezone((e.currentTarget as HTMLSelectElement).value);
    flash("Timezone updated.");
  }
  async function toggleDateFormat() {
    await setDateLocale(dateEuropean ? DATE_LOCALE_US : DATE_LOCALE_EUROPEAN);
    flash(dateEuropean ? "Switched to US dates (MM/DD/YYYY)." : "Switched to European dates (DD/MM/YYYY).");
  }
  let savingPacked = $state(false);
  async function saveOfflineCopy() {
    savingPacked = true;
    flash("Preparing the offline copy…");
    try {
      await downloadPackedApp();
      flash("Offline copy saved — open the file in any browser.");
    } catch (e) {
      flash(e instanceof Error ? e.message : "Couldn't save the offline copy.", true);
    } finally {
      savingPacked = false;
    }
  }
  async function eraseAll() {
    await wipeAll();
    location.reload();
  }
</script>

<div>
  <PageNav {onJournal} {onStats} bind:query placeholder="Search settings…" label="Search settings" />

  <!-- One element, role switched per message: errors interrupt, confirmations wait. -->
  <p class="status" class:ok={statusOk} class:error={!statusOk} role={statusOk ? "status" : "alert"}>{status}</p>

  <fieldset class="settings-section" class:hidden={!show(SEC.journal)}>
    <legend>Journal</legend>
    <div class="setting-row">
      <span class="setting-label">
        <label for="journal-name">Name</label>
        <InfoTip label="About the journal name">
          Shown on the lock screen and in backup files, so you can tell journals apart. Stored unencrypted — don't put
          anything sensitive here.
        </InfoTip>
      </span>
      <input
        id="journal-name"
        type="text"
        placeholder="Journal"
        class="mt-0 w-full max-w-[200px] px-3 py-1.5 text-[0.9rem]"
        bind:value={journalName}
        onchange={renameJournal}
      />
    </div>
  </fieldset>

  <fieldset class="settings-section" class:hidden={!show(SEC.appearance)}>
    <legend>Appearance</legend>
    <div class="setting-row">
      <span class="setting-label">
        Theme
        <InfoTip label="About themes">
          Night is the classic dusk look; Day is the same logbook on paper. System follows your device.
        </InfoTip>
      </span>
      <div class="seg" role="group" aria-label="Theme">
        {#each THEME_MODES as m (m.id)}
          <button
            type="button"
            class="seg-item aria-pressed:bg-ember-dim aria-pressed:font-semibold aria-pressed:text-ember-2"
            aria-pressed={themeMode === m.id}
            onclick={() => pickTheme(m.id)}
          >
            {m.label}
          </button>
        {/each}
      </div>
    </div>
  </fieldset>

  <fieldset class="settings-section" class:hidden={!show(SEC.editing)}>
    <legend>Editing</legend>
    <div class="setting-row">
      <span class="setting-label">
        Autosave
        <InfoTip label="About autosave">
          <span class="block"><b class="font-semibold text-ivory">On</b> — entries save automatically as you type.</span>
          <span class="mt-1 block"><b class="font-semibold text-ivory">Off</b> — kept only when you tap the Save button.</span>
        </InfoTip>
      </span>
      <Toggle checked={autosave} onchange={toggleAutosave} label="Autosave" />
    </div>
  </fieldset>

  <fieldset class="settings-section" class:hidden={!show(SEC.statistics)}>
    <legend>Statistics</legend>
    <div class="setting-row">
      <span class="setting-label">
        <label for="sick-threshold">Sick day below</label>
        <InfoTip label="About sick days">
          A day counts as a sick day when the average of its Health scores is below this value on the 0–10 Health scale —
          decimals are fine, e.g. 7.5. The default 9 means below 90%. Statistics shows the count per year.
        </InfoTip>
      </span>
      <span class="inline-flex items-center gap-1.5">
        <input
          id="sick-threshold"
          type="text"
          inputmode="decimal"
          autocomplete="off"
          class="!my-0 w-20 !py-1.5 text-right"
          value={sickText}
          onchange={onSickThreshold}
        />
        <span class="text-muted">of 10 ({sickPct}%)</span>
      </span>
    </div>
  </fieldset>

  <fieldset class="settings-section" class:hidden={!show(SEC.checklist)}>
    <legend>
      Checklist questions
      <InfoTip label="About checklist questions">
        Your own yes/no questions for each category. They appear under that category when you write an entry; answers
        feed the stats and habit correlations. Renaming a question keeps its answer history.
      </InfoTip>
    </legend>
    <div class="seg" role="group" aria-label="Question category">
      {#each CATEGORIES as cat (cat.id)}
        <button
          type="button"
          class="seg-item aria-pressed:bg-ember-dim aria-pressed:font-semibold aria-pressed:text-ember-2"
          aria-pressed={questionCategory === cat.id}
          onclick={() => (questionCategory = cat.id)}
        >
          {cat.label}
        </button>
      {/each}
    </div>
    {#key questionCategory}
      <ChecklistEditor category={questionCategory} />
    {/key}
  </fieldset>

  <fieldset class="settings-section" class:hidden={!show(SEC.datetime)}>
    <legend>Date &amp; time</legend>
    <div class="setting-row">
      <span class="setting-label">
        24-hour time
        <InfoTip label="About the time format">
          <span class="block"><b class="font-semibold text-ivory">On</b> — 24-hour (14:30).</span>
          <span class="mt-1 block"><b class="font-semibold text-ivory">Off</b> — 12-hour (2:30 PM).</span>
        </InfoTip>
      </span>
      <Toggle checked={use24Hour} onchange={toggleUse24Hour} label="24-hour time" />
    </div>
    <div class="setting-row">
      <span class="setting-label">
        European date format (DD/MM/YYYY)
        <InfoTip label="About the date order">
          <span class="block"><b class="font-semibold text-ivory">On</b> — day first (DD/MM/YYYY).</span>
          <span class="mt-1 block"><b class="font-semibold text-ivory">Off</b> — US order (MM/DD/YYYY).</span>
        </InfoTip>
      </span>
      <Toggle checked={dateEuropean} onchange={toggleDateFormat} label="European dates" />
    </div>
    <div class="setting-row">
      <span class="setting-label">
        New day starts at
        <InfoTip label="About the day cutoff">
          An entry you start before this time is dated the previous day — a past-midnight write-up still counts for the
          day it describes.
        </InfoTip>
      </span>
      <TimeInput bind:time={dayCutoff} {use24Hour} locale={getDateLocale()} compact />
    </div>
    <div class="setting-row">
      <span class="setting-label"><label for="timezone-select">Timezone</label></span>
      <div class="flex min-w-0 items-center gap-2">
        <span class="muted small !m-0 shrink-0">{zoneClock}</span>
        <select id="timezone-select" class="mt-0 w-auto max-w-[200px] py-1.5 pl-2.5 pr-8 text-base" value={timezone} onchange={onTimezoneChange}>
          <option value="auto">Automatic (device)</option>
          {#each tzOptions as tz (tz)}
            <option value={tz}>{tz}</option>
          {/each}
        </select>
      </div>
    </div>
  </fieldset>

  <fieldset class="settings-section" class:hidden={!show(SEC.encryption)}>
    <legend>Encryption</legend>
    <div class="setting-row">
      <span class="setting-label">
        Encrypt this journal
        <InfoTip label="About encryption">
          <span class="block"><b class="font-semibold text-ivory">On</b> — encrypted at rest and on export.</span>
          <span class="mt-1 block"><b class="font-semibold text-ivory">Off</b> — stored unencrypted on this device.</span>
        </InfoTip>
      </span>
      <Toggle checked={encrypted} onchange={toggleEncryption} label="Encrypt this journal" />
    </div>
    {#if encrypted}
      <div class="setting-row">
        <span class="setting-label">
          Session PIN
          <InfoTip label="About the session PIN">
            A short digit PIN for quick unlock. It lasts until you fully close the app.
          </InfoTip>
        </span>
        <Toggle checked={pinSet} onchange={toggleSessionPin} label="Session PIN" />
      </div>
      {#if bioSupported}
        <div class="setting-row">
          <span class="setting-label">
            Passkey unlock
            <InfoTip label="About passkey unlock">
              Unlock with a passkey instead of typing your password: Face ID / Touch ID on this device, or a
              password manager that supports passkey encryption (PRF), such as iCloud Keychain, Google Password
              Manager, 1Password or Bitwarden. Keeps working after the app is closed. Changing your password turns it off.
            </InfoTip>
          </span>
          <Toggle checked={bioSet || bioConfirm} disabled={bioBusy} onchange={toggleBiometric} label="Passkey unlock" />
        </div>
        {#if bioConfirm}
          <div class="setting-row">
            <span class="setting-label text-muted">One more passkey check finishes setup.</span>
            <button class="primary !my-0 !px-3 !py-1.5 text-[0.9rem]" disabled={bioBusy} onclick={confirmBiometric}
              >Confirm passkey</button
            >
          </div>
        {/if}
      {/if}
      <div class="setting-row">
        <span class="setting-label">Password</span>
        <button class="secondary !my-0 !px-3 !py-1.5 text-[0.9rem]" onclick={() => (showChangePassword = true)}
          >Change password</button
        >
      </div>
    {/if}
  </fieldset>

  <fieldset class="settings-section" class:hidden={!show(SEC.backup)}>
    <legend>
      Backup &amp; transfer
      <InfoTip label="About backup & transfer">
        Export a single file you can save to iCloud, Dropbox or Files. The file is encrypted if encryption is on.
        Importing merges into this journal — entries are matched by their unique id, nothing is deleted.
      </InfoTip>
    </legend>
    <button class="primary" onclick={() => void exportVault()}>Export…</button>
    <button class="secondary" onclick={startImport}>Import…</button>
  </fieldset>

  {#if canDownloadPacked}
    <fieldset class="settings-section" class:hidden={!show(SEC.offline)}>
      <legend>
        Offline copy
        <InfoTip label="About the offline copy">
          Saves this whole app as one HTML file — open it from your disk, a USB stick or a synced folder and it runs
          with no server and no internet. The file holds the app only, <b class="font-semibold text-ivory">not your
            entries</b>: a copy starts empty, so use Export here and Import there to carry your journal across.
        </InfoTip>
      </legend>
      <button class="primary" disabled={savingPacked} onclick={() => void saveOfflineCopy()}>
        {savingPacked ? "Saving…" : "Save offline copy…"}
      </button>
    </fieldset>
  {/if}

  <fieldset class="settings-section" class:hidden={!show(SEC.danger)}>
    <legend>Danger zone</legend>
    <button class="danger" onclick={() => (showWipeAll = true)}>Erase all data</button>
  </fieldset>

  <fieldset class="settings-section" class:hidden={!show(SEC.about)}>
    <legend>
      About
      <InfoTip label="About this build">
        The commit this copy of the app was built from — worth quoting if you report a problem, since it pins down
        exactly which code you were running. The source is public.
      </InfoTip>
    </legend>
    <div class="setting-row">
      <span class="setting-label">Build</span>
      <span class="flex min-w-0 items-center gap-2 text-[0.9rem]">
        {#if commitUrl}
          <a class="ext-link font-mono" href={commitUrl} target="_blank" rel="noreferrer">{commitShort}</a>
        {:else}
          <span class="font-mono text-muted">{commitShort || "unknown"}</span>
        {/if}
        {#if dirty}
          <span class="font-mono text-muted" title="Built from uncommitted changes">+dirty</span>
        {/if}
        {#if buildTime}
          <span class="text-muted" title="Build time (UTC)">built {buildTime}</span>
        {:else if buildDate}
          <span class="text-muted">{buildDate}</span>
        {/if}
      </span>
    </div>
    <div class="setting-row">
      <span class="setting-label">Updates</span>
      <span class="flex min-w-0 items-center gap-2.5 text-[0.9rem]">
        <span class="text-muted" role="status">{UPDATE_TEXT[pwaUpdate.check]}</span>
        {#if pwaUpdate.available}
          <button type="button" class="primary h-8 !px-3 !py-0 text-[0.85rem]" onclick={() => void applyUpdate()}>Reload</button>
        {:else}
          <button
            type="button"
            class="secondary h-8 !px-3 !py-0 text-[0.85rem]"
            disabled={pwaUpdate.check === "checking"}
            onclick={() => void checkForUpdate()}>Check now</button
          >
        {/if}
      </span>
    </div>
    {#if repoUrl}
      <div class="setting-row">
        <span class="setting-label">Source code</span>
        <a class="ext-link text-[0.9rem]" href={repoUrl} target="_blank" rel="noreferrer">GitHub ↗</a>
      </div>
    {/if}
  </fieldset>

  {#if !anyMatch}
    <p class="p-8 text-center font-serif text-[1.05rem] text-muted">No settings match “{query}”.</p>
  {/if}
</div>

<ConfirmDialog
  bind:open={showDisableEncryption}
  title="Disable encryption?"
  description="Your journal will be stored unencrypted."
  confirmLabel="Disable"
  danger
  onConfirm={disableEncryption}
/>
<PromptDialog
  bind:open={showEnableEncryption}
  title="Enable encryption"
  label="Set a password to enable encryption"
  type="password"
  confirm
  showStrength
  confirmLabel="Enable"
  onSubmit={enableEncryption}
/>
<PromptDialog
  bind:open={showChangePassword}
  title="Change password"
  label="New password"
  type="password"
  confirm
  showStrength
  confirmLabel="Change"
  onSubmit={submitChangePassword}
/>
<PromptDialog
  bind:open={showSetPin}
  title="Set session PIN"
  label="Quick-unlock PIN (digits)"
  type="password"
  autocomplete="off"
  confirmLabel="Set PIN"
  onSubmit={submitSetPin}
/>
<PromptDialog
  bind:open={showImportPassword}
  title="Password required"
  description={importSourceName ? `This backup is “${importSourceName}”.` : undefined}
  label="Password for this backup file"
  type="password"
  autocomplete="off"
  confirmLabel="Continue"
  errorText={importPasswordError}
  onSubmit={submitImportPassword}
/>
<ImportMergeDialog
  bind:open={showMergeDialog}
  sourceName={importSourceName}
  added={mergePreview.added}
  updated={mergePreview.updated}
  {encrypted}
  hasBackupPassword={pendingBackupPassword !== null}
  onConfirm={confirmMerge}
/>
<ConfirmDialog
  bind:open={showWipeAll}
  title="Erase all data?"
  description="This erases ALL journal data on this device. This cannot be undone."
  confirmLabel="Erase everything"
  danger
  onConfirm={eraseAll}
/>
