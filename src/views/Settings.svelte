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
  import { bindFolder, isFolderBound, isFolderSyncSupported, unbindFolder } from "../sync/fsaccess";
  import { clearSessionPin, hasSessionPin, setSessionPin } from "../crypto/pin";
  import { stateVersion } from "../lib/store.svelte";
  import { getThemeMode, setThemeMode, THEME_MODES, type ThemeMode } from "../lib/theme";
  import { DATE_LOCALE_EUROPEAN, DATE_LOCALE_US, timezoneOptions, zoneNowLabel } from "../lib/datetime";
  import { CATEGORIES, type CategoryId, type Vault } from "../models/types";
  import PromptDialog from "../components/PromptDialog.svelte";
  import ConfirmDialog from "../components/ConfirmDialog.svelte";
  import ImportMergeDialog from "../components/ImportMergeDialog.svelte";
  import ChecklistEditor from "../components/ChecklistEditor.svelte";
  import TimeInput from "../components/TimeInput.svelte";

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
  const pinSet = $derived.by(() => {
    stateVersion();
    return hasSessionPin();
  });

  let questionCategory = $state<CategoryId>("sleep");

  let themeMode = $state<ThemeMode>(getThemeMode());
  function pickTheme(mode: ThemeMode) {
    themeMode = mode;
    setThemeMode(mode);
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

  let folderBound = $state(false);
  $effect(() => {
    if (isFolderSyncSupported()) void isFolderBound().then((b) => (folderBound = b));
  });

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
    flash("Password changed. Session PIN cleared.");
  }
  function removeSessionPin() {
    clearSessionPin();
    flash("Session PIN removed.");
  }
  async function submitSetPin(pin: string) {
    const key = getMasterKey();
    if (!key) return flash("Unlock first.", true);
    if (!/^\d{4,}$/.test(pin)) return flash("PIN must be at least 4 digits.", true);
    await setSessionPin(key, pin);
    flash("Session PIN set. It lasts until you fully close the app.");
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
  async function toggleFolderSync() {
    if (folderBound) {
      await unbindFolder();
      flash("Folder sync stopped.");
    } else {
      const ok = await bindFolder();
      flash(ok ? "Folder sync on." : "Folder not selected.", !ok);
    }
    folderBound = await isFolderBound();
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
  async function eraseAll() {
    await wipeAll();
    location.reload();
  }
</script>

<div>
  <p class="status" class:ok={statusOk} class:error={!statusOk}>{status}</p>

  <section class="settings-section">
    <h3>Journal</h3>
    <p class="muted">
      Shown on the lock screen and in backup files, so you can tell journals apart. Stored unencrypted — don't put
      anything sensitive here.
    </p>
    <label class="field-label" for="journal-name">Name</label>
    <input
      id="journal-name"
      type="text"
      placeholder="Journal"
      class="max-w-[280px]"
      bind:value={journalName}
      onchange={renameJournal}
    />
  </section>

  <section class="settings-section">
    <h3>Appearance</h3>
    <p class="muted">Night is the classic dusk look; Day is the same logbook on paper. System follows your device.</p>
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
  </section>

  <section class="settings-section">
    <h3>Editing</h3>
    <p class="muted">
      {autosave ? "Entries save automatically as you type." : "Entries are saved only when you tap the Save button."}
    </p>
    <button class="secondary" onclick={toggleAutosave}>
      {autosave ? "Switch to manual save" : "Switch to autosave"}
    </button>
  </section>

  <section class="settings-section">
    <h3>Checklist questions</h3>
    <p class="muted">
      Your own yes/no questions for each category. They appear under that category when you write an entry; answers
      feed the stats and habit correlations. Renaming a question keeps its answer history.
    </p>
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
  </section>

  <section class="settings-section">
    <h3>Date &amp; time</h3>
    <p class="muted">
      {use24Hour ? "Times are shown in 24-hour format (14:30)." : "Times are shown in 12-hour format (2:30 PM)."}
    </p>
    <button class="secondary" onclick={toggleUse24Hour}>
      {use24Hour ? "Switch to 12-hour time" : "Switch to 24-hour time"}
    </button>
    <p class="muted mt-3.5">
      {dateEuropean ? "Dates use the European order (DD/MM/YYYY)." : "Dates use the US order (MM/DD/YYYY)."}
    </p>
    <button class="secondary" onclick={toggleDateFormat}>
      {dateEuropean ? "Switch to US dates (MM/DD/YYYY)" : "Switch to European dates (DD/MM/YYYY)"}
    </button>
    <div class="max-w-[180px] [&_.field-label]:mt-[18px]">
      <TimeInput label="New day starts at" bind:time={dayCutoff} {use24Hour} locale={getDateLocale()} />
    </div>
    <p class="muted small mt-1.5">
      An entry you start before this time is dated the previous day — a past-midnight write-up still counts for the
      day it describes.
    </p>
    <label class="field-label" for="timezone-select">Timezone</label>
    <div class="row mt-1.5">
      <select id="timezone-select" class="mt-0 w-auto max-w-[220px]" value={timezone} onchange={onTimezoneChange}>
        <option value="auto">Automatic (device)</option>
        {#each tzOptions as tz (tz)}
          <option value={tz}>{tz}</option>
        {/each}
      </select>
      <span class="muted small">{zoneClock}</span>
    </div>
  </section>

  <section class="settings-section">
    <h3>Encryption</h3>
    <p class="muted">
      {encrypted ? "Your journal is encrypted at rest and on export." : "Your journal is stored unencrypted on this device."}
    </p>
    <button class="primary" onclick={toggleEncryption}>
      {encrypted ? "Disable encryption" : "Enable encryption"}
    </button>
  </section>

  {#if encrypted}
    <section class="settings-section">
      <h3>Password &amp; PIN</h3>
      <button class="secondary" onclick={() => (showChangePassword = true)}>Change password</button>
      {#if pinSet}
        <button class="secondary" onclick={removeSessionPin}>Remove session PIN</button>
      {:else}
        <button class="secondary" onclick={() => (showSetPin = true)}>Set session PIN</button>
      {/if}
    </section>
  {/if}

  <section class="settings-section">
    <h3>Backup &amp; transfer</h3>
    <p class="muted">
      Export a single file you can save to iCloud, Dropbox or Files. The file is encrypted if encryption is on.
      Importing merges into this journal — entries are matched by their unique id, nothing is deleted.
    </p>
    <button class="primary" onclick={() => void exportVault()}>Export…</button>
    <button class="secondary" onclick={startImport}>Import…</button>
  </section>

  <section class="settings-section">
    <h3>Folder sync</h3>
    {#if isFolderSyncSupported()}
      <p class="muted">Auto-write your journal into a chosen folder (e.g. an iCloud/Dropbox synced folder) on every save.</p>
      <button class="secondary" onclick={toggleFolderSync}>
        {folderBound ? "Stop folder sync" : "Choose sync folder…"}
      </button>
    {:else}
      <p class="muted">Folder auto-sync isn't supported in this browser. Use Export/Import instead.</p>
    {/if}
  </section>

  <section class="settings-section">
    <h3>Danger zone</h3>
    <button class="danger" onclick={() => (showWipeAll = true)}>Erase all data</button>
  </section>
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
  confirmLabel="Enable"
  onSubmit={enableEncryption}
/>
<PromptDialog
  bind:open={showChangePassword}
  title="Change password"
  label="New password"
  type="password"
  confirm
  confirmLabel="Change"
  onSubmit={submitChangePassword}
/>
<PromptDialog
  bind:open={showSetPin}
  title="Set session PIN"
  label="Quick-unlock PIN (digits)"
  type="password"
  confirmLabel="Set PIN"
  onSubmit={submitSetPin}
/>
<PromptDialog
  bind:open={showImportPassword}
  title="Password required"
  description={importSourceName ? `This backup is “${importSourceName}”.` : undefined}
  label="Password for this backup file"
  type="password"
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
