<script lang="ts">
  import { untrack } from "svelte";
  import { CATEGORIES, DEFAULT_QUESTIONS, type CategoryId } from "../models/types";
  import { getCategoryQuestions, setCategoryQuestions } from "../state";

  /**
   * Edit one category's yes/no question set. Seeded once from the store (the
   * parent remounts this via {#key category} on category switch), and persisted
   * on every structural change and on input blur — matching the immediate-flush
   * pattern of the other Settings controls without a save on each keystroke.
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
  let items = $state<string[]>(untrack(() => getCategoryQuestions(category)));
  let draftNew = $state("");

  function commit() {
    void setCategoryQuestions(
      category,
      items.map((s) => s.trim()).filter((s) => s !== ""),
    );
  }

  function add() {
    const label = draftNew.trim();
    if (!label) return;
    items.push(label);
    draftNew = "";
    commit();
  }

  function onRenameBlur(i: number) {
    if (items[i].trim() === "") items.splice(i, 1);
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
    items = [...defaults];
    commit();
  }
</script>

<div class="mt-3">
  {#if items.length === 0}
    <p class="muted small">No questions for {label} yet — add one below.</p>
  {/if}

  <div class="flex flex-col gap-1.5">
    {#each items as _item, i (i)}
      <div class="flex items-center gap-1.5">
        <input
          class="!mt-0 min-w-0 flex-1 text-[0.9rem]"
          type="text"
          aria-label="Question {i + 1}"
          bind:value={items[i]}
          onblur={() => onRenameBlur(i)}
        />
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
