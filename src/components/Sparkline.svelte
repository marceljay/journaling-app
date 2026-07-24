<script lang="ts">
  /**
   * Minimal SVG sparkline. Scales horizontally to its container (viewBox width
   * 100, non-uniform) but keeps strokes crisp and dots round via
   * non-scaling-stroke. Unlogged days are bridged with a dashed, greyed
   * interpolation line so gaps still read as gaps. Color = currentColor.
   */
  interface Segment {
    kind: "dot" | "line";
    points: { x: number; y: number }[];
  }

  interface Props {
    values: (number | null)[];
    height?: number;
    /** Index of the point to emphasize (pointer scrub); no-op where null / unlogged. */
    highlight?: number | null;
    /** Optional x position per value in [0,1] (same length as values). When set,
     *  points are placed by these instead of evenly by index — used to space a
     *  trend by real time. Omit for the default even spacing. */
    xs?: number[];
  }
  let { values, height = 44, highlight = null, xs }: Props = $props();

  const W = 100;
  const padY = 5;
  /** px inset of the data plot from the left edge, clearing the axis and its labels' start. */
  const PAD_LEFT = 10;

  /**
   * Y domain auto-fits the logged values (whole-number bounds) so a series
   * hovering at 9–10 doesn't render as a flat line, but keeps a minimum span
   * so day-to-day noise isn't blown up into drama.
   */
  const MIN_SPAN = 2;
  const domain = $derived.by(() => {
    const logged = values.filter((v): v is number => v != null);
    if (logged.length === 0) return { lo: 0, hi: 10 };
    let lo = Math.floor(Math.min(...logged));
    let hi = Math.ceil(Math.max(...logged));
    // Widen alternately so constant data sits mid-band, but never label past
    // the scale's natural cap (metrics are 0–10) or below zero.
    const cap = Math.max(10, hi);
    while (hi - lo < MIN_SPAN) {
      if (hi < cap) hi++;
      if (hi - lo < MIN_SPAN && lo > 0) lo--;
    }
    return { lo, hi };
  });

  const xOf = $derived((i: number) => {
    if (xs && xs.length === values.length) return xs[i] * W;
    return values.length <= 1 ? W / 2 : (i / (values.length - 1)) * W;
  });
  const yOf = $derived(
    (v: number) => height - padY - ((v - domain.lo) / (domain.hi - domain.lo)) * (height - padY * 2),
  );

  const marker = $derived.by(() => {
    const v = highlight === null ? null : values[highlight];
    return v == null ? null : { x: xOf(highlight!), y: yOf(v) };
  });

  const segments = $derived.by((): Segment[] => {
    const x = xOf;
    const y = yOf;

    const out: Segment[] = [];
    let run: { i: number; v: number }[] = [];
    const flush = () => {
      if (run.length === 1) {
        const p = run[0];
        out.push({ kind: "dot", points: [{ x: x(p.i), y: y(p.v) }] });
      } else if (run.length > 1) {
        out.push({ kind: "line", points: run.map((p) => ({ x: x(p.i), y: y(p.v) })) });
      }
      run = [];
    };
    values.forEach((v, i) => {
      if (v === null) flush();
      else run.push({ i, v });
    });
    flush();
    return out;
  });

  /** Dashed connectors across unlogged days: one line per gap between logged neighbors. */
  const gaps = $derived.by(() => {
    const out: { x1: number; y1: number; x2: number; y2: number }[] = [];
    let prev: { i: number; v: number } | null = null;
    values.forEach((v, i) => {
      if (v == null) return;
      if (prev && i - prev.i > 1) {
        out.push({ x1: xOf(prev.i), y1: yOf(prev.v), x2: xOf(i), y2: yOf(v) });
      }
      prev = { i, v };
    });
    return out;
  });
</script>

<div class="relative">
  <!-- Scale indication: a hairline y-axis with a tick mark and number at each
       domain bound, plus the baseline. All drawn as HTML overlays, not SVG —
       horizontal geometry inside the non-uniform viewBox would stretch with
       the container. The svg holding the data marks is inset by PAD_LEFT so
       the trendline never touches the axis; scrub consumers must therefore
       measure the svg, not this wrapper. The label halo is the card surface,
       same assumption the scrub-marker ring already makes. -->
  <span class="sparkline-axis" style:top="{padY}px" style:bottom="{padY}px"></span>
  <span class="sparkline-baseline" style:bottom="{padY - 0.5}px"></span>
  <span class="sparkline-tickmark" style:top="{padY - 0.5}px"></span>
  <span class="sparkline-tickmark" style:bottom="{padY - 0.5}px"></span>
  <span class="sparkline-tick" style:top="0">{domain.hi}</span>
  <span class="sparkline-tick" style:bottom="0">{domain.lo}</span>
  <svg
    viewBox="0 0 {W} {height}"
    preserveAspectRatio="none"
    role="img"
    class="block overflow-visible"
    style:height="{height}px"
    style:margin-left="{PAD_LEFT}px"
    style:width="calc(100% - {PAD_LEFT}px)"
  >
    {#each gaps as g, i (i)}
      <line
        x1={g.x1}
        y1={g.y1}
        x2={g.x2}
        y2={g.y2}
        class="stroke-faint"
        stroke-width="1.5"
        stroke-dasharray="2 3"
        stroke-linecap="round"
        vector-effect="non-scaling-stroke"
      />
    {/each}
    {#each segments as seg, i (i)}
      {#if seg.kind === "dot"}
        <line
          x1={seg.points[0].x}
          y1={seg.points[0].y}
          x2={seg.points[0].x}
          y2={seg.points[0].y}
          stroke="currentColor"
          stroke-width="3.5"
          stroke-linecap="round"
          vector-effect="non-scaling-stroke"
        />
      {:else}
        <polyline
          points={seg.points.map((p) => `${p.x},${p.y}`).join(" ")}
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          vector-effect="non-scaling-stroke"
        />
      {/if}
    {/each}
    {#if marker}
      <!-- Scrub marker: an 8px dot with a 2px surface ring, drawn as zero-length
           round-cap lines so the non-uniform viewBox scaling can't distort it. -->
      <line
        x1={marker.x}
        y1={marker.y}
        x2={marker.x}
        y2={marker.y}
        stroke="var(--color-night-2)"
        stroke-width="12"
        stroke-linecap="round"
        vector-effect="non-scaling-stroke"
      />
      <line
        x1={marker.x}
        y1={marker.y}
        x2={marker.x}
        y2={marker.y}
        stroke="currentColor"
        stroke-width="8"
        stroke-linecap="round"
        vector-effect="non-scaling-stroke"
      />
    {/if}
  </svg>
</div>

<style>
  .sparkline-axis,
  .sparkline-baseline,
  .sparkline-tickmark {
    position: absolute;
    left: 0;
    background: var(--color-haze);
    pointer-events: none;
  }
  .sparkline-axis {
    width: 1px;
  }
  .sparkline-baseline {
    right: 0;
    height: 1px;
  }
  .sparkline-tickmark {
    width: 4px;
    height: 1px;
  }
  .sparkline-tick {
    position: absolute;
    left: 6px;
    pointer-events: none;
    user-select: none;
    font-family: var(--font-mono);
    font-size: 0.6rem;
    line-height: 10px; /* centers the digit on the 5px pad line of the 44px chart */
    color: var(--color-faint);
    text-shadow:
      0 0 3px var(--color-night-2),
      0 0 3px var(--color-night-2);
  }
</style>
