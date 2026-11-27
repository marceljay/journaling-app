<script lang="ts">
  import type { CategoryId, Question } from "../models/types";
  import type { EntryCondition, FilterMetric } from "../search/search";

  /**
   * The entry list's filter panel: tags in use (AND), plus conditions on
   * checklist answers ("Read a book: Yes") and reading levels ("Mood ≥ 6").
   * All of it combines with AND; the list does the filtering.
   */
  interface Props {
    availableTags: string[];
    questionGroups: { id: CategoryId; label: string; questions: Question[] }[];
    selectedTags: string[];
    conditions: EntryCondition[];
  }
  let { availableTags, questionGroups, selectedTags = $bindable(), conditions = $bindable() }: Props = $props();

  const METRICS: { id: FilterMetric; label: string }[] = [
    { id: "mood", label: "Mood" },
    { id: "energy", label: "Energy" },
    { id: "sleep", label: "Sleep" },
    { id: "health", label: "Health" },
  ];

  // The condition being built: "metric:<id>" or "answer:<category>:<qid>".
  let pick = $state("");
  let op = $state<"atLeast" | "atMost">("atLeast");
  let level = $state(5);
  const pickKind = $derived(pick.split(":")[0] as "" | "metric" | "answer");

  function conditionLabel(c: EntryCondition): string {
    if (c.kind === "metric") {
      const name = METRICS.find((m) => m.id === c.metric)?.label ?? c.metric;
      return `${name} ${c.op === "atLeast" ? "≥" : "≤"} ${c.value}`;
    }
    const q = questionGroups.find((g) => g.id === c.category)?.questions.find((x) => x.id === c.qid);
    return `${q?.label ?? "Deleted question"}: ${c.state === "yes" ? "Yes" : "No"}`;
  }
  const conditionKey = (c: EntryCondition) =>
    c.kind === "metric" ? `m:${c.metric}:${c.op}` : `a:${c.category}:${c.qid}`;

  function add(c: EntryCondition): void {
    // One condition per question, and per reading + direction: the new one wins.
    const key = conditionKey(c);
    conditions = [...conditions.filter((x) => conditionKey(x) !== key), c];
    pick = "";
  }
  function addAnswer(state: "yes" | "no"): void {
    const [, category, qid] = pick.split(":");
    add({ kind: "answer", category: category as CategoryId, qid, state });
  }
  function addMetric(): void {
    const value = Math.min(10, Math.max(0, Number(level)));
    if (!Number.isFinite(value)) return;
    add({ kind: "metric", metric: pick.split(":")[1] as FilterMetric, op, value });
  }
  function toggleTag(t: string): void {
    selectedTags = selectedTags.includes(t) ? selectedTags.filter((x) => x !== t) : [...selectedTags, t];
  }
  const active = $derived(selectedTags.length + conditions.length);

  const sectionLabel = "m-0 font-mono text-[0.7rem] uppercase tracking-[0.1em] text-muted";
  const pill = "rounded-full border px-2.5 py-[3px] text-[0.85rem] leading-[1.4] transition-colors";
</script>

<div class="mb-5 flex flex-col gap-3 rounded-sm border border-haze-soft bg-night-2 px-3.5 py-3">
  <div class="flex flex-col gap-1.5">
    <p class={sectionLabel}>Conditions</p>
    {#if conditions.length > 0}
      <div class="flex flex-wrap items-center gap-1.5">
        {#each conditions as c (conditionKey(c))}
          <span class="chip">
            {conditionLabel(c)}
            <button
              type="button"
              class="chip-x"
              aria-label="Remove condition {conditionLabel(c)}"
              onclick={() => (conditions = conditions.filter((x) => x !== c))}>×</button
            >
          </span>
        {/each}
      </div>
    {/if}
    <div class="flex flex-wrap items-center gap-1.5">
      <select class="!my-0 min-w-0 flex-[1_1_12rem] !py-1.5" aria-label="Add a condition" bind:value={pick}>
        <option value="">Add a condition…</option>
        <optgroup label="Readings">
          {#each METRICS as m (m.id)}
            <option value="metric:{m.id}">{m.label} level</option>
          {/each}
        </optgroup>
        {#each questionGroups as g (g.id)}
          <optgroup label="{g.label} questions">
            {#each g.questions as q (q.id)}
              <option value="answer:{g.id}:{q.id}">{q.label}</option>
            {/each}
          </optgroup>
        {/each}
      </select>
      {#if pickKind === "answer"}
        <button type="button" class="secondary !my-0 !px-3 !py-1.5" onclick={() => addAnswer("yes")}>Yes</button>
        <button type="button" class="secondary !my-0 !px-3 !py-1.5" onclick={() => addAnswer("no")}>No</button>
      {:else if pickKind === "metric"}
        <select class="!my-0 w-auto !py-1.5" aria-label="Comparison" bind:value={op}>
          <option value="atLeast">at least</option>
          <option value="atMost">at most</option>
        </select>
        <input
          type="number"
          min="0"
          max="10"
          step="0.5"
          inputmode="decimal"
          aria-label="Level"
          class="!my-0 w-16 !py-1.5"
          bind:value={level}
        />
        <button type="button" class="secondary !my-0 !px-3 !py-1.5" onclick={addMetric}>Add</button>
      {/if}
    </div>
  </div>

  {#if availableTags.length > 0}
    <div class="flex flex-col gap-1.5">
      <p class={sectionLabel}>Tags</p>
      <div class="flex flex-wrap items-center gap-1.5">
        {#each availableTags as t (t)}
          <button
            type="button"
            data-tag-filter={t}
            class="{pill} {selectedTags.includes(t)
              ? 'border-ember-line bg-ember-dim text-ember'
              : 'border-haze-soft bg-transparent text-muted hover:border-ember-line hover:bg-transparent hover:text-ivory'}"
            aria-pressed={selectedTags.includes(t)}
            onclick={() => toggleTag(t)}
          >
            {t}
          </button>
        {/each}
      </div>
    </div>
  {/if}

  {#if active > 0}
    <button
      type="button"
      class="self-start border-none bg-transparent p-0.5 text-[0.85rem] text-ember hover:bg-transparent hover:text-ember-2"
      onclick={() => {
        selectedTags = [];
        conditions = [];
      }}
    >
      Clear all filters
    </button>
  {/if}
</div>
