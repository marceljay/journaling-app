<script lang="ts">
  import { Dialog } from "bits-ui";
  import { untrack } from "svelte";
  import { autofocus } from "../lib/actions";
  import EyeIcon from "./icons/EyeIcon.svelte";
  import EyeOffIcon from "./icons/EyeOffIcon.svelte";
  import PasswordStrength from "./PasswordStrength.svelte";

  /** A single-field text/password prompt, replacing window.prompt(). */
  interface Props {
    open: boolean;
    title: string;
    description?: string;
    label: string;
    type?: "text" | "password";
    /** Require the value to be typed twice (second "confirm" field). */
    confirm?: boolean;
    /** Show a live strength meter — only for prompts that *choose* a new password. */
    showStrength?: boolean;
    confirmFieldLabel?: string;
    confirmLabel?: string;
    /** Password-manager hint. Defaults to "new-password" when a strength meter
     *  is shown (the prompt *chooses* a password) and "current-password" for
     *  other password prompts. Pass "off" for secrets that are not the journal
     *  password (session PIN, a backup file's password) — otherwise the manager
     *  offers to overwrite the saved journal password with them. */
    autocomplete?: "new-password" | "current-password" | "off";
    /** Error shown when the dialog opens (e.g. re-prompting after a wrong password). */
    errorText?: string;
    /** Pre-filled value, for prompts that *edit* something rather than ask for
     *  something new (e.g. renaming a tag). Never use with type="password". */
    initialValue?: string;
    onSubmit: (value: string) => void;
  }
  let {
    open = $bindable(),
    title,
    description,
    label,
    type = "text",
    confirm = false,
    showStrength = false,
    confirmFieldLabel = "Confirm password",
    confirmLabel = "Save",
    errorText = "",
    initialValue = "",
    autocomplete,
    onSubmit,
  }: Props = $props();

  let value = $state("");
  let confirmValue = $state("");
  let revealed = $state(false);
  let error = $state("");

  const inputType = $derived(type === "password" && revealed ? "text" : type);
  const autocompleteAttr = $derived(
    autocomplete ?? (type === "password" ? (showStrength ? "new-password" : "current-password") : undefined),
  );

  $effect(() => {
    if (open) {
      value = untrack(() => initialValue);
      confirmValue = "";
      revealed = false;
      error = errorText;
    }
  });

  function submit(e: Event) {
    e.preventDefault();
    if (confirm && value !== confirmValue) {
      error = "The values do not match.";
      return;
    }
    open = false;
    onSubmit(value);
  }
</script>

<Dialog.Root bind:open>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-40 bg-night/70 backdrop-blur-sm" />
    <Dialog.Content
      class="fixed left-1/2 top-1/2 z-50 w-[calc(100%-40px)] max-w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-md border border-haze bg-dusk p-6 shadow-(--shadow-pop)"
    >
      <form onsubmit={submit} novalidate>
        <Dialog.Title class="font-serif text-[1.3rem] text-ivory">{title}</Dialog.Title>
        {#if description}
          <Dialog.Description class="mt-1 text-[0.9rem] text-muted">{description}</Dialog.Description>
        {/if}
        <label class="field-label" for="prompt-dialog-input">{label}</label>
        <div class="relative">
          <input
            id="prompt-dialog-input"
            type={inputType}
            name={type === "password" ? "password" : undefined}
            autocomplete={autocompleteAttr}
            use:autofocus
            bind:value
            oninput={() => (error = "")}
            class={type === "password" ? "pr-10" : ""}
          />
          {#if type === "password"}
            <button
              type="button"
              class="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ivory"
              aria-label={revealed ? "Hide password" : "Show password"}
              aria-pressed={revealed}
              onclick={() => (revealed = !revealed)}
            >
              {#if revealed}
                <EyeOffIcon />
              {:else}
                <EyeIcon />
              {/if}
            </button>
          {/if}
        </div>
        {#if showStrength}
          <PasswordStrength password={value} />
        {/if}
        {#if confirm}
          <label class="field-label" for="prompt-dialog-confirm">{confirmFieldLabel}</label>
          <input
            id="prompt-dialog-confirm"
            type={inputType}
            name={type === "password" ? "confirm-password" : undefined}
            autocomplete={autocompleteAttr}
            bind:value={confirmValue}
            oninput={() => (error = "")}
          />
        {/if}
        {#if error}
          <p class="mt-2 text-[0.85rem] text-danger" role="alert">{error}</p>
        {/if}
        <div class="mt-4 flex justify-end gap-2">
          <Dialog.Close type="button" class="secondary">Cancel</Dialog.Close>
          <button type="submit" class="primary">{confirmLabel}</button>
        </div>
      </form>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
