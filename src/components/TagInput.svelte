<script lang="ts">
  /**
   * Chip-style tag editor. Mutates `tags` in place. Below the field, curated
   * `suggestions` and the user's previously used tags (`known`) render as
   * quick-pick chips that toggle membership on tap; typing in the field
   * narrows the chips (which replaces the old native datalist dropdown).
   */
  interface Props {
    id?: string;
    tags: string[];
    placeholder?: string;
    suggestions?: readonly string[];
    known?: readonly string[];
  }
  let { id, tags, placeholder = "Add tag…", suggestions = [], known = [] }: Props = $props();

  let inputValue = $state("");
  let showAll = $state(false);

  /** Chips shown before the "+n more" expander when not filtering. */
  const VISIBLE = 9;

  const pool = $derived([...new Set([...suggestions, ...known])]);
  const q = $derived(inputValue.trim().toLowerCase());
  const matches = $derived(q === "" ? pool : pool.filter((t) => t.toLowerCase().includes(q)));
  const visible = $derived(showAll || q !== "" ? matches : matches.slice(0, VISIBLE));
  const hiddenCount = $derived(matches.length - visible.length);

  function add() {
    const v = inputValue.trim();
    if (v && !tags.includes(v)) tags.push(v);
    inputValue = "";
  }
  function remove(i: number) {
    tags.splice(i, 1);
  }
  function togglePick(s: string) {
    const i = tags.indexOf(s);
    if (i >= 0) tags.splice(i, 1);
    else tags.push(s);
    inputValue = "";
  }
  function onKeydown(e: KeyboardEvent) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      add();
    }
  }
</script>

<div>
  <div
    class="flex flex-wrap items-center gap-1.5 rounded-sm border border-haze bg-night-2 px-2.5 py-2 focus-within:border-ember-line focus-within:shadow-[0_0_0_3px_var(--color-ember-dim)]"
  >
    {#each tags as t, i (t)}
      <span class="chip">
        {t}
        <button type="button" class="chip-x" aria-label={`Remove ${t}`} onclick={() => remove(i)}>
          ×
        </button>
      </span>
    {/each}
    <input
      {id}
      type="text"
      class="min-w-[110px] flex-1 border-none bg-transparent p-0.5 focus:shadow-none"
      {placeholder}
      bind:value={inputValue}
      onkeydown={onKeydown}
      onblur={add}
    />
  </div>
  {#if visible.length > 0}
    <div class="mt-2 flex flex-wrap items-center gap-1.5">
      {#each visible as s (s)}
        <button
          type="button"
          class="rounded-full border px-2.5 py-[3px] text-[0.85rem] leading-[1.4] transition-colors {tags.includes(s)
            ? 'border-ember-line bg-ember-dim text-ember'
            : 'border-haze-soft bg-transparent text-muted hover:border-ember-line hover:bg-transparent hover:text-ivory'}"
          aria-pressed={tags.includes(s)}
          onclick={() => togglePick(s)}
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
