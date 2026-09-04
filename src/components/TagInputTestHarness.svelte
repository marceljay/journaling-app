<script lang="ts">
  /** Test-only wrapper: gives TagInput a reactive tags array, as Editor does,
   *  and — when `label` is set — the `Field` it sits in there. */
  import TagInput from "./TagInput.svelte";
  import Field from "./Field.svelte";

  let {
    initial = [] as string[],
    known = [] as string[],
    suggestions = [] as string[],
    label = undefined as string | undefined,
    onforget = undefined as ((tag: string) => void) | undefined,
    onrename = undefined as ((tag: string) => void) | undefined,
  } = $props();
  // svelte-ignore state_referenced_locally -- seeds once by design; tests never change `initial` after mount
  const tags = $state([...initial]);
</script>

{#if label}
  <Field {label}>
    <TagInput {tags} {known} {suggestions} {onforget} {onrename} />
  </Field>
{:else}
  <TagInput {tags} {known} {suggestions} {onforget} {onrename} />
{/if}
