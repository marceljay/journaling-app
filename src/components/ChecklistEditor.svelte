<script lang="ts">
  import { untrack } from "svelte";
  import { flip } from "svelte/animate";
  import { prefersReducedMotion } from "../lib/motion";
  import { CATEGORIES, DEFAULT_QUESTIONS, makeQuestionId, type CategoryId, type Question } from "../models/types";
  import { getCategoryQuestions, setCategoryQuestions } from "../state";

  /**
   * Edit one category's yes/no question set. Each question keeps a stable id, so
   * renaming a label preserves its answer history; only add/delete change which
   * questions exist. Seeded once from the store (the parent remounts this via
   * {#key category} on switch), and persisted on every structural change and on
   * input blur — matching the immediate-flush pattern of the other Settings
   * controls without a save on each keystroke.
   *
   * Rows mirror the entry-view Checklist (hairline-separated list), but where
   * the entry shows Yes/No/— the editor shows a drag grabber and delete. Labels
   * edit in place through borderless inputs that only look like fields on
   * hover/focus.
   *
   * Dragging reorders the array live (the pointer position maps to a slot by
   * index arithmetic, so the FLIP animation can't feed back into hit-testing)
   * and commits once on release. The grabber also takes ArrowUp/ArrowDown for
   * keyboard reordering.
   */
  interface Props {
    category: CategoryId;
  }
  let { category }: Props = $props();

  const uid = $props.id();
  const label = $derived(CATEGORIES.find((c) => c.id === category)!.label);
  const defaults = $derived(DEFAULT_QUESTIONS[category]);

  // Seed once from the store; the parent remounts this via {#key category} on
  // switch, so capturing the initial category here is intentional.
  let items = $state<Question[]>(untrack(() => getCategoryQuestions(category)));
  let draftNew = $state("");

  function commit() {
    void setCategoryQuestions(
      category,
      items
        .map((q) => (q.specify ? { id: q.id, label: q.label.trim(), specify: true } : { id: q.id, label: q.label.trim() }))
        .filter((q) => q.label !== ""),
    );
  }

  function toggleSpecify(i: number) {
    items[i].specify = !items[i].specify;
    commit();
  }

  function add() {
    const label = draftNew.trim();
    if (!label) return;
    items.push({ id: makeQuestionId(label, items.map((q) => q.id)), label });
    draftNew = "";
    commit();
  }

  function onRenameBlur(i: number) {
    if (items[i].label.trim() === "") items.splice(i, 1);
    commit();
  }

  function remove(i: number) {
    items.splice(i, 1);
    commit();
  }

  function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    [items[i], items[j]] = [items[j], items[i]];
    commit();
  }

  let listEl = $state<HTMLDivElement>();
  let dragIndex = $state<number | null>(null);
  let dragRowH = 0;

  function onGrabDown(e: PointerEvent, i: number) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault(); // no text selection / input blur while dragging
    dragIndex = i;
    const handle = e.currentTarget as HTMLElement;
    dragRowH = handle.closest<HTMLElement>("[data-row]")!.offsetHeight;
    handle.setPointerCapture(e.pointerId);
  }

  function onGrabMove(e: PointerEvent) {
    if (dragIndex === null || !listEl) return;
    const y = e.clientY - listEl.getBoundingClientRect().top;
    const target = Math.max(0, Math.min(items.length - 1, Math.floor(y / dragRowH)));
    if (target !== dragIndex) {
      const [moved] = items.splice(dragIndex, 1);
      items.splice(target, 0, moved);
      dragIndex = target;
    }
  }

  function onGrabEnd() {
    if (dragIndex === null) return;
    dragIndex = null;
    commit();
  }

  function onGrabKey(e: KeyboardEvent, i: number) {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    move(i, e.key === "ArrowUp" ? -1 : 1);
  }

  function restoreDefaults() {
    if (!defaults) return;
    items = defaults.map((q) => ({ ...q }));
    commit();
  }

  const rowInput =
    "!m-0 min-w-0 flex-1 rounded-sm !border-transparent !bg-transparent !px-2 !py-[7px] text-base hover:!bg-night-2 focus:!border-ember-line focus:!bg-night-2";
