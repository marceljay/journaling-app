<script lang="ts">
  import type { ChecklistItem, TriState } from "../models/types";
  import TagInput from "./TagInput.svelte";

  /**
   * Tri-state checklist (Yes / No / —). "—" is the unanswered/ignore state so it
   * can be excluded from statistics. Mutates items in place. When `collapseAfter`
   * is set and there are more items, the rest hide behind a "Show more" toggle.
   *
   * A question flagged `specify` reveals a tag-style details list once answered
   * "yes" (e.g. which medications). `suggest` supplies previously-used specifics
   * for a question id as quick-picks, mirroring the tag fields elsewhere.
   */
  interface Props {
    items: ChecklistItem[];
    collapseAfter?: number;
    suggest?: (id: string) => readonly string[];
  }
  let { items, collapseAfter = 0, suggest }: Props = $props();

  const options: { value: TriState; label: string; title: string }[] = [
    { value: "yes", label: "Yes", title: "Yes" },
    { value: "no", label: "No", title: "No" },
    { value: "unknown", label: "—", title: "Don’t know / skip" },
  ];

  /** Set the answer, seeding an empty details list the first time a `specify`
   *  question turns "yes" so the TagInput has an array to mutate. */
  function setState(item: ChecklistItem, value: TriState) {
    item.state = value;
    if (value === "yes" && item.specify && !item.items) item.items = [];
  }

  let showMore = $state(false);
  const collapsed = $derived(collapseAfter > 0 && items.length > collapseAfter);
  const visible = $derived(collapsed ? items.slice(0, collapseAfter) : items);
  const rest = $derived(collapsed ? items.slice(collapseAfter) : []);
</script>

{#snippet row(item: ChecklistItem)}
  <div class="border-b border-haze-soft py-2 last:border-none">
    <div class="flex items-center justify-between gap-3">
      <span class="text-[0.95rem] text-ivory">{item.label}</span>
      <div class="seg" role="group" aria-label={item.label}>
        {#each options as opt (opt.value)}
          <button
            type="button"
            class="seg-item aria-pressed:bg-ember aria-pressed:font-medium aria-pressed:text-ember-ink aria-pressed:hover:bg-ember-2 aria-pressed:hover:text-ember-ink"
            title={opt.title}
            aria-pressed={item.state === opt.value}
            onclick={() => setState(item, opt.value)}
          >
            {opt.label}
          </button>
        {/each}
      </div>
    </div>
    {#if item.specify && item.state === "yes"}
      <div class="mt-2">
        <TagInput
          tags={item.items ?? (item.items = [])}
          placeholder="Add detail…"
          known={suggest?.(item.id) ?? []}
        />
      </div>
    {/if}
  </div>
{/snippet}

<div class="mt-2 flex flex-col gap-0.5">
  {#each visible as item (item.id)}
    {@render row(item)}
  {/each}
  {#if rest.length > 0}
    {#if showMore}
      {#each rest as item (item.id)}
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
