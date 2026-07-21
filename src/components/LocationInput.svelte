<script lang="ts">
  /**
   * Location field with a dropdown of places already used in past entries.
   * The list opens on focus and closes on pick/Escape/blur, so the field reads
   * as a plain text input until you engage with it. Location holds a single
   * value, so picking *replaces* the text rather than appending to it (the
   * multi-value TagInput moves chips into the field instead); the option
   * matching the current value is marked selected. Free text is always allowed
   * -- the list is a shortcut, never a constraint, so there is no "no match"
   * state to handle beyond hiding the panel.
   */
  interface Props {
    id?: string;
    value: string;
    placeholder?: string;
    /** Places from past entries, already ranked; see knownLocations(). */
    known?: readonly string[];
  }
  let { id, value = $bindable(), placeholder = "Where are you?", known = [] }: Props = $props();

  const listId = $props.id();

  let open = $state(false);
  let active = $state(-1);
  /**
   * Whether the user has typed since opening. The list filters on what they
   * type, but NOT on a value that was already in the field: reopening a field
   * reading "Home" must still offer every other place, not just the one match.
   */
  let typed = $state(false);
  let root: HTMLDivElement;

  const q = $derived(typed ? value.trim().toLowerCase() : "");
  const matches = $derived(q === "" ? known : known.filter((p) => p.toLowerCase().includes(q)));
  const shown = $derived(open && matches.length > 0);

  function show() {
    open = true;
    typed = false;
    active = -1;
  }
  function close() {
    open = false;
    active = -1;
  }
  function pick(name: string) {
    value = name;
    close();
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
      pick(matches[active]);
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
    <ul
      id={listId}
      role="listbox"
      aria-label="Places you've used before"
      class="absolute left-0 right-0 z-50 mt-1 max-h-[220px] list-none overflow-y-auto rounded-md border border-haze bg-dusk-2 p-1 shadow-(--shadow-pop)"
    >
      {#each matches as p, i (p)}
        <li role="none">
          <button
            type="button"
            id="{listId}-{i}"
            role="option"
            data-location-pick={p}
            aria-selected={value.trim() === p}
            class="block w-full rounded-sm border-none bg-transparent px-2.5 py-1.5 text-left text-[0.9rem] leading-[1.4] transition-colors {i ===
            active
              ? 'bg-dusk text-ivory'
              : 'text-muted'} {value.trim() === p ? '!text-ember' : 'hover:bg-dusk hover:text-ivory'}"
            onmousedown={(e) => e.preventDefault()}
            onclick={() => pick(p)}
          >
            {p}
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</div>
