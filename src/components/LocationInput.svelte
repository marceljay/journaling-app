<script lang="ts">
  /**
   * Location field with a dropdown of places already used in past entries.
   * The list opens on focus and closes on pick/Escape/blur, so the field reads
   * as a plain text input until you engage with it. Location holds a single
   * value, so picking *replaces* the text rather than appending to it (the
   * multi-value TagInput moves chips into the field instead); the option
   * matching the current value is marked selected. Free text is always allowed
   * -- the list is a shortcut, never a constraint, so there is no "no match"
   * state to handle beyond hiding the panel. An Edit toggle turns the rows into
   * × buttons that dismiss a place for good (see `onforget`), rather than
   * showing a × on every row: two hit targets per row is a mis-tap waiting to
   * happen on touch, where there is no hover to reveal one on demand.
   */
  interface Props {
    id?: string;
    value: string;
    placeholder?: string;
    /** Places from past entries, already ranked; see knownLocations(). */
    known?: readonly string[];
    /** When set, an Edit toggle lets the user dismiss a place for good. */
    onforget?: (name: string) => void;
  }
  let { id, value = $bindable(), placeholder = "Where are you?", known = [], onforget }: Props = $props();

  const listId = $props.id();

  let open = $state(false);
  let active = $state(-1);
  let editMode = $state(false);
  /** Forgotten this session — hidden immediately; persistence is onforget's job. */
  const forgotten = $state<string[]>([]);
  /**
   * Whether the user has typed since opening. The list filters on what they
   * type, but NOT on a value that was already in the field: reopening a field
   * reading "Home" must still offer every other place, not just the one match.
   */
  let typed = $state(false);
  let root: HTMLDivElement;

  const q = $derived(typed ? value.trim().toLowerCase() : "");
  const pool = $derived(known.filter((p) => !forgotten.includes(p)));
  const matches = $derived(q === "" ? pool : pool.filter((p) => p.toLowerCase().includes(q)));
  const shown = $derived(open && matches.length > 0);

  function show() {
    open = true;
    typed = false;
    active = -1;
  }
  function close() {
    open = false;
    active = -1;
    editMode = false;
  }
  function pick(name: string) {
    value = name;
    close();
  }
  function forget(name: string) {
    forgotten.push(name);
    onforget?.(name);
    active = -1;
    // Dismissing the last one leaves nothing to edit; drop the mode with it.
    if (matches.length === 0) editMode = false;
  }
  function onKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      if (open) e.stopPropagation();
      close();
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!shown) {
        show();
        return;
      }
      // Cycle over matches plus one "nothing highlighted" slot, so arrowing off
      // either end returns to the raw text the user typed. Shift by 1 to make
      // that slot index 0, rotate, shift back.
      const step = e.key === "ArrowDown" ? 1 : -1;
      const slots = matches.length + 1;
      active = ((active + 1 + step + slots) % slots) - 1;
      return;
    }
    if (e.key === "Enter" && shown && active >= 0) {
      e.preventDefault();
      if (editMode) forget(matches[active]);
      else pick(matches[active]);
    }
  }
</script>

<div bind:this={root} class="relative" onfocusout={(e) => { if (!root.contains(e.relatedTarget as Node)) close(); }}>
  <input
    {id}
    type="text"
    {placeholder}
    role="combobox"
    aria-expanded={shown}
    aria-controls={listId}
    aria-autocomplete="list"
    aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
    bind:value
    onfocus={show}
    onclick={show}
    oninput={() => { typed = true; open = true; active = -1; }}
    onkeydown={onKeydown}
  />
  {#if shown}
    <div
      class="absolute left-0 right-0 z-50 mt-1 rounded-md border border-haze bg-dusk-2 p-1 shadow-(--shadow-pop)"
    >
      <ul id={listId} role="listbox" aria-label="Places you've used before" class="max-h-[220px] list-none overflow-y-auto">
        {#each matches as p, i (p)}
          <li role="none">
            <!-- The row itself switches action in edit mode (× is a span, not a
                 nested button) — same shape as TagInput's quick-pick chips. -->
            <button
              type="button"
              id="{listId}-{i}"
              role="option"
              data-location-pick={p}
              aria-selected={value.trim() === p}
              aria-label={editMode ? `Remove ${p} from suggestions` : undefined}
              class="flex w-full items-center justify-between gap-2 rounded-sm border-none bg-transparent px-2.5 py-1.5 text-left text-[0.9rem] leading-[1.4] transition-colors {i ===
              active
                ? 'bg-dusk text-ivory'
                : 'text-muted'} {value.trim() === p && !editMode
                ? '!text-ember'
                : 'hover:bg-dusk hover:text-ivory'}"
              onmousedown={(e) => e.preventDefault()}
              onclick={() => (editMode ? forget(p) : pick(p))}
            >
              <span class="truncate">{p}</span>
              {#if editMode}<span aria-hidden="true" class="shrink-0 text-faint">×</span>{/if}
            </button>
          </li>
        {/each}
      </ul>
      {#if onforget}
        <div class="mt-0.5 flex justify-end border-t border-haze-soft pt-0.5">
          <button
            type="button"
            data-edit-toggle
            class="border-none bg-transparent px-2 py-1 text-[0.8rem] text-faint hover:bg-transparent hover:text-ember"
            aria-pressed={editMode}
            onmousedown={(e) => e.preventDefault()}
            onclick={() => (editMode = !editMode)}
          >
            {editMode ? "Done" : "Edit"}
          </button>
        </div>
      {/if}
    </div>
  {/if}
</div>
