<script lang="ts">
  /**
   * A big, zoomable, pannable trend chart — the body of the full-page view.
   *
   * It owns a window into history: the preset sets where it starts, and from
   * there wheel / pinch / drag (or the buttons under it) move and scale it out
   * to the whole journal. Selecting a point shows that entry and offers to open
   * it. Buttons sit alongside the gestures deliberately — gestures are
   * undiscoverable and unreachable by keyboard.
   */
  import Sparkline from "./Sparkline.svelte";
  import { entryTrendsInRange, trendMovingAverage, type EntryTrend } from "../stats/stats";
  import type { Entry } from "../models/types";

  interface Props {
    entries: Entry[];
    /** Which metric to plot — matches EntryTrend.label. */
    label: string;
    /** Range the period presets select; changing it resets the zoom. */
    preset: { startMs: number; endMs: number };
    /** How far out zooming may go (oldest entry → now). */
    extent: { startMs: number; endMs: number } | null;
    cutoff: string;
    dateLocale: string;
    height?: number;
    /** Overlay the moving-average trendline. */
    showTrendline?: boolean;
    onOpenEntry: (id: string) => void;
  }
  let { entries, label, preset, extent, cutoff, dateLocale, height = 200, showTrendline = false, onOpenEntry }: Props = $props();

  /** Never zoom in past this span, or a single entry fills the chart. */
  const MIN_SPAN_MS = 2 * 3_600_000;
  const ZOOM_STEP = 1.6;

  // null = following the preset. Set on first zoom/pan, cleared by Reset.
  let range = $state<{ startMs: number; endMs: number } | null>(null);
  // Resetting whenever the tabs change keeps the tabs meaningful: they're the
  // way back to a known window, not just a starting point.
  $effect(() => {
    void preset;
    range = null;
  });

  const view = $derived(range ?? preset);
  const zoomed = $derived(range !== null);

  /** Widest window we allow: the whole journal, or the preset if that's wider. */
  const limit = $derived({
    startMs: Math.min(extent?.startMs ?? preset.startMs, preset.startMs),
    endMs: Math.max(extent?.endMs ?? preset.endMs, preset.endMs),
  });

  const trend = $derived<EntryTrend>(
    entryTrendsInRange(entries, view.startMs, view.endMs, cutoff).find((t) => t.label === label) ?? {
      label,
      points: [],
      avg: null,
    },
  );

  // Recomputed per view, so the trendline smooths the entries actually in frame.
  const smooth = $derived(showTrendline ? trendMovingAverage(trend.points) : null);

  /**
   * Clamp a candidate window: never narrower than MIN_SPAN_MS, never wider than
   * the whole journal, and always inside it — so panning can't drift off into
   * empty time and lose the data entirely.
   */
  function clamp(startMs: number, endMs: number): { startMs: number; endMs: number } {
    const maxSpan = Math.max(MIN_SPAN_MS, limit.endMs - limit.startMs);
    let span = Math.min(Math.max(endMs - startMs, MIN_SPAN_MS), maxSpan);
    let s = startMs;
    if (s < limit.startMs) s = limit.startMs;
    if (s + span > limit.endMs) s = limit.endMs - span;
    return { startMs: s, endMs: s + span };
  }

  /** Zoom by `factor` about `anchor` (0 = left edge, 1 = right edge). */
  function zoomBy(factor: number, anchor = 0.5) {
    const span = view.endMs - view.startMs;
    const focus = view.startMs + span * anchor;
    const next = span / factor;
    range = clamp(focus - next * anchor, focus - next * anchor + next);
  }

  function panBy(fraction: number) {
    const span = view.endMs - view.startMs;
    const shift = span * fraction;
    range = clamp(view.startMs + shift, view.endMs + shift);
  }

  // --- Pointer gestures ----------------------------------------------------
  // touch-action:pan-y (below) leaves vertical scrolling to the browser, so a
  // horizontal drag here never fights the page scroll on a phone.
  let plot = $state<HTMLDivElement | null>(null);
  const active = new Map<number, { x: number; y: number }>();
  let dragFrom: { x: number; startMs: number; endMs: number } | null = null;
  let pinchFrom: { dist: number; startMs: number; endMs: number; anchor: number } | null = null;
  let moved = 0;
  /** This press already zoomed or panned, so releasing it must not count as a tap. */
  let gestured = false;

  const svgRect = () => (plot?.querySelector("svg") ?? plot)?.getBoundingClientRect() ?? null;

  /** Where a client x sits in the plot, 0…1. */
  function fracAt(clientX: number): number {
    const r = svgRect();
    if (!r || r.width === 0) return 0.5;
    return Math.min(1, Math.max(0, (clientX - r.left) / r.width));
  }

  function onPointerDown(e: PointerEvent) {
    active.set(e.pointerId, { x: e.clientX, y: e.clientY });
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    if (active.size === 2) {
      const [a, b] = [...active.values()];
      const mid = (a.x + b.x) / 2;
      pinchFrom = {
        dist: Math.max(1, Math.abs(a.x - b.x)),
        startMs: view.startMs,
        endMs: view.endMs,
        anchor: fracAt(mid),
      };
      dragFrom = null;
      gestured = true;
    } else {
      dragFrom = { x: e.clientX, startMs: view.startMs, endMs: view.endMs };
      moved = 0;
      gestured = false;
    }
  }

  function onPointerMove(e: PointerEvent) {
    if (active.has(e.pointerId)) active.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pinchFrom && active.size >= 2) {
      const [a, b] = [...active.values()];
      const dist = Math.max(1, Math.abs(a.x - b.x));
      const span = pinchFrom.endMs - pinchFrom.startMs;
      const focus = pinchFrom.startMs + span * pinchFrom.anchor;
      const next = span / (dist / pinchFrom.dist);
      range = clamp(focus - next * pinchFrom.anchor, focus - next * pinchFrom.anchor + next);
      return;
    }

    if (dragFrom && e.buttons !== 0) {
      const r = svgRect();
      if (!r || r.width === 0) return;
      moved = Math.max(moved, Math.abs(e.clientX - dragFrom.x));
      if (moved > 6) gestured = true;
      const span = dragFrom.endMs - dragFrom.startMs;
      // Drag left → move forward in time, like dragging a sheet of paper.
      const shift = (-(e.clientX - dragFrom.x) / r.width) * span;
      range = clamp(dragFrom.startMs + shift, dragFrom.endMs + shift);
      return;
    }

    // No button held: hover-scrub, the existing desktop readout.
    hover = nearestTo(e.clientX);
  }

  function onPointerUp(e: PointerEvent) {
    const wasGesture = gestured;
    active.delete(e.pointerId);
    if (active.size < 2) pinchFrom = null;
    if (active.size === 0) dragFrom = null;
    // A tap — a press that neither panned nor pinched — selects the nearest
    // point, and tapping it again clears the selection.
    if (!wasGesture && active.size === 0) {
      const i = nearestTo(e.clientX);
      selected = i !== null && i === selected ? null : i;
      hover = null;
    }
    moved = 0;
    if (active.size === 0) gestured = false;
  }

  function onPointerCancel(e: PointerEvent) {
    active.delete(e.pointerId);
    if (active.size < 2) pinchFrom = null;
    if (active.size === 0) dragFrom = null;
  }

  function onWheel(e: WheelEvent) {
    // Only take over the wheel for actual zooming; let the page scroll past.
    if (e.deltaY === 0) return;
    e.preventDefault();
    zoomBy(e.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP, fracAt(e.clientX));
  }

  /** Index of the plotted point nearest a client x, by time position. */
  function nearestTo(clientX: number): number | null {
    if (trend.points.length === 0) return null;
    const f = fracAt(clientX);
    let best = 0;
    for (let i = 1; i < trend.points.length; i++) {
      if (Math.abs(trend.points[i].x - f) < Math.abs(trend.points[best].x - f)) best = i;
    }
    return best;
  }

  // --- Readout -------------------------------------------------------------
  let hover = $state<number | null>(null);
  let selected = $state<number | null>(null);
  // Hovering previews freely; the tapped point stays marked once the pointer
  // leaves. Either only counts while it is still plotted — zooming out from
  // under a selection must not mark an unrelated entry.
  const marked = $derived.by(() => {
    const i = hover ?? selected;
    return i !== null && i < trend.points.length ? i : null;
  });
  const chosen = $derived(selected !== null && selected < trend.points.length ? trend.points[selected] : null);

  const fmtDate = (iso: string, opts: Intl.DateTimeFormatOptions) =>
    new Date(`${iso}T00:00`).toLocaleDateString(dateLocale, opts);

  /** The window itself, in words — "3–17 May" or "May 2026 – Jul 2026". */
  const rangeCaption = $derived.by(() => {
    const a = new Date(view.startMs);
    const b = new Date(view.endMs);
    const days = (view.endMs - view.startMs) / 86_400_000;
    const opts: Intl.DateTimeFormatOptions =
      days > 300 ? { month: "short", year: "numeric" } : { day: "numeric", month: "short" };
    const fa = a.toLocaleDateString(dateLocale, opts);
    const fb = b.toLocaleDateString(dateLocale, opts);
    return fa === fb ? fa : `${fa} – ${fb}`;
  });

  const readout = $derived.by(() => {
    if (marked !== null) {
      const p = trend.points[marked];
      return `${fmtDate(p.date, { day: "numeric", month: "short" })} · ${p.time} · ${p.value.toFixed(1)}`;
    }
    if (trend.avg === null) return "—";
    return `avg ${trend.avg.toFixed(1)} · ${trend.points.length} pt${trend.points.length === 1 ? "" : "s"}`;
  });
