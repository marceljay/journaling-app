<script lang="ts">
  import type { ChecklistItem, TriState } from "../models/types";

  /**
   * Tri-state checklist (Yes / No / —). "—" is the unanswered/ignore state so it
   * can be excluded from statistics. Mutates items in place. When `collapseAfter`
   * is set and there are more items, the rest hide behind a "Show more" toggle.
   */
  interface Props {
    items: ChecklistItem[];
    collapseAfter?: number;
  }
  let { items, collapseAfter = 0 }: Props = $props();

  const options: { value: TriState; label: string; title: string }[] = [
    { value: "yes", label: "Yes", title: "Yes" },
    { value: "no", label: "No", title: "No" },
    { value: "unknown", label: "—", title: "Don’t know / skip" },
  ];

  let showMore = $state(false);
  const collapsed = $derived(collapseAfter > 0 && items.length > collapseAfter);
  const visible = $derived(collapsed ? items.slice(0, collapseAfter) : items);
  const rest = $derived(collapsed ? items.slice(collapseAfter) : []);
</script>

{#snippet row(item: ChecklistItem)}
  <div class="flex items-center justify-between gap-3 border-b border-haze-soft py-2 last:border-none">
    <span class="text-[0.95rem] text-ivory">{item.label}</span>
    <div class="flex overflow-hidden rounded-sm border border-haze-soft" role="group" aria-label={item.label}>
      {#each options as opt (opt.value)}
        <button
          type="button"
          class="border-l border-haze-soft px-3 py-1.5 text-sm text-muted first:border-l-0 hover:bg-dusk-2 hover:text-ivory aria-pressed:bg-ember aria-pressed:text-[#2a1c0c] aria-pressed:hover:bg-ember-2"
          title={opt.title}
          aria-pressed={item.state === opt.value}
          onclick={() => (item.state = opt.value)}
        >
          {opt.label}
        </button>
      {/each}
    </div>
  </div>
{/snippet}

<div class="mt-2 flex flex-col gap-0.5">
  {#each visible as item (item.label)}
    {@render row(item)}
  {/each}
  {#if rest.length > 0}
    {#if showMore}
      {#each rest as item (item.label)}
        {@render row(item)}
      {/each}
    {/if}
    <button
      type="button"
      class="mt-2 py-1.5 text-left text-[0.85rem] text-ember hover:text-ember-2"
      onclick={() => (showMore = !showMore)}
    >
      {showMore ? "Show fewer" : `Show ${rest.length} more`}
    </button>
  {/if}
</div>
