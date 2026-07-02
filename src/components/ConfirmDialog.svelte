<script lang="ts">
  import { AlertDialog } from "bits-ui";

  /** A yes/no confirmation, replacing window.confirm(). */
  interface Props {
    open: boolean;
    title: string;
    description?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    danger?: boolean;
    onConfirm: () => void;
  }
  let {
    open = $bindable(),
    title,
    description,
    confirmLabel = "Confirm",
    cancelLabel = "Cancel",
    danger = false,
    onConfirm,
  }: Props = $props();
</script>

<AlertDialog.Root bind:open>
  <AlertDialog.Portal>
    <AlertDialog.Overlay class="fixed inset-0 z-40 bg-night/70 backdrop-blur-sm" />
    <AlertDialog.Content
      class="fixed left-1/2 top-1/2 z-50 w-[calc(100%-40px)] max-w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-md border border-haze bg-dusk p-6 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.8)]"
    >
      <AlertDialog.Title class="font-serif text-[1.3rem] text-ivory">{title}</AlertDialog.Title>
      {#if description}
        <AlertDialog.Description class="mt-1 text-[0.9rem] text-muted">{description}</AlertDialog.Description>
      {/if}
      <div class="mt-4 flex justify-end gap-2">
        <AlertDialog.Cancel type="button" class="secondary">{cancelLabel}</AlertDialog.Cancel>
        <AlertDialog.Action type="button" class={danger ? "danger" : "primary"} onclick={onConfirm}>
          {confirmLabel}
        </AlertDialog.Action>
      </div>
    </AlertDialog.Content>
  </AlertDialog.Portal>
</AlertDialog.Root>
