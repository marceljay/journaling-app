<script lang="ts">
  import { createVault, restoreVaultFromImport, VaultExistsError } from "../state";
  import { decryptImport, pickImportFile } from "../sync/file";
  import { WrongPasswordError } from "../crypto/envelope";
  import PromptDialog from "../components/PromptDialog.svelte";
  import type { Envelope, Vault } from "../models/types";

  interface Props {
    onDone: () => void;
  }
  let { onDone }: Props = $props();

  let password = $state("");
  let confirm = $state("");
  let encrypt = $state(true);
  let error = $state("");

  // Set once a backup file has been picked and successfully decrypted --
  // switches the form from "create blank" to "restore this" mode.
  let importedVault = $state<Vault | null>(null);
  let importedCount = $derived(importedVault?.entries.length ?? 0);

  let pendingEnvelope: Envelope | null = null;
  let showImportPassword = $state(false);

  async function pickFile(): Promise<void> {
    error = "";
    try {
      const env = await pickImportFile();
      if (!env) return;
      if (env.encrypted) {
        pendingEnvelope = env;
        showImportPassword = true;
        return;
      }
      importedVault = await decryptImport(env, "");
    } catch {
      error = "Could not read that file — is it a Journal export?";
    }
  }

  async function submitImportPassword(pw: string): Promise<void> {
    if (!pendingEnvelope) return;
    try {
      importedVault = await decryptImport(pendingEnvelope, pw);
    } catch (e) {
      error = e instanceof WrongPasswordError ? "Incorrect password for that file." : "Could not read that file.";
    } finally {
      pendingEnvelope = null;
    }
  }

  function cancelImport(): void {
    importedVault = null;
    error = "";
  }

  async function submit(e: Event): Promise<void> {
    e.preventDefault();
    error = "";
    if (encrypt) {
      if (password.length < 6) {
        error = "Password must be at least 6 characters.";
        return;
      }
      if (password !== confirm) {
        error = "Passwords do not match.";
        return;
      }
    }
    const pw = encrypt ? password : null;
    try {
      if (importedVault) await restoreVaultFromImport(importedVault, pw);
      else await createVault(pw);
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
  <form onsubmit={submit}>
    {#if importedVault}
      <h1>Restore your journal</h1>
      <p class="muted">
        Found {importedCount} entr{importedCount === 1 ? "y" : "ies"} in that file. Set up encryption for this
        device below, then restore.
      </p>
    {:else}
      <h1>Welcome to Journal</h1>
      <p class="muted">Your entries stay on this device. Set up encryption below.</p>
    {/if}
    <label class="row">
      <input type="checkbox" bind:checked={encrypt} />
      <span>Encrypt my journal (recommended)</span>
    </label>
    {#if encrypt}
      <input
        type="password"
        placeholder="Choose a password"
        autocomplete="new-password"
        bind:value={password}
      />
      <input
        type="password"
        placeholder="Confirm password"
        autocomplete="new-password"
        bind:value={confirm}
      />
    {/if}
    <p class="muted small">
      If encryption is on, there is no password recovery — losing it means losing your data.
    </p>
    <button type="submit" class="primary">{importedVault ? "Restore journal" : "Create journal"}</button>
    {#if importedVault}
      <button type="button" class="link" onclick={cancelImport}>Cancel, start blank instead</button>
    {:else}
      <button type="button" class="link" onclick={pickFile}>Import a backup file instead</button>
    {/if}
    <p class="error">{error}</p>
  </form>
</div>

<PromptDialog
  bind:open={showImportPassword}
  title="Password required"
  label="Password for this backup file"
  type="password"
  confirmLabel="Continue"
  onSubmit={submitImportPassword}
/>
