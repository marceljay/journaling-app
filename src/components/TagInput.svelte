<script lang="ts">
  /**
   * Chip-style tag editor. Mutates `tags` in place. Optional `suggestions` render
   * as quick-pick chips below the field that toggle membership on tap.
   */
  interface Props {
    tags: string[];
    placeholder?: string;
    suggestions?: readonly string[];
    known?: readonly string[];
  }
  let { tags, placeholder = "Add tag…", suggestions = [], known = [] }: Props = $props();

  let inputValue = $state("");
  const datalistId = `tags-dl-${Math.random().toString(36).slice(2)}`;

  function add() {
    const v = inputValue.trim();
    if (v && !tags.includes(v)) tags.push(v);
    inputValue = "";
  }
  function remove(i: number) {
    tags.splice(i, 1);
  }
  function toggleSuggestion(s: string) {
    const i = tags.indexOf(s);
    if (i >= 0) tags.splice(i, 1);
    else tags.push(s);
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
    class="flex flex-wrap items-center gap-1.5 rounded-sm border border-haze-soft bg-night px-2 py-1.5 focus-within:border-ember-line focus-within:shadow-[0_0_0_3px_var(--color-ember-dim)]"
  >
    {#each tags as t, i (t)}
      <span class="inline-flex items-center gap-1 rounded-full bg-dusk-2 py-1 pl-3 pr-1.5 text-sm text-ivory">
        {t}
        <button
          type="button"
          class="flex h-4 w-4 items-center justify-center rounded-full text-muted hover:bg-ember/25 hover:text-ivory"
          aria-label={`Remove ${t}`}
          onclick={() => remove(i)}
        >
          ×
        </button>
      </span>
    {/each}
    <input
      type="text"
      class="min-w-[110px] flex-1 border-none bg-transparent p-0.5 focus:shadow-none"
      {placeholder}
      list={known.length > 0 ? datalistId : undefined}
      bind:value={inputValue}
      onkeydown={onKeydown}
      onblur={add}
    />
    {#if known.length > 0}
      <datalist id={datalistId}>
        {#each known as k (k)}
          <option value={k}></option>
        {/each}
      </datalist>
    {/if}
  </div>
  {#if suggestions.length > 0}
    <div class="mt-2 flex flex-wrap gap-1.5">
      {#each suggestions as s (s)}
        <button
          type="button"
          class="rounded-full border border-haze-soft px-3 py-1 text-sm text-muted hover:border-ember-line hover:text-ivory {tags.includes(
            s,
          )
            ? 'border-ember-line bg-ember-dim text-ember'
            : ''}"
          aria-pressed={tags.includes(s)}
          onclick={() => toggleSuggestion(s)}
        >
          {s}
        </button>
      {/each}
    </div>
  {/if}
</div>
