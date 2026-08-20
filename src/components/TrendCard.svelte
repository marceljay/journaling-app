<script lang="ts">
  /**
   * One metric's trend at a glance, in the Stats grid. Deliberately read-only:
   * move across it (or tap) to read a point, and use the expand button for
   * anything more. Zooming a 44px strip was never going to be comfortable —
   * that lives on the full-page chart the button opens.
   */
  import Sparkline from "./Sparkline.svelte";
  import ExpandIcon from "./icons/ExpandIcon.svelte";
  import { trendMovingAverage, type EntryTrend } from "../stats/stats";

  interface Props {
    trend: EntryTrend;
    dateLocale: string;
    /** Overlay the moving-average trendline. */
    showTrendline?: boolean;
    /** Open the full-page chart for this metric. */
    onExpand: () => void;
  }
  let { trend, dateLocale, showTrendline = false, onExpand }: Props = $props();

  const smooth = $derived(showTrendline ? trendMovingAverage(trend.points) : null);

  let plot = $state<HTMLDivElement | null>(null);
  let marked = $state<number | null>(null);

  /** Nearest plotted point to a client x — points are time-spaced, so compare
   *  positions rather than dividing the width by the point count. */
  function markNearest(clientX: number) {
    const r = (plot?.querySelector("svg") ?? plot)?.getBoundingClientRect();
    if (!r || r.width === 0 || trend.points.length === 0) return;
    const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    let best = 0;
    for (let i = 1; i < trend.points.length; i++) {
      if (Math.abs(trend.points[i].x - f) < Math.abs(trend.points[best].x - f)) best = i;
    }
    marked = best;
  }

  const shown = $derived(marked !== null && marked < trend.points.length ? trend.points[marked] : null);
  const readout = $derived.by(() => {
    if (shown) {
      const d = new Date(`${shown.date}T00:00`).toLocaleDateString(dateLocale, { day: "numeric", month: "short" });
      return `${d} · ${shown.time} · ${shown.value.toFixed(1)}`;
    }
    if (trend.avg === null) return "—";
    return `avg ${trend.avg.toFixed(1)} · ${trend.points.length} pt${trend.points.length === 1 ? "" : "s"}`;
  });
</script>

<div class="rounded-sm border border-haze-soft bg-night-2 px-3.5 pb-2.5 pt-2 text-ember">
  <div class="mb-1 flex items-center justify-between gap-2">
    <span class="shrink-0 text-[0.72rem] uppercase tracking-[0.1em] text-muted">{trend.label}</span>
    <div class="flex min-w-0 items-center gap-1.5">
      <span class="truncate font-mono text-[0.78rem] text-ember">{readout}</span>
      <button type="button" class="expand-btn" onclick={onExpand} aria-label="{trend.label}: open full chart" title="Open full chart">
        <ExpandIcon class="block h-[0.85rem] w-[0.85rem]" />
      </button>
    </div>
  </div>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    bind:this={plot}
    class="cursor-crosshair select-none"
    role="img"
    aria-label="{trend.label} trend"
    onpointermove={(e) => markNearest(e.clientX)}
    onpointerdown={(e) => markNearest(e.clientX)}
    onpointerleave={() => (marked = null)}
  >
    <Sparkline
      values={trend.points.map((p) => p.value)}
      xs={trend.points.map((p) => p.x)}
      gaps={trend.points.map((p) => p.gap)}
      smooth={smooth ?? undefined}
      highlight={marked}
    />
  </div>
</div>
