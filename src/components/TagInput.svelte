<script lang="ts">
  /**
   * Chip-style tag editor. Mutates `tags` in place. Below the field, curated
   * `suggestions` and the user's previously used tags (`known`) render as
   * quick-pick chips; tapping one moves it into the field (it leaves the row
   * and comes back if removed from the field). Typing in the field narrows
   * the chips (which replaces the old native datalist dropdown).
   */
  interface Props {
    id?: string;
    tags: string[];
    placeholder?: string;
    suggestions?: readonly string[];
    known?: readonly string[];
    /** When set, an Edit toggle lets the user forget `known` chips for good. */
    onforget?: (tag: string) => void;
  }
  let { id, tags, placeholder = "Add tag…", suggestions = [], known = [], onforget }: Props = $props();

  let inputValue = $state("");
  let showAll = $state(false);
  let editMode = $state(false);
  /** Forgotten this session — hidden immediately; persistence is onforget's job. */
  const forgotten = $state<string[]>([]);

  /** Chips shown before the "+n more" expander when not filtering. */
  const VISIBLE = 9;

  const pool = $derived(
    [...new Set([...suggestions, ...known])].filter((t) => !tags.includes(t) && !forgotten.includes(t)),
  );
  /** Curated suggestions aren't user vocabulary, so they can't be forgotten. */
  const removable = (s: string) => known.includes(s) && !suggestions.includes(s);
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
  function pickTag(s: string) {
    if (!tags.includes(s)) tags.push(s);
    inputValue = "";
  }
  function forget(s: string) {
    forgotten.push(s);
    onforget?.(s);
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
        {@const removing = editMode && removable(s)}
        <button
          type="button"
          data-quickpick={s}
          class="rounded-full border border-haze-soft bg-transparent px-2.5 py-[3px] text-[0.85rem] leading-[1.4] text-muted transition-colors hover:border-ember-line hover:bg-transparent hover:text-ivory"
          aria-label={removing ? `Remove ${s} from suggestions` : undefined}
          onclick={() => (removing ? forget(s) : pickTag(s))}
        >
          {s}{#if removing}<span aria-hidden="true" class="ml-1 text-faint">×</span>{/if}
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
      {#if onforget && (editMode || visible.some(removable))}
        <button
          type="button"
          data-edit-toggle
          class="border-none bg-transparent p-0.5 text-[0.8rem] text-faint hover:bg-transparent hover:text-ember"
          aria-pressed={editMode}
          onclick={() => (editMode = !editMode)}
        >
          {editMode ? "Done" : "Edit"}
        </button>
      {/if}
    </div>
  {/if}
</div>
