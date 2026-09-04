<script lang="ts">
  import { createVault, restoreVaultFromImport, setJournalName, VaultExistsError } from "../state";
  import { decryptImport, pickImportFile, SchemaTooNewError } from "../sync/file";
  import { WrongPasswordError } from "../crypto/envelope";
  import PromptDialog from "../components/PromptDialog.svelte";
  import PasswordStrength from "../components/PasswordStrength.svelte";
  import type { Envelope, Vault } from "../models/types";

  interface Props {
    onDone: () => void;
  }
  let { onDone }: Props = $props();

  let password = $state("");
  let confirm = $state("");
  let encrypt = $state(true);
  let name = $state("");
  let error = $state("");

  // Set once a backup file has been picked and successfully decrypted --
  // switches the form from "create blank" to "restore this" mode.
  let importedVault = $state<Vault | null>(null);
  let importedCount = $derived(importedVault?.entries.length ?? 0);

  // The password that decrypted the backup. Kept as this device's password by
  // default — restoring shouldn't force picking a new one — unless the user
  // opts into a different one below.
  let importPassword = $state<string | null>(null);
  let useNewPassword = $state(false);
  const keepImportPassword = $derived(importedVault !== null && importPassword !== null && !useNewPassword);

  let pendingEnvelope: Envelope | null = null;
  let pendingName = $state("");
  let showImportPassword = $state(false);
  let importPasswordError = $state("");

  async function pickFile(): Promise<void> {
    error = "";
    try {
      const env = await pickImportFile();
      if (!env) return;
      if (env.encrypted) {
        pendingEnvelope = env;
        pendingName = env.name ?? "";
        importPasswordError = "";
        showImportPassword = true;
        return;
      }
      importedVault = await decryptImport(env, "");
      importPassword = null;
      useNewPassword = false;
      name = importedVault.settings.name ?? "";
    } catch (e) {
      error = e instanceof SchemaTooNewError ? e.message : "Could not read that file — is it a Journal export?";
    }
  }

  async function submitImportPassword(pw: string): Promise<void> {
    if (!pendingEnvelope) return;
    try {
      importedVault = await decryptImport(pendingEnvelope, pw);
      importPassword = pw;
      useNewPassword = false;
      name = importedVault.settings.name ?? "";
      pendingEnvelope = null;
    } catch (e) {
      if (e instanceof WrongPasswordError) {
        // Keep the picked file and re-prompt instead of making the user
        // select it again.
        importPasswordError = "Incorrect password — try again.";
        showImportPassword = true;
        return;
      }
      pendingEnvelope = null;
      error = "Could not read that file.";
    }
  }

  // Skip onboarding with a deterministic 100-entry vault (unencrypted) so UI,
  // stats and correlations have data to chew on. Imported dynamically so the
  // sample stays out of the main bundle until someone actually asks for it.
  async function loadSample(): Promise<void> {
    error = "";
    try {
      const { sampleVault } = await import("../dev/sample");
      await restoreVaultFromImport(sampleVault(), null);
      onDone();
    } catch (e) {
      error =
        e instanceof VaultExistsError
          ? "A journal already exists on this device — reload the app instead of creating a new one."
          : "Something went wrong. Please try again.";
    }
  }

  function cancelImport(): void {
    importedVault = null;
    importPassword = null;
    useNewPassword = false;
    error = "";
  }

  async function submit(e: Event): Promise<void> {
    e.preventDefault();
    error = "";
    if (encrypt && !keepImportPassword) {
      if (password.length < 6) {
        error = "Password must be at least 6 characters.";
        return;
      }
      if (password !== confirm) {
        error = "Passwords do not match.";
        return;
      }
    }
    const pw = encrypt ? (keepImportPassword ? importPassword : password) : null;
    try {
      if (importedVault) {
        importedVault.settings.name = name.trim();
        await restoreVaultFromImport(importedVault, pw);
      } else {
        await createVault(pw);
        if (name.trim()) await setJournalName(name);
      }
      onDone();
    } catch (e2) {
      // Belt-and-suspenders: createVault/restoreVaultFromImport refuse to run
      // if a vault already exists on disk, so this never silently overwrites.
      error =
        e2 instanceof VaultExistsError
          ? "A journal already exists on this device — reload the app instead of creating a new one."
          : "Something went wrong. Please try again.";
    }
  }
</script>

<div class="lock-card">
  <form onsubmit={submit} novalidate>
    {#if importedVault}
      <h1>Restore your journal</h1>
      <p class="muted">
        Found {importedCount} entr{importedCount === 1 ? "y" : "ies"} in that file.
        {keepImportPassword ? "" : " Set up encryption for this device below, then restore."}
      </p>
    {:else}
      <h1>Welcome to Journal</h1>
      <p class="muted">Your entries stay on this device. Set up encryption below.</p>
    {/if}
    <input type="text" name="journal-name" placeholder="Journal name (optional)" aria-label="Journal name (optional)" bind:value={name} />
    <label class="row">
      <input type="checkbox" bind:checked={encrypt} />
      <span>Encrypt my journal (recommended)</span>
    </label>
    {#if encrypt}
      {#if keepImportPassword}
        <p class="muted small">
          The backup's password stays your password on this device.
          <button type="button" class="link small" onclick={() => (useNewPassword = true)}>Use a different one</button>
        </p>
      {:else}
        <input
          type="password"
          name="new-password"
          placeholder="Choose a password"
          aria-label="Choose a password"
          autocomplete="new-password"
          bind:value={password}
        />
        <PasswordStrength {password} />
        <input
          type="password"
          name="confirm-password"
          placeholder="Confirm password"
          aria-label="Confirm password"
          autocomplete="new-password"
          bind:value={confirm}
        />
        {#if importedVault && importPassword !== null}
          <button type="button" class="link small" onclick={() => (useNewPassword = false)}>
            Keep the backup's password instead
          </button>
        {/if}
      {/if}
    {/if}
    <p class="muted small">
      If encryption is on, there is no password recovery — losing it means losing your data.
    </p>
    <button type="submit" class="primary">{importedVault ? "Restore journal" : "Create journal"}</button>
    {#if importedVault}
      <button type="button" class="link" onclick={cancelImport}>Cancel, start blank instead</button>
    {:else}
      <button type="button" class="link" onclick={pickFile}>Import a backup file instead</button>
      <button type="button" class="link" onclick={loadSample}>Load sample journal (100 entries)</button>
    {/if}
    <p class="error" role="alert">{error}</p>
  </form>
</div>

<PromptDialog
  bind:open={showImportPassword}
  title="Password required"
  description={pendingName ? `This backup is “${pendingName}”.` : undefined}
  label="Password for this backup file"
  type="password"
  autocomplete="off"
  confirmLabel="Continue"
  errorText={importPasswordError}
  onSubmit={submitImportPassword}
/>
