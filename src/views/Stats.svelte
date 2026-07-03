<script lang="ts">
  import { Tabs } from "bits-ui";
  import Sparkline from "../components/Sparkline.svelte";
  import { getDateLocale, getVault } from "../state";
  import {
    computeStats,
    loggingHeatmap,
    metricSeries,
    periodCaption,
    weekdayCounts,
    type Period,
  } from "../stats/stats";
  import { computeCorrelations, type Correlation } from "../stats/correlations";
  import { formatDuration } from "../lib/sleep";

  const entries = getVault().entries;
  const stats = computeStats(entries);

  const PERIODS: { value: Period; label: string }[] = [
    { value: "week", label: "Week" },
    { value: "month", label: "Month" },
    { value: "quarter", label: "Quarter" },
  ];
  let period = $state<Period>("week");
  const series = $derived(metricSeries(entries, period));
  const caption = $derived(periodCaption(period));

  const weekday = $derived(weekdayCounts(entries));
  const maxWeekday = $derived(Math.max(1, ...weekday.map((d) => d.count)));
  const heatmapCols = $derived(loggingHeatmap(entries, 16));

  const correlations = $derived(computeCorrelations(entries));

  function prettyDate(date: string): string {
    return new Date(`${date}T00:00`).toLocaleDateString(getDateLocale(), {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  const span = $derived(
    stats.firstDate === stats.lastDate
      ? prettyDate(stats.firstDate!)
      : `${prettyDate(stats.firstDate!)} – ${prettyDate(stats.lastDate!)}`,
  );
</script>

{#snippet bar(label: string, value: string, pct: number | null)}
  <div class="grid grid-cols-[8.5rem_1fr_auto] items-center gap-3 py-[7px] max-[460px]:grid-cols-[6.5rem_1fr_auto] max-[460px]:gap-2">
    <span class="overflow-hidden text-ellipsis text-[0.9rem] text-ivory max-[460px]:text-[0.82rem]">{label}</span>
    <span class="h-[7px] overflow-hidden rounded-full bg-haze">
      <span
        class="block h-full rounded-full"
        style:width={pct === null ? "0%" : `${Math.round(pct * 100)}%`}
        style:background="linear-gradient(90deg, var(--color-ember), var(--color-ember-2))"
      ></span>
    </span>
    <span class="whitespace-nowrap text-right font-mono text-[0.8rem] text-muted">{value}</span>
  </div>
{/snippet}

{#snippet corrRow(c: Correlation)}
  {@const up = c.r >= 0}
  <div class="grid grid-cols-[1fr_64px_auto] items-center gap-3 border-b border-haze-soft py-2 last:border-none max-[460px]:grid-cols-[1fr_auto]">
    <span class="text-[0.9rem] text-ivory"><b class="font-semibold">{c.question}</b> · {c.metric}</span>
    <span class="h-[7px] overflow-hidden rounded-full bg-haze max-[460px]:hidden">
      <span
        class="block h-full rounded-full"
        style:width={`${Math.round(Math.abs(c.r) * 100)}%`}
        style:background={up ? "var(--color-ember)" : "var(--color-cool)"}
      ></span>
    </span>
    <span class="whitespace-nowrap font-mono text-[0.78rem]" class:text-ember={up} class:text-cool={!up}>
      {up ? "▲" : "▼"} {c.r.toFixed(2)} · n{c.n}
    </span>
  </div>
{/snippet}

<div>
  {#if stats.count === 0}
    <p class="p-12 text-center font-serif text-[1.1rem] text-muted">
      No entries yet — your statistics will appear here.
    </p>
  {:else}
    <p class="mb-4 font-serif text-[1.05rem]">
      <b class="text-ember">{stats.count}</b> entr{stats.count === 1 ? "y" : "ies"} · {span}
    </p>

    <section class="settings-section">
      <h3>Average readings</h3>
      {#each stats.metrics as m (m.label)}
        {@render bar(m.label, m.avg === null ? "—" : m.avg.toFixed(1), m.avg === null ? null : m.avg / 10)}
      {/each}
    </section>

    <section class="settings-section">
      <h3>Sleep</h3>
      {#if stats.avgInBedMins === null}
        <p class="muted">No nights with both times logged yet.</p>
      {:else}
        <p class="font-serif text-[1.05rem]">
          <b class="text-ember">{formatDuration(stats.avgInBedMins)}</b> average in bed · {stats.nightsLogged} night{stats.nightsLogged ===
          1
            ? ""
            : "s"} logged
        </p>
      {/if}
    </section>

    <section class="settings-section">
      <h3>Last-night habits</h3>
      {#if stats.checklist.length === 0}
        <p class="muted">Nothing answered yet.</p>
      {:else}
        {#each stats.checklist as c (c.label)}
          {@render bar(
            c.label,
            c.pct === null ? "—" : `${Math.round(c.pct * 100)}% · ${c.yes}/${c.yes + c.no}`,
            c.pct,
          )}
        {/each}
      {/if}
    </section>

    <section class="settings-section">
      <h3>Most-used tags</h3>
      {#if stats.topTags.length === 0}
        <p class="muted">No tags yet.</p>
      {:else}
        <div class="chips">
          {#each stats.topTags as t (t.tag)}
            <span class="chip">#{t.tag}<b class="chip-count">{t.count}</b></span>
          {/each}
        </div>
      {/if}
    </section>

    <section class="settings-section">
      <div class="mb-1.5 flex items-center justify-between gap-3">
        <h3 class="!m-0">Trends</h3>
        <Tabs.Root bind:value={period}>
          <Tabs.List
            class="inline-flex overflow-hidden rounded-lg border border-haze"
            aria-label="Period"
          >
            {#each PERIODS as p (p.value)}
              <Tabs.Trigger
                value={p.value}
                class="border-l border-haze bg-night-2 px-4 py-1.5 text-[0.8rem] text-muted first:border-l-0 hover:bg-dusk-2 hover:text-ivory data-[state=active]:bg-ember-dim data-[state=active]:font-semibold data-[state=active]:text-ember-2"
              >
                {p.label}
              </Tabs.Trigger>
            {/each}
          </Tabs.List>
        </Tabs.Root>
      </div>
      <div class="font-mono text-[0.7rem] uppercase tracking-[0.18em] text-faint">{caption}</div>
      <div class="mt-3 grid grid-cols-2 gap-3.5 max-[460px]:grid-cols-1">
        {#each series as s (s.label)}
          <div class="rounded-sm border border-haze-soft bg-night-2 px-3.5 pb-2 pt-3 text-ember">
            <div class="mb-1.5 flex items-baseline justify-between">
              <span class="text-[0.72rem] uppercase tracking-[0.1em] text-muted">{s.label}</span>
              <span class="font-mono text-[0.78rem] text-ember">{s.avg === null ? "—" : `avg ${s.avg.toFixed(1)}`}</span>
            </div>
            <Sparkline values={s.values} />
          </div>
        {/each}
      </div>
    </section>

    <section class="settings-section">
      <h3>Habit correlations</h3>
      <p class="muted">
        How last-night habits relate to your readings. A positive value means the habit tends to go with a
        higher score. Suggestive only — small samples and many comparisons throw up false signals.
      </p>
      {#if correlations.insufficient}
        <p class="muted">
          Not enough answered questions yet — a pair needs at least {correlations.minN} yes/no answers (don’t-know
          is excluded).
        </p>
      {:else if correlations.results.length === 0}
        <p class="muted">No notable correlations so far.</p>
      {:else}
        {#each correlations.results.slice(0, 12) as c (c.question + c.metric)}
          {@render corrRow(c)}
        {/each}
      {/if}
    </section>

    <section class="settings-section">
      <h3>Logging</h3>
      <p class="muted">Entries by weekday — shorter bars are the days you log least.</p>
      {#each weekday as d (d.label)}
        {@render bar(d.label, String(d.count), d.count / maxWeekday)}
      {/each}
      <p class="muted small my-4">Last 16 weeks</p>
      <div class="overflow-x-auto pb-1">
        <div class="grid w-max grid-flow-col grid-rows-7 gap-[3px] [grid-auto-columns:13px]">
          {#each heatmapCols as col, ci (ci)}
            {#each col as cell, ri (ri)}
              <div
                class="h-[13px] w-[13px] rounded-[3px]"
                class:bg-haze-soft={!cell.future && cell.count === 0}
                class:bg-ember={!cell.future && cell.count > 0}
                class:bg-transparent={cell.future}
                title={cell.future
                  ? cell.date
                  : `${cell.date}: ${cell.count ? `${cell.count} entr${cell.count === 1 ? "y" : "ies"}` : "not logged"}`}
              ></div>
            {/each}
          {/each}
        </div>
      </div>
    </section>
  {/if}
</div>
