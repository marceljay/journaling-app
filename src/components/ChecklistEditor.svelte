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
</script>

<div class="mt-3">
  {#if items.length === 0}
    <p class="muted small">No questions for {label} yet — add one below.</p>
  {/if}

  <div class="flex flex-col gap-1.5">
    {#each items as item, i (item.id)}
      <div class="flex items-center gap-1.5">
        <span class="flex min-w-0 flex-1 flex-col gap-0.5">
          <input
            class="!mt-0 min-w-0 text-[0.9rem]"
            type="text"
            aria-label="Question {i + 1}"
            bind:value={items[i].label}
            onblur={() => onRenameBlur(i)}
          />
          <span class="pl-1 font-mono text-[0.68rem] text-faint" title="Stable question id — answers are keyed to this"
            >id: {item.id}</span
          >
        </span>
        <button
          type="button"
          class="link !px-2 !py-2 disabled:opacity-30"
          title="Move up"
          aria-label="Move up"
          disabled={i === 0}
          onclick={() => move(i, -1)}>↑</button
        >
        <button
          type="button"
          class="link !px-2 !py-2 disabled:opacity-30"
          title="Move down"
          aria-label="Move down"
          disabled={i === items.length - 1}
          onclick={() => move(i, 1)}>↓</button
        >
        <button
          type="button"
          class="link !px-2 !py-2 hover:!text-danger"
          title="Delete question"
          aria-label="Delete question"
          onclick={() => remove(i)}>✕</button
        >
      </div>
    {/each}
  </div>

  <div class="mt-2.5 flex items-center gap-2">
    <input
      id="{uid}-new"
      class="!mt-0 min-w-0 flex-1 text-[0.9rem]"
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
    <button type="button" class="secondary !my-0 whitespace-nowrap" onclick={add} disabled={draftNew.trim() === ""}
      >Add</button
    >
  </div>

  {#if defaults}
    <button type="button" class="link !mt-2 !px-0 text-[0.85rem]" onclick={restoreDefaults}>Restore defaults</button>
  {/if}
</div>
