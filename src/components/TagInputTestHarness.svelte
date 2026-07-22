<script lang="ts">
  /** Test-only wrapper: gives TagInput a reactive tags array, as Editor does. */
  import TagInput from "./TagInput.svelte";

  let {
    initial = [] as string[],
    known = [] as string[],
    suggestions = [] as string[],
    onforget = undefined as ((tag: string) => void) | undefined,
    onrename = undefined as ((tag: string) => void) | undefined,
  } = $props();
  // svelte-ignore state_referenced_locally -- seeds once by design; tests never change `initial` after mount
  const tags = $state([...initial]);
</script>

<TagInput {tags} {known} {suggestions} {onforget} {onrename} />
