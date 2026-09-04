<script lang="ts">
  import { Dialog } from "bits-ui";
  import PasswordStrength from "./PasswordStrength.svelte";

  /**
   * Confirmation step for Settings -> Import: previews what the merge will do
   * (entries are keyed by unique id, so "updated" means an id in both vaults,
   * imported wins) and, when the open vault is encrypted, asks which password
   * the journal should use afterwards -- keep the current one (default), adopt
   * the backup's, or set a new one.
   */
  interface Props {
    open: boolean;
    /** The backup's journal name (from the envelope), "" when unnamed. */
    sourceName?: string;
    added: number;
    updated: number;
    /** Whether the open vault is encrypted — offers the password choice. */
    encrypted: boolean;
    /** Whether the backup's own password is known and can be adopted. */
    hasBackupPassword: boolean;
    onConfirm: (passwordChoice: "keep" | "backup" | "new", newPassword?: string) => void;
  }
  let { open = $bindable(), sourceName = "", added, updated, encrypted, hasBackupPassword, onConfirm }: Props = $props();

  let choice = $state<"keep" | "backup" | "new">("keep");
  let newPassword = $state("");
  let confirmValue = $state("");
  let error = $state("");

  $effect(() => {
    if (open) {
      choice = "keep";
      newPassword = "";
      confirmValue = "";
      error = "";
    }
  });

  function submit(e: Event) {
    e.preventDefault();
    if (encrypted && choice === "new") {
      if (newPassword.length < 6) {
        error = "Password must be at least 6 characters.";
        return;
      }
      if (newPassword !== confirmValue) {
        error = "Passwords do not match.";
        return;
      }
    }
    open = false;
    onConfirm(encrypted ? choice : "keep", choice === "new" ? newPassword : undefined);
  }
</script>

<Dialog.Root bind:open>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-40 bg-night/70 backdrop-blur-sm" />
    <Dialog.Content
      class="fixed left-1/2 top-1/2 z-50 w-[calc(100%-40px)] max-w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-md border border-haze bg-dusk p-6 shadow-(--shadow-pop)"
    >
      <form onsubmit={submit} novalidate>
        <Dialog.Title class="font-serif text-[1.3rem] text-ivory">
          Merge {sourceName ? `“${sourceName}”` : "backup"} into your journal?
        </Dialog.Title>
        <Dialog.Description class="mt-1 text-[0.9rem] text-muted">
          {added} new entr{added === 1 ? "y" : "ies"}, {updated} update{updated === 1 ? "" : "s"} to existing ones.
          Nothing is deleted.
        </Dialog.Description>
        {#if encrypted}
          <div class="field-label">Password after merging</div>
          <label class="row mt-1.5">
            <input type="radio" bind:group={choice} value="keep" />
            <span>Keep my current password</span>
          </label>
          {#if hasBackupPassword}
            <label class="row">
              <input type="radio" bind:group={choice} value="backup" />
              <span>Use the backup's password</span>
            </label>
          {/if}
          <label class="row">
            <input type="radio" bind:group={choice} value="new" />
            <span>Set a new password</span>
          </label>
          {#if choice === "new"}
            <input
              type="password"
              placeholder="New password"
              autocomplete="new-password"
              bind:value={newPassword}
              oninput={() => (error = "")}
            />
            <PasswordStrength password={newPassword} />
            <input
              type="password"
              placeholder="Confirm password"
              autocomplete="new-password"
              bind:value={confirmValue}
              oninput={() => (error = "")}
            />
          {/if}
        {/if}
        {#if error}
          <p class="mt-2 text-[0.85rem] text-danger" role="alert">{error}</p>
        {/if}
        <div class="mt-4 flex justify-end gap-2">
          <Dialog.Close type="button" class="secondary">Cancel</Dialog.Close>
          <button type="submit" class="primary">Merge</button>
        </div>
      </form>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
