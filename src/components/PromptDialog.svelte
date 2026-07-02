<script lang="ts">
  import { Dialog } from "bits-ui";
  import { autofocus } from "../lib/actions";

  /** A single-field text/password prompt, replacing window.prompt(). */
  interface Props {
    open: boolean;
    title: string;
    description?: string;
    label: string;
    type?: "text" | "password";
    confirmLabel?: string;
    onSubmit: (value: string) => void;
  }
  let {
    open = $bindable(),
    title,
    description,
    label,
    type = "text",
    confirmLabel = "Save",
    onSubmit,
  }: Props = $props();

  let value = $state("");

  $effect(() => {
    if (open) value = "";
  });

  function submit(e: Event) {
    e.preventDefault();
    open = false;
    onSubmit(value);
  }
</script>

<Dialog.Root bind:open>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-40 bg-night/70 backdrop-blur-sm" />
    <Dialog.Content
      class="fixed left-1/2 top-1/2 z-50 w-[calc(100%-40px)] max-w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-md border border-haze bg-dusk p-6 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.8)]"
    >
      <form onsubmit={submit}>
        <Dialog.Title class="font-serif text-[1.3rem] text-ivory">{title}</Dialog.Title>
        {#if description}
          <Dialog.Description class="mt-1 text-[0.9rem] text-muted">{description}</Dialog.Description>
        {/if}
        <label class="field-label" for="prompt-dialog-input">{label}</label>
        <input id="prompt-dialog-input" {type} use:autofocus bind:value />
        <div class="mt-4 flex justify-end gap-2">
          <Dialog.Close type="button" class="secondary">Cancel</Dialog.Close>
          <button type="submit" class="primary">{confirmLabel}</button>
        </div>
      </form>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
