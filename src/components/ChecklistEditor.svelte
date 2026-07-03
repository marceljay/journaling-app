<script lang="ts">
  import { untrack } from "svelte";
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
   * the entry shows Yes/No/— the editor shows reorder/delete controls. Labels
   * edit in place through borderless inputs that only look like fields on
   * hover/focus.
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
      items.map((q) => ({ id: q.id, label: q.label.trim() })).filter((q) => q.label !== ""),
    );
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

  function restoreDefaults() {
    if (!defaults) return;
    items = defaults.map((q) => ({ ...q }));
    commit();
  }

  const rowInput =
    "!m-0 min-w-0 flex-1 rounded-sm !border-transparent !bg-transparent !px-2 !py-[7px] text-[0.95rem] hover:!bg-night-2 focus:!border-ember-line focus:!bg-night-2";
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
    {#each items as item, i (item.id)}
      <div class="group flex items-center gap-0.5 border-b border-haze-soft py-[3px]">
        <input
          class={rowInput}
          type="text"
          aria-label="Question {i + 1}"
          bind:value={items[i].label}
          onblur={() => onRenameBlur(i)}
        />
        <div
          class="flex shrink-0 items-center opacity-50 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100"
        >
          <button
            type="button"
            class="link !p-1.5 disabled:opacity-25"
            title="Move up"
            aria-label="Move “{item.label}” up"
            disabled={i === 0}
            onclick={() => move(i, -1)}
          >
            {@render glyph("m18 15-6-6-6 6")}
          </button>
          <button
            type="button"
            class="link !p-1.5 disabled:opacity-25"
            title="Move down"
            aria-label="Move “{item.label}” down"
            disabled={i === items.length - 1}
            onclick={() => move(i, 1)}
          >
            {@render glyph("m6 9 6 6 6-6")}
          </button>
          <button
            type="button"
            class="link !p-1.5 hover:!text-danger"
            title="Delete question"
            aria-label="Delete “{item.label}”"
            onclick={() => remove(i)}
          >
            {@render glyph("M18 6 6 18M6 6l12 12")}
          </button>
        </div>
      </div>
    {/each}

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
