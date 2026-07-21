<script lang="ts">
  /**
   * Location field with quick-pick chips for places already used in past
   * entries. Location holds a single value, so a chip *replaces* the field's
   * text rather than appending to it (the multi-value TagInput moves chips into
   * the field instead). The chip matching the current value renders active, and
   * tapping it again clears the field — the row reads as a set of alternatives,
   * one of which is currently chosen. Typing deliberately does not narrow the
   * chips: the text is the value, not a search query, so filtering by it would
   * hide every alternative the moment one was picked.
   */
  interface Props {
    id?: string;
    value: string;
    placeholder?: string;
    /** Places from past entries, already ranked; see knownLocations(). */
    known?: readonly string[];
  }
  let { id, value = $bindable(), placeholder = "Where are you?", known = [] }: Props = $props();

  /** Chips shown before the "+n more" expander. */
  const VISIBLE = 6;

  let showAll = $state(false);

  const visible = $derived(showAll ? known : known.slice(0, VISIBLE));
  const hiddenCount = $derived(known.length - visible.length);
  const current = $derived(value.trim());

  function pick(name: string) {
    value = current === name ? "" : name;
  }
</script>

<div>
  <input {id} type="text" {placeholder} bind:value />
  {#if visible.length > 0}
    <div class="mt-2 flex flex-wrap items-center gap-1.5">
      {#each visible as s (s)}
        <button
          type="button"
          data-location-pick={s}
          class="rounded-full border px-2.5 py-[3px] text-[0.85rem] leading-[1.4] transition-colors {current ===
          s
            ? 'border-ember-line bg-ember-dim text-ember'
            : 'border-haze-soft bg-transparent text-muted hover:border-ember-line hover:bg-transparent hover:text-ivory'}"
          aria-pressed={current === s}
          onclick={() => pick(s)}
        >
          {s}
        </button>
      {/each}
      {#if hiddenCount > 0}
        <button
          type="button"
          class="border-none bg-transparent p-0.5 text-[0.8rem] text-faint hover:bg-transparent hover:text-ember"
          onclick={() => (showAll = true)}
        >
          +{hiddenCount} more
        </button>
      {/if}
    </div>
  {/if}
</div>
