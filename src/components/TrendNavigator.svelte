<script lang="ts">
  /**
   * Range slider under the full-page trend chart: a small overview of the
   * whole journal with the chart's current window marked on it. Drag the
   * window to move through time, drag either edge to widen or narrow it, or
   * tap outside it to jump there. Arrow keys do the same from the keyboard.
   */
  import Sparkline from "./Sparkline.svelte";
  import type { EntryTrend } from "../stats/stats";

  interface Range {
    startMs: number;
    endMs: number;
  }
  interface Props {
    /** The metric over the whole `limit` window (x positions relative to it). */
    trend: EntryTrend;
    limit: Range;
    view: Range;
    minSpanMs: number;
    dateLocale: string;
    onchange: (r: Range) => void;
  }
  let { trend, limit, view, minSpanMs, dateLocale, onchange }: Props = $props();

  const HEIGHT = 36;
  /** Same inset as the Sparkline's plot, so the window lines up with the data. */
  const PAD_LEFT = 10;

  const total = $derived(Math.max(1, limit.endMs - limit.startMs));
  const a = $derived(Math.min(1, Math.max(0, (view.startMs - limit.startMs) / total)));
  const b = $derived(Math.min(1, Math.max(a, (view.endMs - limit.startMs) / total)));

  let track = $state<HTMLDivElement | null>(null);
  type Mode = "move" | "start" | "end";
  let drag: { mode: Mode; x: number; startMs: number; endMs: number } | null = null;

  function moveTo(startMs: number, span: number): Range {
    let s = Math.max(limit.startMs, Math.min(startMs, limit.endMs - span));
    if (span >= total) s = limit.startMs;
    return { startMs: s, endMs: s + Math.min(span, total) };
  }

  function resize(mode: "start" | "end", startMs: number, endMs: number): Range {
    if (mode === "start") {
      const s = Math.max(limit.startMs, Math.min(startMs, endMs - minSpanMs));
      return { startMs: s, endMs };
    }
    const e = Math.min(limit.endMs, Math.max(endMs, startMs + minSpanMs));
    return { startMs, endMs: e };
  }

  function onPointerDown(e: PointerEvent) {
    const r = track?.getBoundingClientRect();
    if (!r || r.width === 0) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    const part = (e.target as HTMLElement).closest<HTMLElement>("[data-part]")?.dataset.part;
    if (part === "start" || part === "end" || part === "window") {
      drag = { mode: part === "window" ? "move" : part, x: e.clientX, startMs: view.startMs, endMs: view.endMs };
      return;
    }
    // Outside the window: centre it where the finger landed, then keep dragging.
    const span = view.endMs - view.startMs;
    const at = limit.startMs + ((e.clientX - r.left) / r.width) * total;
    const next = moveTo(at - span / 2, span);
    onchange(next);
    drag = { mode: "move", x: e.clientX, ...next };
  }

  function onPointerMove(e: PointerEvent) {
    if (!drag) return;
    const r = track?.getBoundingClientRect();
    if (!r || r.width === 0) return;
    const shift = ((e.clientX - drag.x) / r.width) * total;
    if (drag.mode === "move") onchange(moveTo(drag.startMs + shift, drag.endMs - drag.startMs));
    else if (drag.mode === "start") onchange(resize("start", drag.startMs + shift, drag.endMs));
    else onchange(resize("end", drag.startMs, drag.endMs + shift));
  }

  function onPointerUp() {
    drag = null;
  }

  /** Arrow keys: move the window (or an edge) by a tenth of its width. */
  function onKey(mode: Mode, e: KeyboardEvent) {
    const dir = e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : 0;
    if (dir === 0) return;
    e.preventDefault();
    const span = view.endMs - view.startMs;
    const shift = dir * Math.max(span / 10, minSpanMs / 2);
    if (mode === "move") onchange(moveTo(view.startMs + shift, span));
    else if (mode === "start") onchange(resize("start", view.startMs + shift, view.endMs));
    else onchange(resize("end", view.startMs, view.endMs + shift));
  }

  const fmt = (ms: number) =>
    new Date(ms).toLocaleDateString(dateLocale, { day: "numeric", month: "short", year: "numeric" });
  const pct = (f: number) => Math.round(f * 100);
</script>

<div class="relative text-ember">
  <Sparkline
    height={HEIGHT}
    bare
    values={trend.points.map((p) => p.value)}
    xs={trend.points.map((p) => p.x)}
    gaps={trend.points.map((p) => p.gap)}
    axis={limit}
    {dateLocale}
  />
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    bind:this={track}
    class="nav-track"
    style:left="{PAD_LEFT}px"
    style:height="{HEIGHT}px"
    onpointerdown={onPointerDown}
    onpointermove={onPointerMove}
    onpointerup={onPointerUp}
    onpointercancel={onPointerUp}
  >
    <span class="nav-shade" style:left="0" style:width="{a * 100}%"></span>
    <span class="nav-shade" style:left="{b * 100}%" style:right="0"></span>
    <span
      class="nav-window"
      data-part="window"
      style:left="{a * 100}%"
      style:width="{(b - a) * 100}%"
      role="slider"
      tabindex="0"
      aria-label="Visible range"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct(a)}
      aria-valuetext="{fmt(view.startMs)} to {fmt(view.endMs)}"
      onkeydown={(e) => onKey("move", e)}
    ></span>
    <span
      class="nav-handle"
      data-part="start"
      style:left="{a * 100}%"
      role="slider"
      tabindex="0"
      aria-label="Range start"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct(a)}
      aria-valuetext={fmt(view.startMs)}
      onkeydown={(e) => onKey("start", e)}
    ><span class="nav-grip"></span></span>
    <span
      class="nav-handle"
      data-part="end"
      style:left="{b * 100}%"
      role="slider"
      tabindex="0"
      aria-label="Range end"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct(b)}
      aria-valuetext={fmt(view.endMs)}
      onkeydown={(e) => onKey("end", e)}
    ><span class="nav-grip"></span></span>
  </div>
</div>

<style>
  /* The track takes every drag: a finger on the slider moves the range
     instead of scrolling the page. */
  .nav-track {
    position: absolute;
    top: 0;
    right: 0;
    touch-action: none;
    user-select: none;
    cursor: pointer;
  }
  .nav-shade {
    position: absolute;
    top: 0;
    bottom: 0;
    background: color-mix(in srgb, var(--color-night) 55%, transparent);
    pointer-events: none;
  }
  .nav-window {
    position: absolute;
    top: 0;
    bottom: 0;
    border-top: 1px solid var(--color-ember-line);
    border-bottom: 1px solid var(--color-ember-line);
    background: var(--color-ember-dim);
    cursor: grab;
  }
  .nav-window:active {
    cursor: grabbing;
  }
  /* Edge handles: a slim visible grip inside a 28px-wide touch target centred
     on the window's edge. */
  .nav-handle {
    position: absolute;
    top: -4px;
    bottom: -4px;
    width: 28px;
    margin-left: -14px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: ew-resize;
    z-index: 1;
  }
  .nav-grip {
    width: 8px;
    height: 22px;
    border-radius: 3px;
    border: 1px solid var(--color-ember);
    background: var(--color-night-2);
    pointer-events: none;
  }
  .nav-window:focus-visible,
  .nav-handle:focus-visible {
    outline: 2px solid var(--color-ember);
    outline-offset: 1px;
  }
</style>
