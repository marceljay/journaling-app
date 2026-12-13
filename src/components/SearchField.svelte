<script lang="ts">
  import SearchIcon from "./icons/SearchIcon.svelte";
  import ControlShell from "./ControlShell.svelte";
  import TextInput from "./TextInput.svelte";

  // Collapsible search: a magnifying-glass button that expands into a field on
  // click, and folds back to the icon when left empty. The parent owns `query`
  // and decides what it filters.
  interface Props {
    query: string;
    placeholder?: string;
    /** Accessible name for the collapsed search button. */
    label?: string;
  }
  let { query = $bindable(), placeholder = "Search…", label = "Search" }: Props = $props();

  let open = $state(false);
  let el = $state<HTMLInputElement | null>(null);
  function openSearch() {
    open = true;
    // Focus after the input renders.
    requestAnimationFrame(() => el?.focus());
  }
  function onBlur() {
    if (query.trim() === "") open = false;
  }
  function onKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      query = "";
      open = false;
      el?.blur();
    }
  }
</script>

<div class="flex min-w-0 items-center {open ? 'flex-1' : ''}">
  {#if open}
    <ControlShell compact class="h-10 flex-1 !rounded-full !px-[16px] !py-0">
      <TextInput type="search" bind:ref={el} aria-label={label} {placeholder} bind:value={query} onblur={onBlur} onkeydown={onKeydown} />
    </ControlShell>
  {:else}
    <button
      type="button"
      class="secondary inline-flex h-10 w-10 shrink-0 items-center justify-center !rounded-full !p-0"
      aria-label={label}
      onclick={openSearch}
    >
      <SearchIcon class="block h-[1.1rem] w-[1.1rem]" />
    </button>
  {/if}
</div>
