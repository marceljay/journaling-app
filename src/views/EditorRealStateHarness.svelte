<script lang="ts">
  // Replicates App.svelte's exact reactive wiring around the Editor: a
  // currentEntry derived off stateVersion() + getVault(), inside a keyed block.
  import { stateVersion } from "../lib/store.svelte";
  import { getVault } from "../state";
  import Editor from "./Editor.svelte";
  let { entryId }: { entryId: string } = $props();
  const currentEntry = $derived.by(() => {
    stateVersion();
    return getVault().entries.find((e) => e.id === entryId) ?? null;
  });
</script>

{#key `editor:${entryId}`}
  <Editor existing={currentEntry} onLeave={() => {}} />
{/key}