</script>

{#snippet glyph(d: string)}
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    class="h-4 w-4"
  >
    <path {d} />
  </svg>
{/snippet}

<div class="mt-3.5">
  {#if items.length === 0}
    <p class="muted small my-2">No {label.toLowerCase()} questions yet — add the first below.</p>
  {/if}

  <div class="flex flex-col">
    <div class="flex flex-col" bind:this={listEl}>
      {#each items as item, i (item.id)}
        <div
          data-row
          animate:flip={{ duration: prefersReducedMotion() ? 0 : 150 }}
          class="group flex items-center gap-0.5 border-b border-haze-soft py-[3px] {dragIndex === i
            ? 'relative z-10 bg-night-2'
            : ''}"
        >
          <button
            type="button"
            class="link shrink-0 cursor-grab touch-none !p-1.5 {dragIndex === i
              ? 'cursor-grabbing opacity-100'
              : 'opacity-50 group-focus-within:opacity-100 group-hover:opacity-100'} transition-opacity duration-150"
            title="Drag to reorder"
            aria-label="Reorder “{item.label}” (drag, or arrow keys)"
            onpointerdown={(e) => onGrabDown(e, i)}
            onpointermove={onGrabMove}
            onpointerup={onGrabEnd}
            onpointercancel={onGrabEnd}
            onkeydown={(e) => onGrabKey(e, i)}
          >
            {@render glyph("M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01")}
          </button>
          <input
            class={rowInput}
            type="text"
            aria-label="Question {i + 1}"
            bind:value={items[i].label}
            onblur={() => onRenameBlur(i)}
          />
          <button
            type="button"
            class="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[0.72rem] transition-colors {item.specify
              ? 'border-ember-line bg-ember-dim font-medium text-ember-2'
              : 'border-haze-soft bg-transparent text-faint hover:border-ember-line hover:text-ember'}"
            title={item.specify
              ? "A “yes” answer lets you list specifics — tap to turn off"
              : "Let a “yes” answer list specifics (like which medication)"}
            aria-label="List specifics on yes for “{item.label}”"
            aria-pressed={item.specify ?? false}
            onclick={() => toggleSpecify(i)}
          >
            {@render glyph("M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01")}
            Details
          </button>
          <button
            type="button"
            class="link shrink-0 !p-1.5 opacity-50 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 hover:!text-danger"
            title="Delete question"
            aria-label="Delete “{item.label}”"
            onclick={() => remove(i)}
          >
            {@render glyph("M18 6 6 18M6 6l12 12")}
          </button>
        </div>
      {/each}
    </div>

    <div class="flex items-center gap-1 py-[3px]">
      <input
        id="{uid}-new"
        class="{rowInput} placeholder:!text-faint"
        type="text"
        placeholder="Add a {label.toLowerCase()} question…"
        bind:value={draftNew}
        onkeydown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add();
          }
        }}
      />
      <button
        type="button"
        class="link !my-0 shrink-0 !px-2.5 !text-ember transition-opacity duration-150 hover:!text-ember-2 disabled:opacity-0"
        disabled={draftNew.trim() === ""}
        onclick={add}>Add</button
      >
    </div>

    {#if items.length > 0}
      <p class="muted small mt-2">
        Turn on <b class="font-medium text-muted">Details</b> for a question and answering it
        <b class="font-medium text-muted">yes</b> lets you list specifics in the entry — like which
        medication, entered as tags.
      </p>
    {/if}
  </div>

  {#if defaults}
    <button
      type="button"
      class="link !mt-2 !px-0 text-[0.8rem] !text-faint hover:!text-ember"
      title="Replace this list with the built-in {label.toLowerCase()} questions"
      onclick={restoreDefaults}>Restore defaults</button
    >
  {/if}
</div>
