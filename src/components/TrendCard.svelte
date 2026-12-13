<script lang="ts">
  /**
   * One metric's trend at a glance, in the Stats grid. Move across it (or tap)
   * to read a point, step with the arrows when a fingertip is too coarse, and
   * use the expand button for zooming — that lives on the full-page chart.
   */
  import Sparkline from "./Sparkline.svelte";
  import ExpandIcon from "./icons/ExpandIcon.svelte";
  import { trendMovingAverage, type EntryTrend } from "../stats/stats";

  interface Props {
    trend: EntryTrend;
    dateLocale: string;
    /** The time window the trend's x positions span, for the date labels. */
    axis?: { startMs: number; endMs: number };
    /** Overlay the moving-average trendline. */
    showTrendline?: boolean;
    /** Open the full-page chart for this metric. */
    onExpand: () => void;
  }
  let { trend, dateLocale, axis, showTrendline = false, onExpand }: Props = $props();

  const smooth = $derived(showTrendline ? trendMovingAverage(trend.points) : null);

  let plot = $state<HTMLDivElement | null>(null);
  /** Mouse hover preview; cleared when the pointer leaves. */
  let hover = $state<number | null>(null);
  /** Tapped or stepped-to point; stays marked until tapped again. */
  let selected = $state<number | null>(null);

  /** Nearest plotted point to a client x — points are time-spaced, so compare
   *  positions rather than dividing the width by the point count. */
  function nearest(clientX: number): number | null {
    const r = (plot?.querySelector("svg") ?? plot)?.getBoundingClientRect();
    if (!r || r.width === 0 || trend.points.length === 0) return null;
    const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    let best = 0;
    for (let i = 1; i < trend.points.length; i++) {
      if (Math.abs(trend.points[i].x - f) < Math.abs(trend.points[best].x - f)) best = i;
    }
    return best;
  }

  function onPointerMove(e: PointerEvent) {
    if (e.pointerType === "mouse") hover = nearest(e.clientX);
    else if (e.buttons !== 0) selected = nearest(e.clientX); // finger scrub
  }

  function onPointerDown(e: PointerEvent) {
    const i = nearest(e.clientX);
    selected = i !== null && i === selected && e.pointerType === "mouse" ? null : i;
  }

  const n = $derived(trend.points.length);
  const current = $derived(selected !== null && selected < n ? selected : null);

  /** Step to the neighbouring entry; from nothing, start at the newest. */
  function step(dir: -1 | 1) {
    if (n === 0) return;
    hover = null;
    selected = current === null ? n - 1 : Math.min(n - 1, Math.max(0, current + dir));
  }

  const marked = $derived.by(() => {
    const i = hover ?? current;
    return i !== null && i < n ? i : null;
  });
  const shown = $derived(marked !== null ? trend.points[marked] : null);
  const readout = $derived.by(() => {
    if (shown) {
      const d = new Date(`${shown.date}T00:00`).toLocaleDateString(dateLocale, { day: "numeric", month: "short" });
      return `${d} · ${shown.time} · ${shown.value.toFixed(1)}`;
    }
    if (trend.avg === null) return "—";
    return `avg ${trend.avg.toFixed(1)} · ${n} pt${n === 1 ? "" : "s"}`;
  });
</script>

<div class="rounded-sm border border-haze-soft bg-night-2 px-3.5 pb-2 pt-2 text-ember">
  <div class="mb-1 flex items-center justify-between gap-2">
    <span class="shrink-0 text-[0.72rem] uppercase tracking-[0.1em] text-muted">{trend.label}</span>
    <div class="flex min-w-0 items-center gap-1">
      <span class="truncate font-mono text-[0.78rem] text-ember" aria-live="polite">{readout}</span>
      <button
        type="button"
        class="step-btn"
        onclick={() => step(-1)}
        disabled={n === 0 || current === 0}
        aria-label="{trend.label}: previous entry"
        title="Previous entry">‹</button
      >
      <button
        type="button"
        class="step-btn"
        onclick={() => step(1)}
        disabled={n === 0 || current === n - 1}
        aria-label="{trend.label}: next entry"
        title="Next entry">›</button
      >
      <button type="button" class="expand-btn !ml-0" onclick={onExpand} aria-label="{trend.label}: open full chart" title="Open full chart">
        <ExpandIcon class="block h-[0.85rem] w-[0.85rem]" />
      </button>
    </div>
  </div>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    bind:this={plot}
    class="trend-card-plot cursor-crosshair select-none"
    role="img"
    aria-label="{trend.label} trend"
    onpointermove={onPointerMove}
    onpointerdown={onPointerDown}
    onpointerleave={() => (hover = null)}
  >
    <Sparkline
      values={trend.points.map((p) => p.value)}
      xs={trend.points.map((p) => p.x)}
      gaps={trend.points.map((p) => p.gap)}
      smooth={smooth ?? undefined}
      highlight={marked}
      {axis}
      {dateLocale}
    />
  </div>
</div>

<style>
  /* Horizontal finger drags scrub the points; vertical ones still scroll. */
  .trend-card-plot {
    touch-action: pan-y;
  }
</style>
