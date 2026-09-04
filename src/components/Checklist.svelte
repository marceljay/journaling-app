<script lang="ts">
  import { RadioGroup } from "bits-ui";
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
   *
   * Each row is a Bits UI RadioGroup rendered through the `child` snippet, so
   * the segment visuals are ours and the radio semantics and arrow-key roving
   * are the library's. A radio group — not three toggle buttons — because the
   * three answers are mutually exclusive, and because "—" must announce as a
   * *chosen* answer ("Don't know, selected"), never as "not pressed".
   */
  interface Props {
    items: ChecklistItem[];
    collapseAfter?: number;
    suggest?: (id: string) => readonly string[];
  }
  let { items, collapseAfter = 0, suggest }: Props = $props();

  const options: { value: TriState; label: string; name: string }[] = [
    { value: "yes", label: "Yes", name: "Yes" },
    { value: "no", label: "No", name: "No" },
    { value: "unknown", label: "—", name: "Don’t know / skip" },
  ];

  const segItem =
    "seg-item data-[state=checked]:bg-ember data-[state=checked]:font-medium data-[state=checked]:text-ember-ink data-[state=checked]:hover:bg-ember-2 data-[state=checked]:hover:text-ember-ink";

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
      <RadioGroup.Root
        class="seg"
        orientation="horizontal"
        aria-label={item.label}
        value={item.state}
        onValueChange={(v) => setState(item, v as TriState)}
      >
        {#each options as opt (opt.value)}
          <RadioGroup.Item value={opt.value}>
            {#snippet child({ props })}
              <button {...props} class={segItem} aria-label={opt.name} title={opt.name} data-slot="seg-item">
                {opt.label}
              </button>
            {/snippet}
          </RadioGroup.Item>
        {/each}
      </RadioGroup.Root>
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