</script>

<div class="text-ember">
  <div class="mb-2 flex items-baseline justify-between gap-2">
    <span class="truncate font-mono text-[0.72rem] text-faint">{rangeCaption}</span>
    <span class="truncate font-mono text-[0.92rem] text-ember">{readout}</span>
  </div>

  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    bind:this={plot}
    class="trend-plot"
    role="img"
    aria-label="{label} from {rangeCaption}"
    onpointerdown={onPointerDown}
    onpointermove={onPointerMove}
    onpointerup={onPointerUp}
    onpointercancel={onPointerCancel}
    onpointerleave={() => (hover = null)}
    onwheel={onWheel}
  >
    <Sparkline
      {height}
      values={trend.points.map((p) => p.value)}
      xs={trend.points.map((p) => p.x)}
      gaps={trend.points.map((p) => p.gap)}
      smooth={smooth ?? undefined}
      highlight={marked}
    />
  </div>

  <div class="mt-2.5 flex items-center justify-center gap-1.5">
    <button type="button" class="chart-btn" aria-label="Earlier" onclick={() => panBy(-0.4)} disabled={view.startMs <= limit.startMs}>‹</button>
    <button type="button" class="chart-btn" aria-label="Zoom out" onclick={() => zoomBy(1 / ZOOM_STEP)}>−</button>
    <button type="button" class="chart-btn" aria-label="Zoom in" onclick={() => zoomBy(ZOOM_STEP)}>+</button>
    <button type="button" class="chart-btn" aria-label="Later" onclick={() => panBy(0.4)} disabled={view.endMs >= limit.endMs}>›</button>
    <button type="button" class="chart-btn !w-auto px-2.5 text-[0.72rem]" disabled={!zoomed} onclick={() => (range = null)}>Reset</button>
  </div>

  {#if chosen}
    <div class="mt-3 rounded-sm border border-haze-soft bg-night-2 px-3 py-2.5">
      <div class="flex items-baseline justify-between gap-2">
        <span class="font-mono text-[0.78rem] text-muted">
          {fmtDate(chosen.date, { weekday: "short", day: "numeric", month: "short" })} · {chosen.time}
        </span>
        <span class="font-mono text-[0.92rem] text-ember">{chosen.value.toFixed(1)}</span>
      </div>
      <button type="button" class="link mt-1 !px-0 text-[0.82rem] text-ember hover:text-ember-2" onclick={() => onOpenEntry(chosen.id)}>
        Open entry →
      </button>
    </div>
  {:else}
    <p class="muted small mt-3 mb-0 text-center">Pinch, drag or scroll the chart to move through your journal. Tap a point to see that entry.</p>
  {/if}
</div>

<style>
  /* pan-y: vertical drags stay page scrolls, horizontal ones reach us as
     pointer events to pan the chart. Two-finger pinch also comes through,
     since pinch-zoom is not in the allowed list. */
  .trend-plot {
    touch-action: pan-y;
    cursor: crosshair;
    user-select: none;
  }
</style>
