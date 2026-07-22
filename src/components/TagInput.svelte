<script lang="ts">
  import PencilIcon from "./icons/PencilIcon.svelte";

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
    /** When set, an Edit toggle lets the user dismiss any quick-pick chip for
     *  good -- curated `suggestions` and vocabulary `known` alike. */
    onforget?: (tag: string) => void;
    /** When set, edit mode also offers a pencil per chip to rename the tag
     *  across every entry. Curated suggestions aren't renameable (there is no
     *  entry to rewrite), so the pencil is hidden for those. */
    onrename?: (tag: string) => void;
  }
  let {
    id,
    tags,
    placeholder = "Add tag…",
    suggestions = [],
    known = [],
    onforget,
    onrename,
  }: Props = $props();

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
        {#if editMode}
          <!-- Edit mode splits the chip into its own hit targets: rename and
               dismiss. Renaming rewrites the tag on every entry, so it is only
               offered for tags that came from entries -- a curated suggestion
               has nothing to rewrite. -->
          <!-- Two targets per chip is a mis-tap risk on touch, so both get a
               28px box (bigger than the glyph they contain) and sit apart. -->
          <span
            data-quickpick={s}
            class="inline-flex items-center gap-0.5 rounded-full border border-haze-soft py-[1px] pl-2.5 pr-0.5 text-[0.85rem] leading-[1.4] text-muted"
          >
            {s}
            {#if onrename && known.includes(s)}
              <button
                type="button"
                data-quickpick-rename={s}
                class="flex h-7 w-7 shrink-0 items-center justify-center border-none bg-transparent p-0 text-faint hover:bg-transparent hover:text-ember"
                aria-label={`Rename ${s}`}
                onclick={() => onrename(s)}
              >
                <PencilIcon class="block h-3.5 w-3.5" />
              </button>
            {/if}
            <button
              type="button"
              data-quickpick-remove={s}
              class="flex h-7 w-7 shrink-0 items-center justify-center border-none bg-transparent p-0 text-[1.05rem] leading-none text-faint hover:bg-transparent hover:text-ember"
              aria-label={`Remove ${s} from suggestions`}
              onclick={() => forget(s)}
            >
              ×
            </button>
          </span>
        {:else}
          <button
            type="button"
            data-quickpick={s}
            class="rounded-full border border-haze-soft bg-transparent px-2.5 py-[3px] text-[0.85rem] leading-[1.4] text-muted transition-colors hover:border-ember-line hover:bg-transparent hover:text-ivory"
            onclick={() => pickTag(s)}
          >
            {s}
          </button>
        {/if}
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
      {#if onforget && visible.length > 0}
        <button
          type="button"
          data-edit-toggle
          class="border-none bg-transparent p-0.5 text-[0.8rem] text-faint hover:bg-transparent hover:text-ember"
          aria-pressed={editMode}
          onclick={() => (editMode = !editMode)}
        >
          {editMode ? "Done" : "Edit Tags"}
        </button>
      {/if}
    </div>
  {/if}
</div>
