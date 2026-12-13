<script lang="ts">
  import { Tabs } from "bits-ui";
  import TrendCard from "../components/TrendCard.svelte";
  import PageNav from "../components/PageNav.svelte";
  import InfoTip from "../components/InfoTip.svelte";
  import Toggle from "../components/Toggle.svelte";
  import { setTrendlineShown, trendlineShown } from "../lib/trendline.svelte";
  import {
    getChecklists,
    getDateLocale,
    getDayCutoff,
    getSickThreshold,
    getTimezone,
    getVault,
  } from "../state";
  import { journalDayOf, nowParts } from "../lib/datetime";
  import {
    computeStats,
    entryTrends,
    loggingHeatmap,
    periodCaption,
    periodWindow,
    sickDays,
    timeOfDay,
    weekdayCounts,
    type Period,
  } from "../stats/stats";
  import {
    computeCorrelations,
    computeMetricCorrelations,
    type MetricPairCorrelation,
    type QuestionCorrelations,
  } from "../stats/correlations";
  import { formatDuration } from "../lib/sleep";

  interface Props {
    onJournal: () => void;
    onStats: () => void;
    /** Open the full-page chart for one metric. */
    onOpenTrend: (metric: string) => void;
  }
  let { onJournal, onStats, onOpenTrend }: Props = $props();

  const entries = getVault().entries;
  const cutoff = getDayCutoff();
  const stats = computeStats(entries, getChecklists(), cutoff);

  // In-page search: filter which sections show by keyword. Keeps the same
  // collapsible search affordance as the list, scoped to this page.
  let query = $state("");
  const q = $derived(query.trim().toLowerCase());
  const SEC = {
    averages: "average readings mood energy sleep health scores",
    sleep: "sleep bed nights duration",
    tags: "most-used tags hashtags",
    trends: "trends period week month quarter sparkline entries points",
    timeOfDay: "time of day hour morning afternoon evening energy dip rhythm",
    metricCorr: "reading correlations metric pairs mood energy sleep health",
    habitCorr: "habit correlations questions checklist",
    logging: "logging weekday heatmap frequency",
    checklist: "checklist answers questions yes no",
    details: "question details specifics checklist tags listed",
    sick: "sick days health illness threshold year",
  };
  const show = (kw: string) => q === "" || kw.includes(q);
  const anyMatch = $derived(q === "" || Object.values(SEC).some((k) => k.includes(q)));

  const PERIODS: { value: Period; label: string }[] = [
    { value: "week", label: "Week" },
    { value: "month", label: "Month" },
    { value: "quarter", label: "Quarter" },
  ];
  let period = $state<Period>("week");
  // Per-entry trend: every entry is its own point (no same-day averaging).
  const trends = $derived(entryTrends(entries, period, cutoff));
  const caption = $derived(periodCaption(period));
  // Same window the trends were computed over, for the cards' date labels.
  const trendAxis = $derived(periodWindow(period));
  const showTrendline = $derived(trendlineShown());

  const tod = $derived(timeOfDay(entries));

  function fmtHour(h: number): string {
    const ap = h < 12 ? "am" : "pm";
    return `${h % 12 === 0 ? 12 : h % 12}${ap}`;
  }

  const weekday = $derived(weekdayCounts(entries, cutoff));
  const maxWeekday = $derived(Math.max(1, ...weekday.map((d) => d.count)));
  const heatmapCols = $derived(loggingHeatmap(entries, 16, cutoff));

  const correlations = $derived(computeCorrelations(entries, { questions: getChecklists(), cutoff }));
  const metricCorrelations = $derived(computeMetricCorrelations(entries));

  // The top habits, grouped under their category (so a run of Sleep questions
  // reads under one "Sleep questions" heading instead of repeating the label on
  // every row). Categories are ordered by their strongest habit; within a
  // category the groups keep their strength order.
  const habitGroups = $derived.by(() => {
    const byCat = new Map<string, { label: string; items: QuestionCorrelations[] }>();
    for (const g of correlations.groups.slice(0, 8)) {
      const e = byCat.get(g.category) ?? { label: g.categoryLabel, items: [] };
      e.items.push(g);
      byCat.set(g.category, e);
    }
    return [...byCat.values()].sort((a, b) => (b.items[0]?.maxAbsR ?? 0) - (a.items[0]?.maxAbsR ?? 0));
  });

  // Checklist answers, most-answered first; collapsed to the top few with a
  // fade-out until expanded.
  const CHECKLIST_PREVIEW = 3;
  const checklistSorted = $derived(
    [...stats.checklist].sort((a, b) => b.yes + b.no - (a.yes + a.no)),
  );
  // Sick days: journal days whose average Health is below the threshold
  // set in Settings → Statistics.
  const sickThreshold = getSickThreshold();
  const sickToday = journalDayOf(nowParts(getTimezone()), cutoff);
  const sickYears = sickDays(entries, sickThreshold, sickToday, cutoff);
  const pct = (x: number) => `${(x * 100).toFixed(x < 0.1 ? 1 : 0)}%`;

  // Questions whose "yes" answers listed details (Question.specify).
  const withDetails = $derived(stats.checklist.filter((c) => c.details.length > 0));
  const DETAILS_PREVIEW = 8;
  let detailsOpen = $state<Record<string, boolean>>({});
  let checklistOpen = $state(false);
  const checklistVisible = $derived(
    checklistOpen ? checklistSorted : checklistSorted.slice(0, CHECKLIST_PREVIEW),
  );
  const checklistRest = $derived(Math.max(0, checklistSorted.length - CHECKLIST_PREVIEW));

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

