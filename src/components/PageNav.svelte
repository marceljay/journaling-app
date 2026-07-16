<script lang="ts">
  import ChartIcon from "./icons/ChartIcon.svelte";
  import SearchField from "./SearchField.svelte";

  // Persistent nav for the Stats/Settings pages: Journal + Stats jumps plus the
  // collapsible search, mirroring the list toolbar so navigation and search stay
  // reachable everywhere. `query` filters the current page (owned by the parent).
  interface Props {
    onJournal: () => void;
    onStats: () => void;
    /** Highlight the button for the page you're already on. */
    active?: "stats";
    query: string;
    placeholder?: string;
    label?: string;
  }
  let { onJournal, onStats, active, query = $bindable(), placeholder, label }: Props = $props();
  const activeCls = "!bg-ember-dim font-semibold !text-ember-2";
</script>

<div class="mb-5 flex items-center gap-2">
  <button type="button" class="secondary shrink-0 whitespace-nowrap !py-2" onclick={onJournal}>Journal</button>
  <button
    type="button"
    class="secondary inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap !py-2 {active === 'stats' ? activeCls : ''}"
    onclick={onStats}
  >
    <ChartIcon class="block h-[1.05rem] w-[1.05rem]" />
    Stats
  </button>
  <SearchField bind:query {placeholder} {label} />
</div>
