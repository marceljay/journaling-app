<script lang="ts">
  import { Popover } from "bits-ui";
  import type { Snippet } from "svelte";
  import InfoIcon from "./icons/InfoIcon.svelte";

  // A small "ⓘ" trigger that reveals explanatory text in a click-opened popover.
  // Click/tap based (not hover) so it works the same on touch and pointer.
  interface Props {
    /** Accessible name for the trigger, e.g. "About journal name". */
    label: string;
    children: Snippet;
  }
  let { label, children }: Props = $props();
</script>

<Popover.Root>
  <Popover.Trigger
    class="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-none bg-transparent p-0 align-middle text-muted transition-colors hover:text-ivory focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember focus-visible:outline-offset-2 data-[state=open]:text-ember"
    aria-label={label}
    title={label}
  >
    <InfoIcon class="block h-[1.05rem] w-[1.05rem]" />
  </Popover.Trigger>
  <Popover.Portal>
    <Popover.Content
      side="top"
      sideOffset={6}
      collisionPadding={12}
      class="z-50 max-w-[260px] rounded-md border border-haze bg-dusk-2 px-3 py-2 text-[0.82rem] leading-snug text-ivory shadow-(--shadow-pop)"
    >
      {@render children()}
      <Popover.Arrow class="text-haze" />
    </Popover.Content>
  </Popover.Portal>
</Popover.Root>