{#snippet metricPairRow(p: MetricPairCorrelation)}
  {@const up = (p.r ?? 0) >= 0}
  <div
    class="grid grid-cols-[10rem_1fr_auto] items-center gap-3 border-b border-haze-soft py-2 last:border-none max-[460px]:grid-cols-[1fr_auto]"
    title={p.r === null
      ? `${p.a} × ${p.b}: not enough data (${p.n} co-rated entries)`
      : `${p.a} × ${p.b}: r ${p.r.toFixed(2)} over ${p.n} co-rated entries`}
  >
    <span class="text-[0.9rem] text-ivory">{p.a} <span class="text-faint">×</span> {p.b}</span>
    <span class="h-[7px] overflow-hidden rounded-full bg-haze max-[460px]:hidden">
      <span
        class="block h-full rounded-full"
        style:width={p.r === null ? "0%" : `${Math.round(Math.abs(p.r) * 100)}%`}
        style:background={up ? "var(--color-ember)" : "var(--color-cool)"}
      ></span>
    </span>
    {#if p.r === null}
      <span class="whitespace-nowrap font-mono text-[0.78rem] text-faint">
        – · {p.n} {p.n === 1 ? "entry" : "entries"}
      </span>
    {:else}
      <span
        class="whitespace-nowrap font-mono text-[0.78rem]"
        class:text-ember={up}
        class:text-cool={!up}
        class:opacity-60={Math.abs(p.r) < 0.3}
      >
        {up ? "▲" : "▼"} {p.r.toFixed(2)} · {p.n} {p.n === 1 ? "entry" : "entries"}
      </span>
    {/if}
  </div>
{/snippet}

{#snippet corrGroup(g: QuestionCorrelations)}
  <div class="border-b border-haze-soft py-2.5 last:border-none">
    <b class="mb-1.5 block text-[0.9rem] font-semibold text-ivory">{g.question}</b>
    <div class="grid grid-cols-4 gap-2 max-[560px]:grid-cols-2">
      {#each g.cells as c (c.metric)}
        {@const up = (c.r ?? 0) >= 0}
        <div class="rounded-sm border border-haze-soft bg-night-2 px-2 py-1.5" title={c.r === null ? `${c.metric}: not enough data (${c.n} answered pairs)` : `${c.metric}: r ${c.r.toFixed(2)} over ${c.n} answered pairs`}>
          <div class="flex items-baseline justify-between gap-1.5">
            <span class="text-[0.68rem] uppercase tracking-[0.1em] text-muted">{c.metric}</span>
            {#if c.r === null}
              <span class="font-mono text-[0.78rem] text-faint">–</span>
            {:else}
              <span
                class="whitespace-nowrap font-mono text-[0.78rem]"
                class:text-ember={up}
                class:text-cool={!up}
                class:opacity-60={Math.abs(c.r) < 0.3}
              >
                {up ? "▲" : "▼"} {c.r.toFixed(2)}
              </span>
            {/if}
          </div>
          <span class="mt-1.5 block h-[4px] overflow-hidden rounded-full bg-haze">
            <span
              class="block h-full rounded-full"
              style:width={c.r === null ? "0%" : `${Math.round(Math.abs(c.r) * 100)}%`}
              style:background={up ? "var(--color-ember)" : "var(--color-cool)"}
            ></span>
          </span>
        </div>
      {/each}
    </div>
  </div>
{/snippet}

<div>
  <PageNav {onJournal} {onStats} active="stats" bind:query placeholder="Search stats…" label="Search stats" />

  {#if stats.count === 0}
    <p class="p-12 text-center font-serif text-[1.1rem] text-muted">
      No entries yet — your statistics will appear here.
    </p>
  {:else}
    {#if q === ""}
      <p class="mb-4 font-serif text-[1.05rem]">
        <b class="text-ember">{stats.count}</b> entr{stats.count === 1 ? "y" : "ies"} · {span}
      </p>
    {/if}

    {#if show(SEC.trends)}
    <fieldset class="settings-section">
      <legend>Trends</legend>
      <div class="flex items-center justify-between gap-3">
        <div class="font-mono text-[0.7rem] uppercase tracking-[0.18em] text-faint">{caption}</div>
        <Tabs.Root bind:value={period}>
          <Tabs.List class="seg" aria-label="Period">
            {#each PERIODS as p (p.value)}
              <Tabs.Trigger
                value={p.value}
                class="seg-item data-[state=active]:bg-ember-dim data-[state=active]:font-semibold data-[state=active]:text-ember-2"
              >
                {p.label}
              </Tabs.Trigger>
            {/each}
          </Tabs.List>
        </Tabs.Root>
      </div>
      <p class="muted small mt-1 mb-0">
        One point per entry, spaced by time — entries hours apart sit close, days apart sit far.
        Expand a chart to zoom and pan across your whole journal.
      </p>
      <div class="mt-2 flex items-center justify-between gap-3">
        <span class="setting-label">
          Trendline
          <InfoTip label="About the trendline">
            Overlays a smoothed <b class="font-semibold text-ivory">moving average</b> — a cool-toned line that reads
            through the day-to-day noise to the underlying drift. It needs a handful of points to mean anything, so it
            stays hidden on charts with only a few.
          </InfoTip>
        </span>
        <Toggle checked={showTrendline} onchange={() => setTrendlineShown(!showTrendline)} label="Show trendline" />
      </div>
      <div class="mt-3 grid grid-cols-2 gap-3.5 max-[460px]:grid-cols-1">
        {#each trends as t (t.label)}
          <TrendCard trend={t} axis={trendAxis} {showTrendline} dateLocale={getDateLocale()} onExpand={() => onOpenTrend(t.label)} />
        {/each}
      </div>
    </fieldset>
    {/if}

    {#if show(SEC.averages)}
      <fieldset class="settings-section">
        <legend>Average readings</legend>
        {#each stats.metrics as m (m.label)}
          {@render bar(m.label, m.avg === null ? "—" : m.avg.toFixed(1), m.avg === null ? null : m.avg / 10)}
        {/each}
      </fieldset>
    {/if}

    {#if show(SEC.sleep)}
      <fieldset class="settings-section">
        <legend>Sleep</legend>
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
        {#if stats.naps.count > 0}
          <p class="muted small mb-0 mt-1.5">
            Napped on {stats.naps.days} of {stats.naps.totalDays} days{stats.naps.avgMinutes === null
              ? ""
              : ` · ${formatDuration(Math.round(stats.naps.avgMinutes))} average nap`} · fell asleep {stats.naps
              .fellAsleep.yes}×{stats.naps.fellAsleep.almost > 0 ? `, almost ${stats.naps.fellAsleep.almost}×` : ""}{stats
              .naps.fellAsleep.no > 0
              ? `, not ${stats.naps.fellAsleep.no}×`
              : ""}
          </p>
        {/if}
      </fieldset>
    {/if}

    {#if show(SEC.tags)}
      <fieldset class="settings-section">
        <legend>Most-used tags</legend>
        {#if stats.topTags.length === 0}
          <p class="muted">No tags yet.</p>
        {:else}
          <div class="chips">
            {#each stats.topTags as t (t.tag)}
              <span class="chip">#{t.tag}<b class="chip-count">{t.count}</b></span>
            {/each}
          </div>
        {/if}
      </fieldset>
    {/if}

    {#if show(SEC.timeOfDay)}
    <fieldset class="settings-section">
      <legend>Time of day</legend>
      <p class="muted">
        Average reading by the hour you logged it, across every entry — where mood, energy or health
        tend to dip or peak over the day. Sleep isn’t shown; its score is last night’s, not the log time’s.
      </p>
      <div class="mt-3 flex flex-col gap-4">
        {#each tod as m (m.label)}
          {@const maxAvg = Math.max(1, ...m.hours.map((h) => h.avg ?? 0))}
          <div>
            <div class="mb-1.5 flex items-baseline justify-between">
              <span class="text-[0.72rem] uppercase tracking-[0.1em] text-muted">{m.label}</span>
              <span class="font-mono text-[0.78rem] text-ember">{m.avg === null ? "—" : `avg ${m.avg.toFixed(1)}`}</span>
            </div>
            <div class="flex h-14 items-end gap-[2px]">
              {#each m.hours as h (h.hour)}
                <div
                  class="flex-1 rounded-t-[2px] {h.avg === null ? 'bg-haze-soft' : 'bg-ember'}"
                  style:height={h.avg === null ? "2px" : `${Math.max(6, (h.avg / maxAvg) * 100)}%`}
                  title={h.avg === null
                    ? `${fmtHour(h.hour)}: no entries`
                    : `${fmtHour(h.hour)} · avg ${h.avg.toFixed(1)} · ${h.n} entr${h.n === 1 ? "y" : "ies"}`}
                ></div>
              {/each}
            </div>
            <div class="mt-1 flex justify-between font-mono text-[0.62rem] text-faint">
              <span>12am</span><span>6am</span><span>12pm</span><span>6pm</span><span>11pm</span>
            </div>
          </div>
        {/each}
      </div>
    </fieldset>
    {/if}

    {#if show(SEC.metricCorr)}
    <fieldset class="settings-section">
      <legend>
        Reading correlations
        <InfoTip label="How to read these numbers">
          <span class="block">
            The number is a <b class="font-semibold">correlation</b>, from −1 to +1. It says how
            strongly two things moved together — not that one caused the other.
          </span>
          <span class="mt-1.5 block"><b class="font-semibold text-ivory">▲</b> both rise and fall together.</span>
          <span class="block"><b class="font-semibold text-ivory">▼</b> one rises as the other falls.</span>
          <span class="mt-1.5 block">
            <b class="font-semibold text-ivory">0</b> no relationship, <b class="font-semibold text-ivory">1</b>
            a perfect one. Under 0.3 is faint — shown dimmed.
          </span>
          <span class="mt-1.5 block">
            The entry count is how much it rests on. A strong number over few entries is most likely
            coincidence.
          </span>
        </InfoTip>
      </legend>
      <p class="muted">
        How your four readings move together, every pairing. A positive value means the two tend to rise
        and fall on the same days; “–” means too few entries rated both.
      </p>
      {#if metricCorrelations.insufficient}
        <p class="muted">
          Not enough data yet — a pairing needs at least {metricCorrelations.minN} days with both readings
          rated.
        </p>
      {:else}
        {#each metricCorrelations.pairs as p (p.a + p.b)}
          {@render metricPairRow(p)}
        {/each}
      {/if}
    </fieldset>
    {/if}

    {#if show(SEC.habitCorr)}
    <fieldset class="settings-section">
      <legend>
        Habit correlations
        <InfoTip label="How to read these numbers">
          <span class="block">
            The number is a <b class="font-semibold">correlation</b>, from −1 to +1, between answering
            <b class="font-semibold text-ivory">yes</b> and that reading.
          </span>
          <span class="mt-1.5 block"><b class="font-semibold text-ivory">▲</b> the reading tends to be higher on yes-days.</span>
          <span class="block"><b class="font-semibold text-ivory">▼</b> it tends to be lower.</span>
          <span class="mt-1.5 block">
            <b class="font-semibold text-ivory">0</b> no relationship, <b class="font-semibold text-ivory">1</b>
            a perfect one. Under 0.3 is faint — shown dimmed. “–” means too few answers to say anything.
          </span>
          <span class="mt-1.5 block">
            This is a hint, not a finding: it can’t tell cause from coincidence, and checking many habits
            at once will throw up some by chance.
          </span>
        </InfoTip>
      </legend>
      <p class="muted">
        How each habit relates to all four readings. A positive value means the habit tends to go with a
        higher score; “–” means too little data for that pair. Suggestive only — small samples and many
        comparisons throw up false signals.
      </p>
      {#if correlations.insufficient}
        <p class="muted">
          Not enough answered questions yet — a pair needs at least {correlations.minN} yes/no answers (don’t-know
          is excluded).
        </p>
      {:else if correlations.groups.length === 0}
        <p class="muted">No notable correlations so far.</p>
      {:else}
        {#each habitGroups as grp (grp.label)}
          <div class="mb-1.5 mt-4 font-mono text-[0.68rem] uppercase tracking-[0.12em] text-faint first:mt-1">
            {grp.label} questions
          </div>
          {#each grp.items as g (g.category + ":" + g.qid)}
            {@render corrGroup(g)}
          {/each}
        {/each}
      {/if}
    </fieldset>
    {/if}

    {#if show(SEC.logging)}
    <fieldset class="settings-section">
      <legend>Logging</legend>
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
    </fieldset>
    {/if}

    {#if show(SEC.checklist)}
    <fieldset class="settings-section">
      <legend>Checklist answers</legend>
      {#if stats.checklist.length === 0}
        <p class="muted">Nothing answered yet.</p>
      {:else}
        <div
          class={checklistOpen || checklistRest === 0
            ? ""
            : "[mask-image:linear-gradient(to_bottom,black_45%,transparent)]"}
        >
          {#each checklistVisible as c (c.category + ":" + c.id)}
            {@render bar(
              `${c.label} · ${c.categoryLabel}`,
              c.pct === null ? "—" : `${Math.round(c.pct * 100)}% · ${c.yes}/${c.yes + c.no}`,
              c.pct,
            )}
          {/each}
        </div>
        {#if checklistRest > 0}
          <button
            type="button"
            class="py-1.5 text-left text-[0.85rem] text-ember hover:text-ember-2"
            onclick={() => (checklistOpen = !checklistOpen)}
          >
            {checklistOpen ? "Show fewer" : `Show ${checklistRest} more`}
          </button>
        {/if}
      {/if}
    </fieldset>
    {/if}

    {#if show(SEC.sick)}
      <fieldset class="settings-section">
        <legend>
          Sick days
          <InfoTip label="About sick days">
            A day counts as sick when the average of its Health scores is below the threshold. Days without a Health
            score are unknown: "of rated days" uses only the days you scored, "of the year" divides the logged count by
            the whole year (so far, for this year), and the estimate assumes the unscored days were like the scored
            ones.
          </InfoTip>
        </legend>
        <p class="muted">
          Days averaging Health below {Math.round(sickThreshold * 10) / 10} of 10 ({Math.round(sickThreshold * 10)}%).
          Change the threshold in Settings → Statistics.
        </p>
        {#if sickYears.length === 0}
          <p class="muted">No Health scores yet.</p>
        {:else}
          <div class="mt-3 flex flex-col gap-3">
            {#each sickYears as y (y.year)}
              <div class="rounded-sm border border-haze-soft px-3 py-2.5">
                <div class="flex items-baseline justify-between gap-3">
                  <span class="font-serif text-[1.05rem]">{y.year}</span>
                  <span class="font-mono text-[0.95rem]"
                    >{y.sick} sick day{y.sick === 1 ? "" : "s"}</span
                  >
                </div>
                <dl class="m-0 mt-1.5 grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 text-[0.85rem] text-muted">
                  <dt>of rated days ({y.rated})</dt>
                  <dd class="m-0 text-right font-mono">{y.shareOfRated === null ? "—" : pct(y.shareOfRated)}</dd>
                  <dt>of the year ({y.daysInScope} days{y.year === Number(sickToday.slice(0, 4)) ? " so far" : ""})</dt>
                  <dd class="m-0 text-right font-mono">{pct(y.shareOfYear)}</dd>
                  {#if y.rated < y.daysInScope && y.estimated !== null}
                    <dt>estimated, if unrated days were alike</dt>
                    <dd class="m-0 text-right font-mono">≈ {Math.round(y.estimated)} days</dd>
                  {/if}
                </dl>
              </div>
            {/each}
          </div>
        {/if}
      </fieldset>
    {/if}

    {#if show(SEC.details) && withDetails.length > 0}
      <fieldset class="settings-section">
        <legend>Question details</legend>
        {#each withDetails as c (c.category + ":" + c.id)}
          {@const key = c.category + ":" + c.id}
          {@const all = detailsOpen[key]}
          <div class="mb-4 last:mb-0">
            <p class="m-0 text-[0.92rem]">
              {c.label} <span class="text-muted">· {c.categoryLabel}</span>
            </p>
            <p class="m-0 mb-1.5 font-mono text-[0.75rem] text-muted">
              details on {c.detailDays} of {c.yes} “yes” day{c.yes === 1 ? "" : "s"}
            </p>
            <div class="chips">
              {#each all ? c.details : c.details.slice(0, DETAILS_PREVIEW) as d (d.tag)}
                <span class="chip">{d.tag}<b class="chip-count">{d.count}</b></span>
              {/each}
              {#if c.details.length > DETAILS_PREVIEW}
                <button
                  type="button"
                  class="text-[0.85rem] text-ember hover:text-ember-2"
                  onclick={() => (detailsOpen[key] = !all)}
                >
                  {all ? "Show fewer" : `+${c.details.length - DETAILS_PREVIEW} more`}
                </button>
              {/if}
            </div>
          </div>
        {/each}
      </fieldset>
    {/if}

    {#if !anyMatch}
      <p class="p-8 text-center font-serif text-[1.05rem] text-muted">No sections match “{query}”.</p>
    {/if}
  {/if}
</div>
