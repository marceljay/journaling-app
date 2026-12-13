<script lang="ts">
  import MoodFaceIcon from "../components/icons/MoodFaceIcon.svelte";
  import BoltIcon from "../components/icons/BoltIcon.svelte";
  import MoonIcon from "../components/icons/MoonIcon.svelte";
  import HeartIcon from "../components/icons/HeartIcon.svelte";
  import BedIcon from "../components/icons/BedIcon.svelte";
  import ChartIcon from "../components/icons/ChartIcon.svelte";
  import SearchField from "../components/SearchField.svelte";
  import NewEntryButton from "../components/NewEntryButton.svelte";
  import { prefersReducedMotion } from "../lib/motion";
  import Sparkline from "../components/Sparkline.svelte";
  import ExpandIcon from "../components/icons/ExpandIcon.svelte";
  import { getChecklists, getDateLocale, getDayCutoff, getVault, isUse24Hour, usedTags } from "../state";
  import { searchEntries, filterByTags, filterByConditions, type EntryCondition } from "../search/search";
  import FilterPanel from "../components/FilterPanel.svelte";
  import FilterIcon from "../components/icons/FilterIcon.svelte";
  import { entryTrendsOverDays } from "../stats/stats";
  import { formatDuration, inBedMinutes } from "../lib/sleep";
  import { formatClockTime, journalDayOf } from "../lib/datetime";
  import { stateVersion } from "../lib/store.svelte";
  import { CATEGORIES, type Entry } from "../models/types";

  interface Props {
    onOpen: (e: Entry) => void;
    onNew: () => void;
    /** New entry on a past journal day (YYYY-MM-DD), from the hold menu. */
    onNewOnDay: (day: string) => void;
    onStats: () => void;
    /** Open the full-page chart for a metric ("Mood", "Energy", …). */
    onOpenTrend: (metric: string) => void;
  }
  let { onOpen, onNew, onNewOnDay, onStats, onOpenTrend }: Props = $props();

  interface Marker {
    ym: string;
    year: string;
    month: string;
  }
  type Row = { kind: "header"; ym: string; yearStart: boolean } | { kind: "entry"; entry: Entry };

  // Group and label by the *journal day* (cutoff-aware) — a 01:00 entry on
  // the 16th belongs with the 15th; its card shows the day it counts for.
  const ymOf = (e: Entry): string => journalDayOf(e, getDayCutoff()).slice(0, 7);
  const monthAbbr = (ym: string) => new Date(`${ym}-01T00:00`).toLocaleDateString(getDateLocale(), { month: "short" });
  const monthYearLabel = (ym: string) =>
    new Date(`${ym}-01T00:00`).toLocaleDateString(getDateLocale(), { month: "long", year: "numeric" });

  function parseDay(date: string): Date {
    return new Date(`${date}T00:00`);
  }
  function cardDate(e: Entry): string {
    stateVersion();
    const journalDay = journalDayOf(e, getDayCutoff());
    const day = parseDay(journalDay).toLocaleDateString(getDateLocale(), {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
    if (!e.time) return day;
    // Flight-timetable "+1": the clock time falls on the calendar day after
    // the journal day this entry counts for (a past-midnight write-up).
    const nextDay = journalDay !== e.date ? " +1" : "";
    return `${day} · ${formatClockTime(e.time, isUse24Hour())}${nextDay}`;
  }
  function fmtScore(n: number | null): string {
    if (n === null) return "–";
    return Number.isInteger(n) ? String(n) : n.toFixed(1);
  }
  function scrollToYm(ym: string): void {
    document.getElementById(`ym-${ym}`)?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  }

  // --- Month scrubber visibility. It is an overlay that only shows while the
  // list is being scrolled (past the first screenful), fading out SCRUB_HIDE_MS
  // after scrolling stops — unless a finger or mouse is on it.
  const SCRUB_SHOW_AFTER_PX = 160;
  const SCRUB_HIDE_MS = 1200;
  let scrubVisible = $state(false);
  let scrubHeld = false;
  let scrubHideTimer: ReturnType<typeof setTimeout> | undefined;
  /** Month label shown beside the finger while dragging; y is relative to the panel. */
  let scrubBubble = $state<{ label: string; y: number } | null>(null);

  function scheduleScrubHide(): void {
    clearTimeout(scrubHideTimer);
    scrubHideTimer = setTimeout(() => {
      if (!scrubHeld) scrubVisible = false;
    }, SCRUB_HIDE_MS);
  }
  function revealScrubber(): void {
    if (window.scrollY < SCRUB_SHOW_AFTER_PX) {
      if (!scrubHeld) scrubVisible = false;
      return;
    }
    scrubVisible = true;
    scheduleScrubHide();
  }
  $effect(() => () => clearTimeout(scrubHideTimer));

  /** Drag: snap to whichever tick is vertically nearest the pointer. */
  function scrubberDrag(node: HTMLElement) {
    let dragging = false;
    const pickAt = (clientY: number) => {
      let best: HTMLElement | null = null;
      let bestDist = Infinity;
      for (const t of node.querySelectorAll<HTMLElement>("[data-ym]")) {
        const r = t.getBoundingClientRect();
        const d = Math.abs(r.top + r.height / 2 - clientY);
        if (d < bestDist) {
          bestDist = d;
          best = t;
        }
      }
      const ym = best?.dataset.ym;
      if (!best || !ym) return;
      const r = best.getBoundingClientRect();
      scrubBubble = { label: best.dataset.label ?? ym, y: r.top + r.height / 2 - node.getBoundingClientRect().top };
      scrollToYm(ym);
    };
    const release = () => {
      dragging = false;
      scrubHeld = false;
      scrubBubble = null;
      scheduleScrubHide();
    };
    const onDown = (e: PointerEvent) => {
      dragging = true;
      scrubHeld = true;
      try {
        node.setPointerCapture(e.pointerId);
      } catch {
        /* capture unavailable — drag still works over the panel */
      }
      pickAt(e.clientY);
    };
    const onMove = (e: PointerEvent) => {
      if (dragging) pickAt(e.clientY);
    };
    // A mouse resting on the panel keeps it up; touch has no hover.
    const onEnter = (e: PointerEvent) => {
      if (e.pointerType === "mouse") scrubHeld = true;
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && !dragging) release();
    };
    const listeners: [string, (e: PointerEvent) => void][] = [
      ["pointerdown", onDown],
      ["pointermove", onMove],
      ["pointerup", release],
      ["pointercancel", release],
      ["pointerenter", onEnter],
      ["pointerleave", onLeave],
    ];
    for (const [ev, fn] of listeners) node.addEventListener(ev, fn as EventListener);
    return {
      destroy() {
        for (const [ev, fn] of listeners) node.removeEventListener(ev, fn as EventListener);
      },
    };
  }

  const sortedEntries = $derived.by(() => {
    stateVersion();
    return [...getVault().entries].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  });

  const markers = $derived.by((): Marker[] => {
    const out: Marker[] = [];
    let lastYm = "";
    for (const e of sortedEntries) {
      const ym = ymOf(e);
      if (ym !== lastYm) {
        out.push({ ym, year: ym.slice(0, 4), month: monthAbbr(ym) });
        lastYm = ym;
      }
    }
    return out;
  });

  const scrubGroups = $derived.by(() => {
    const groups: { year: string; months: Marker[] }[] = [];
    for (const mk of markers) {
      if (groups.length === 0 || groups[groups.length - 1].year !== mk.year) groups.push({ year: mk.year, months: [] });
      groups[groups.length - 1].months.push(mk);
    }
    return groups;
  });

  let query = $state("");
  const searching = $derived(query.trim() !== "");

  // Filters: one "Filter" button opens a panel of tags (in use, any
  // category) and conditions on answers or reading levels. Everything
  // combines with AND and with the text search.
  let filterOpen = $state(false);
  let selectedTags = $state<string[]>([]);
  let conditions = $state<EntryCondition[]>([]);
  const availableTags = $derived.by(() => {
    stateVersion();
    return usedTags();
  });
  const questionGroups = $derived.by(() => {
    stateVersion();
    const all = getChecklists();
    return CATEGORIES.map((c) => ({ ...c, questions: all[c.id] ?? [] })).filter((g) => g.questions.length > 0);
  });
  const activeFilters = $derived(selectedTags.length + conditions.length);
  const hasFilter = $derived(activeFilters > 0);

  const filtering = $derived(searching || hasFilter);
  const filtered = $derived(
    filterByConditions(filterByTags(searchEntries(sortedEntries, query), selectedTags), conditions),
  );

  const rows = $derived.by((): Row[] => {
    if (filtering) return filtered.map((entry) => ({ kind: "entry", entry }) as const);
    const out: Row[] = [];
    let lastYm = "";
    let lastYear = "";
    for (const e of filtered) {
      const ym = ymOf(e);
      if (ym !== lastYm) {
        const year = ym.slice(0, 4);
        out.push({ kind: "header", ym, yearStart: year !== lastYear });
        lastYm = ym;
        lastYear = year;
      }
      out.push({ kind: "entry", entry: e });
    }
    return out;
  });

  // Trend strip above the cards — one metric at a time over the trailing
  // fortnight, one point per entry (no same-day averaging), spaced by real time.
  // Pointer scrub snaps to the nearest entry, marks it, and swaps the readout
  // from the average to that entry's date, time and value. Hidden while
  // searching or when nothing was logged in the window.
  const TREND_DAYS = 14;
  const trendAll = $derived(entryTrendsOverDays(sortedEntries, TREND_DAYS, getDayCutoff()));
  let trendMetric = $state("Mood");
  const trend = $derived(trendAll.find((s) => s.label === trendMetric) ?? trendAll[0]);
  const showTrend = $derived(!filtering && trend.points.length > 0);
  let trendHover = $state<number | null>(null);
  const trendReadout = $derived.by(() => {
    stateVersion();
    if (trendHover !== null && trendHover < trend.points.length) {
      const p = trend.points[trendHover];
      const d = new Date(`${p.date}T00:00`).toLocaleDateString(getDateLocale(), { day: "numeric", month: "short" });
      return `${d} · ${p.time} · ${fmtScore(p.value)}`;
    }
    const pts = `${trend.points.length} pt${trend.points.length === 1 ? "" : "s"}`;
    return trend.avg === null ? "14 days" : `14 days · avg ${trend.avg.toFixed(1)} · ${pts}`;
  });
  function onTrendMove(e: PointerEvent) {
    // Measure the svg, not the wrapper: the sparkline insets its plot from the
    // left edge to clear its y-axis, so point 0 is not at the wrapper's left.
    const el = e.currentTarget as HTMLElement;
    const r = (el.querySelector("svg") ?? el).getBoundingClientRect();
    if (trend.points.length === 0) return;
    const frac = (e.clientX - r.left) / r.width;
    // Points are time-spaced, so snap to the nearest by x position, not index.
    let nearest = 0;
    for (let i = 1; i < trend.points.length; i++) {
      if (Math.abs(trend.points[i].x - frac) < Math.abs(trend.points[nearest].x - frac)) nearest = i;
    }
    trendHover = nearest;
  }

  const showScrubber = $derived(!filtering && markers.length >= 2 && filtered.length > 0);

  // Scroll-spy for the scrubber: the active month is the one whose header was
  // most recently scrolled past (headers land at 84px via scroll-margin-top).
  let activeYm = $state("");
  let ymRaf = 0;
  function updateActiveYm() {
    ymRaf = 0;
    let current = "";
    for (const mk of markers) {
      const el = document.getElementById(`ym-${mk.ym}`);
      if (el && el.getBoundingClientRect().top <= 90) current = mk.ym;
    }
    activeYm = current || (markers[0]?.ym ?? "");
  }
  function onWindowScroll() {
    if (!showScrubber) return;
    if (!ymRaf) ymRaf = requestAnimationFrame(updateActiveYm);
    revealScrubber();
  }
  $effect(() => {
    markers;
    if (showScrubber) updateActiveYm();
  });
  const iconCls = "h-4 w-4 shrink-0 text-ember";
  const badgeCls =
    "inline-flex items-center gap-1.5 rounded-lg border border-haze-soft bg-night-2 px-[9px] py-1 font-mono text-[0.82rem] text-muted";
</script>

{#snippet entryCard(e: Entry)}
  {@const firstLine = e.body.split("\n").find((l) => l.trim()) ?? "—"}
  {@const preview = firstLine.replace(/^#+\s*/, "").slice(0, 120)}
  {@const loc = e.location?.name?.trim()}
  {@const dateline = loc ? `${cardDate(e)}  ·  ⌖ ${loc}` : cardDate(e)}
  {@const inBed = inBedMinutes(e.metrics.sleep.lightsOff, e.metrics.sleep.gotUp)}
  <button
    class="grid w-full grid-cols-[4px_1fr] overflow-hidden rounded-md border border-haze bg-dusk text-left [scroll-margin-top:84px] transition-[border-color,transform,background-color] duration-150 before:bg-ember-line before:content-[''] hover:-translate-y-px hover:border-ember-line hover:bg-dusk-2"
    onclick={() => onOpen(e)}
  >
    <div class="flex min-w-0 flex-col gap-2 px-[17px] py-[15px]">
      <div class="font-mono text-[0.78rem] tracking-[0.04em] text-muted">{dateline}</div>
      <div class="overflow-hidden text-ellipsis whitespace-nowrap font-serif text-[1.12rem] text-ivory">{preview}</div>
      <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
        <span class={badgeCls} title={`Mood: ${fmtScore(e.metrics.mood)}/10`} aria-label={`Mood: ${fmtScore(e.metrics.mood)}/10`}>
          <MoodFaceIcon score={e.metrics.mood} class="h-[19px] w-[19px] shrink-0 text-ember" />
          <b class="font-semibold text-ivory">{fmtScore(e.metrics.mood)}</b>
        </span>
        <span class={badgeCls} title={`Energy: ${fmtScore(e.metrics.energy)}/10`} aria-label={`Energy: ${fmtScore(e.metrics.energy)}/10`}>
          <BoltIcon class={iconCls} />
          <b class="font-semibold text-ivory">{fmtScore(e.metrics.energy)}</b>
        </span>
        <span
          class={badgeCls}
          title={`Sleep: ${fmtScore(e.metrics.sleep.score)}/10`}
          aria-label={`Sleep: ${fmtScore(e.metrics.sleep.score)}/10`}
        >
          <MoonIcon class={iconCls} />
          <b class="font-semibold text-ivory">{fmtScore(e.metrics.sleep.score)}</b>
        </span>
        <span
          class={badgeCls}
          title={`Health: ${fmtScore(e.metrics.health.score)}/10`}
          aria-label={`Health: ${fmtScore(e.metrics.health.score)}/10`}
        >
          <HeartIcon class={iconCls} />
          <b class="font-semibold text-ivory">{fmtScore(e.metrics.health.score)}</b>
        </span>
        {#if inBed !== null}
          <span class={badgeCls} title={`Time in bed: ${formatDuration(inBed)}`} aria-label={`Time in bed: ${formatDuration(inBed)}`}>
            <BedIcon class={iconCls} />
            <b class="font-semibold text-ivory">{formatDuration(inBed)}</b>
          </span>
        {/if}
        {#each e.tags.slice(0, 4) as t (t)}
          <span class="rounded-full bg-ember-dim px-[9px] py-0.5 text-[0.74rem] text-ember">#{t}</span>
        {/each}
      </div>
    </div>
  </button>
{/snippet}

<svelte:window onscroll={onWindowScroll} />

<div>
  <div class="mb-5 flex items-center gap-2">
    <NewEntryButton {onNew} {onNewOnDay} />
    <button
      type="button"
      class="secondary toolbar-btn max-[420px]:!px-2.5"
      onclick={onStats}
      aria-label="Stats"
    >
      <ChartIcon class="block h-[1.05rem] w-[1.05rem]" />
      <!-- Icon only on narrow phones, so the whole row (and the Filter
           count) fits on screen; the app bar has a Stats button too. -->
      <span class="max-[420px]:hidden">Stats</span>
    </button>

    <SearchField bind:query placeholder="Search entries, tags, notes…" label="Search entries" />
    <button
      type="button"
      class="secondary toolbar-btn {hasFilter
        ? '!border-ember-line !text-ember'
        : ''}"
      aria-expanded={filterOpen}
      onclick={() => (filterOpen = !filterOpen)}
    >
      <FilterIcon class="block h-[1.05rem] w-[1.05rem]" />
      Filter
      {#if hasFilter}<span class="font-mono text-[0.78rem]" aria-label="{activeFilters} active">{activeFilters}</span>{/if}
    </button>
  </div>

  {#if filterOpen}
    <FilterPanel {availableTags} {questionGroups} bind:selectedTags bind:conditions />
  {/if}

  {#if showTrend}
    <div class="mb-5 flex items-stretch gap-3 rounded-sm border border-haze-soft bg-night-2 px-3.5 py-2.5 text-ember">
      <!-- Metric selector: vertically stacked on the left so the chart can sit
           beside it rather than below, keeping the strip short. -->
      <div class="flex shrink-0 flex-col gap-0.5" role="group" aria-label="Trend metric">
        {#each trendAll as s (s.label)}
          <button
            type="button"
            class="rounded-md border-none bg-transparent px-2.5 py-1 text-left text-[0.8rem] text-muted hover:bg-dusk-2 hover:text-ivory active:translate-y-0 aria-pressed:bg-ember-dim aria-pressed:font-semibold aria-pressed:text-ember-2"
            aria-pressed={trendMetric === s.label}
            onclick={() => (trendMetric = s.label)}
          >
            {s.label}
          </button>
        {/each}
      </div>
      <div class="flex min-w-0 flex-1 flex-col">
        <div class="mb-1 flex items-center justify-end gap-1.5">
          <span class="truncate font-mono text-[0.78rem] text-ember">{trendReadout}</span>
          <button
            type="button"
            class="expand-btn"
            onclick={() => onOpenTrend(trend.label)}
            aria-label="{trend.label}: open full chart"
            title="Open full chart"
          >
            <ExpandIcon class="block h-[0.85rem] w-[0.85rem]" />
          </button>
        </div>
        <div
          class="flex flex-1 cursor-crosshair items-center"
          role="img"
          aria-label="{trend.label} over the last 14 days"
          onpointermove={onTrendMove}
          onpointerleave={() => (trendHover = null)}
        >
          <div class="w-full">
            <Sparkline
              values={trend.points.map((p) => p.value)}
              xs={trend.points.map((p) => p.x)}
              gaps={trend.points.map((p) => p.gap)}
              highlight={trendHover}
              height={72}
            />
          </div>
        </div>
      </div>
    </div>
  {/if}

  {#if filtering && filtered.length > 0}
    <div class="-mt-1 mb-3 flex items-center justify-between gap-3">
      <p class="m-0 font-mono text-[0.78rem] text-muted" role="status">
        <b class="font-semibold text-ember">{filtered.length}</b> of {sortedEntries.length}
        entr{sortedEntries.length === 1 ? "y" : "ies"}
      </p>
      {#if hasFilter}
        <button
          type="button"
          class="link !p-0 text-[0.82rem] text-muted hover:text-ember"
          onclick={() => {
            selectedTags = [];
            conditions = [];
          }}>Clear filters</button
        >
      {/if}
    </div>
  {/if}

  <div class="flex flex-col gap-3">
    {#if rows.length === 0}
      <p class="p-12 text-center font-serif text-[1.1rem] text-muted">
        {sortedEntries.length === 0
          ? "Nothing written yet. Tap + to begin tonight’s entry."
          : hasFilter
            ? "No entries match those filters."
            : "No entries match that search."}
      </p>
    {:else}
      {#each rows as row, i (row.kind === "entry" ? row.entry.id : row.ym)}
        {#if row.kind === "header"}
          <div
            id={`ym-${row.ym}`}
            class="flex items-center gap-2.5 font-mono uppercase tracking-[0.14em] [scroll-margin-top:84px] after:h-px after:flex-1 after:content-[''] {i ===
            0
              ? 'mt-0'
              : 'mt-1.5'} {row.yearStart
              ? 'text-[0.8rem] text-ember after:bg-ember-line'
              : 'text-[0.72rem] text-muted after:bg-haze-soft'}"
          >
            <span>{monthYearLabel(row.ym)}</span>
          </div>
        {:else}
          {@render entryCard(row.entry)}
        {/if}
      {/each}
    {/if}
  </div>

  {#if showScrubber}
    <!-- svelte-ignore a11y_role_has_required_aria_props -- discrete tick buttons, not a single-value slider; no scalar position to report -->
    <div
      class="scrubber fixed z-[15] flex touch-none select-none flex-col items-stretch gap-1.5"
      class:visible={scrubVisible}
      role="slider"
      aria-label="Jump to date"
      aria-hidden={!scrubVisible}
      use:scrubberDrag
    >
      {#each scrubGroups as g (g.year)}
        <div class="flex flex-col items-stretch gap-px border-t border-haze-soft pt-1.5 first:border-t-0 first:pt-0">
          <button
            type="button"
            class="tick font-semibold text-ember"
            data-ym={g.months[0].ym}
            data-label={`${g.months[0].month} ${g.year}`}
            title={g.year}
            tabindex="-1"
            onclick={() => scrollToYm(g.months[0].ym)}
          >
            {g.year}
          </button>
          {#each g.months as mk (mk.ym)}
            <button
              type="button"
              class="tick month {activeYm === mk.ym ? 'active' : 'text-muted'}"
              data-ym={mk.ym}
              data-label={`${mk.month} ${mk.year}`}
              title={`${mk.month} ${mk.year}`}
              tabindex="-1"
              aria-current={activeYm === mk.ym ? "true" : undefined}
              onclick={() => scrollToYm(mk.ym)}
            >
              {mk.month}
            </button>
          {/each}
        </div>
      {/each}
      {#if scrubBubble}
        <span class="bubble" style:top="{scrubBubble.y}px" aria-hidden="true">{scrubBubble.label}</span>
      {/if}
    </div>
  {/if}
</div>

<style>
  /* Month/year scrubber: a floating, frosted panel that overlays the list
     rather than taking space beside it. On wide screens it sits in the right
     margin next to the content column; on phones it hugs the right edge over
     the cards, its translucent fill keeping their borders from showing
     through. Hidden (and click-through) until the list is scrolled. */
  .scrubber {
    --scrubber-w: 46px;
    width: var(--scrubber-w);
    right: max(
      calc(8px + env(safe-area-inset-right, 0px)),
      calc((100vw - var(--app-max-width)) / 2 - var(--scrubber-w) - 14px)
    );
    top: 50%;
    max-height: calc(100dvh - 160px);
    padding: 8px 3px;
    border: 1px solid var(--color-haze);
    border-radius: 16px;
    background: color-mix(in srgb, var(--color-night-2) 80%, transparent);
    -webkit-backdrop-filter: blur(12px) saturate(1.2);
    backdrop-filter: blur(12px) saturate(1.2);
    box-shadow: var(--shadow-pop);
    opacity: 0;
    pointer-events: none;
    transform: translate(12px, -50%);
    transition:
      opacity 0.2s ease,
      transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .scrubber.visible {
    opacity: 1;
    pointer-events: auto;
    transform: translate(0, -50%);
  }
  .tick {
    display: block;
    width: 100%;
    padding: 1px 0;
    border: none;
    border-radius: 6px;
    background: transparent;
    font-family: var(--font-mono, monospace);
    font-size: 0.68rem;
    line-height: 1.2;
    text-align: center;
    cursor: pointer;
  }
  .tick.month {
    font-size: 0.62rem;
  }
  .tick:hover {
    color: var(--color-ivory);
  }
  .tick.active {
    background: var(--color-ember-dim);
    color: var(--color-ember);
    font-weight: 600;
  }
  /* Month label beside the finger while dragging. */
  .bubble {
    position: absolute;
    right: calc(100% + 10px);
    transform: translateY(-50%);
    padding: 5px 11px;
    border: 1px solid var(--color-ember-line);
    border-radius: 999px;
    background: var(--color-dusk-2);
    box-shadow: var(--shadow-pop);
    color: var(--color-ivory);
    font-family: var(--font-mono, monospace);
    font-size: 0.82rem;
    white-space: nowrap;
    pointer-events: none;
  }
  @media (prefers-reduced-motion: reduce) {
    .scrubber,
    .scrubber.visible {
      transform: translate(0, -50%);
      transition: opacity 0.15s linear;
    }
  }
</style>
