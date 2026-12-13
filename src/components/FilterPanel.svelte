<script lang="ts">
  import type { CategoryId, Question } from "../models/types";
  import type { EntryCondition, FilterMetric } from "../search/search";

  /**
   * The entry list's filter panel: tags in use, plus conditions on checklist
   * answers ("Read a book: Yes") and reading levels ("Mood ≥ 6"). Everything
   * combines with AND; the list does the filtering.
   *
   * Built from the app's standard parts: the dusk panel and field labels of
   * Settings, the segmented control for either/or choices, chips for what is
   * active. A condition is composed in one inset box — what, how, Add — so the
   * choice is visible before it is applied.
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

  // The condition being composed: "metric:<id>" or "answer:<category>:<qid>".
  let pick = $state("");
  let op = $state<"atLeast" | "atMost">("atLeast");
  let level = $state(5);
  let answer = $state<"yes" | "no">("yes");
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

  function addCondition(): void {
    let c: EntryCondition;
    if (pickKind === "answer") {
      const [, category, qid] = pick.split(":");
      c = { kind: "answer", category: category as CategoryId, qid, state: answer };
    } else if (pickKind === "metric") {
      c = { kind: "metric", metric: pick.split(":")[1] as FilterMetric, op, value: level };
    } else return;
    // One condition per question, and per reading + direction: the new one wins.
    const key = conditionKey(c);
    conditions = [...conditions.filter((x) => conditionKey(x) !== key), c];
    pick = "";
    answer = "yes";
  }
  const stepLevel = (d: number) => (level = Math.min(10, Math.max(0, level + d)));

  function toggleTag(t: string): void {
    selectedTags = selectedTags.includes(t) ? selectedTags.filter((x) => x !== t) : [...selectedTags, t];
  }
  const active = $derived(selectedTags.length + conditions.length);

  const segItem =
    "seg-item !px-3 !py-1.5 aria-pressed:bg-ember-dim aria-pressed:font-semibold aria-pressed:text-ember-2";
</script>

<section class="filter-panel" aria-label="Filters">
  <header class="flex min-h-8 items-center justify-between gap-3">
    <h2 class="m-0 font-serif text-[1.15rem] font-medium text-ivory">Filters</h2>
    {#if active > 0}
      <button
        type="button"
        class="link !px-0 !py-1 text-[0.85rem]"
        onclick={() => {
          selectedTags = [];
          conditions = [];
        }}>Clear all filters</button
      >
    {/if}
  </header>

  <div>
    <span class="field-label !mt-3">Conditions</span>
    {#if conditions.length > 0}
      <div class="chips mt-2">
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

    <div class="builder">
      <select aria-label="Add a condition" bind:value={pick}>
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

      {#if pickKind !== ""}
        <div class="flex flex-wrap items-center gap-2.5">
          {#if pickKind === "answer"}
            <div class="seg" role="group" aria-label="Answer">
              <button type="button" class={segItem} aria-pressed={answer === "yes"} onclick={() => (answer = "yes")}>Yes</button>
              <button type="button" class={segItem} aria-pressed={answer === "no"} onclick={() => (answer = "no")}>No</button>
            </div>
          {:else}
            <div class="seg" role="group" aria-label="Comparison">
              <button type="button" class={segItem} aria-pressed={op === "atLeast"} onclick={() => (op = "atLeast")}>at least</button>
              <button type="button" class={segItem} aria-pressed={op === "atMost"} onclick={() => (op = "atMost")}>at most</button>
            </div>
            <div class="stepper" role="group" aria-label="Level">
              <button type="button" aria-label="Lower level" disabled={level <= 0} onclick={() => stepLevel(-1)}>−</button>
              <output aria-live="polite">{level}</output>
              <button type="button" aria-label="Raise level" disabled={level >= 10} onclick={() => stepLevel(1)}>+</button>
            </div>
          {/if}
          <button type="button" class="primary ml-auto h-9 !px-4 !py-0 text-[0.9rem]" onclick={addCondition}>Add condition</button>
        </div>
      {/if}
    </div>
  </div>

  {#if availableTags.length > 0}
    <div>
      <span class="field-label !mt-4">Tags</span>
      <div class="chips mt-2">
        {#each availableTags as t (t)}
          <button
            type="button"
            data-tag-filter={t}
            class="tag-pill"
            aria-pressed={selectedTags.includes(t)}
            onclick={() => toggleTag(t)}>{t}</button
          >
        {/each}
      </div>
    </div>
  {/if}
</section>

<style>
  /* Same surface as a Settings group. */
  .filter-panel {
    margin-bottom: 1.25rem;
    padding: 12px 18px 18px;
    border: 1px solid var(--color-haze);
    border-radius: var(--radius-md);
    background: var(--color-dusk);
  }

  /* The inset box a condition is composed in. */
  .builder {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-top: 8px;
    padding: 10px;
    border-radius: var(--radius-sm);
    background: var(--color-night-2);
  }
  .builder select {
    margin: 0;
    height: 40px;
    padding-top: 0;
    padding-bottom: 0;
  }

  /* − value + : two 36px buttons around the number, on the input surface. */
  .stepper {
    display: inline-flex;
    align-items: center;
    height: 36px;
    border: 1px solid var(--color-haze);
    border-radius: var(--radius-sm);
    background: var(--color-dusk);
  }
  .stepper button {
    width: 36px;
    height: 100%;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--color-muted);
    font-family: var(--font-mono);
    font-size: 1.05rem;
    line-height: 1;
  }
  .stepper button:hover:not(:disabled) {
    background: var(--color-dusk-2);
    color: var(--color-ember);
  }
  .stepper button:disabled {
    opacity: 0.3;
  }
  .stepper output {
    min-width: 2ch;
    text-align: center;
    font-family: var(--font-mono);
    font-size: 0.95rem;
    color: var(--color-ivory);
  }

  /* Tag toggles: the chip shape, outlined until picked. */
  .tag-pill {
    display: inline-flex;
    align-items: center;
    height: 32px;
    padding: 0 12px;
    border: 1px solid var(--color-haze);
    border-radius: 999px;
    background: transparent;
    color: var(--color-muted);
    font-size: 0.85rem;
  }
  .tag-pill::before {
    content: "#";
    opacity: 0.6;
  }
  .tag-pill:hover {
    background: transparent;
    border-color: var(--color-ember-line);
    color: var(--color-ivory);
  }
  .tag-pill[aria-pressed="true"] {
    border-color: var(--color-ember-line);
    background: var(--color-ember-dim);
    color: var(--color-ember-2);
  }
</style>
