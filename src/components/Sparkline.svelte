<script lang="ts">
  import { dateTicks } from "../stats/axis";

  /**
   * Minimal SVG sparkline. Scales horizontally to its container (viewBox width
   * 100, non-uniform) but keeps strokes crisp and dots round via
   * non-scaling-stroke. Each logged value gets a dot; a segment is drawn faint
   * and dashed where it merely bridges an empty stretch (an unlogged null, or a
   * caller-marked multi-day gap) so interpolated stretches read as such. Color
   * = currentColor.
   */
  interface Props {
    values: (number | null)[];
    height?: number;
    /** Index of the point to emphasize (pointer scrub); no-op where null / unlogged. */
    highlight?: number | null;
    /** Optional x position per value in [0,1] (same length as values). When set,
     *  points are placed by these instead of evenly by index — used to space a
     *  trend by real time. Omit for the default even spacing. */
    xs?: number[];
    /** Optional per-value flag: the segment leading into value i bridges a gap
     *  (>1 day with no entry) and should render faint/dashed. */
    gaps?: boolean[];
    /** Optional smoothed series (same length as values, same x positions) drawn
     *  as a second line over the data — the moving-average trendline. Nulls are
     *  skipped; the line is continuous across them. */
    smooth?: (number | null)[];
    /** Time window the x positions span. When set, date labels are drawn
     *  under the plot at round boundaries (see dateTicks). */
    axis?: { startMs: number; endMs: number };
    dateLocale?: string;
    /** Leave out the y-axis numbers (the range slider's overview strip). */
    bare?: boolean;
  }
  let { values, height = 44, highlight = null, xs, gaps, smooth, axis, dateLocale = "en", bare = false }: Props = $props();

  const padY = 5;
  /** px inset of the data plot from the left edge, clearing the axis and its labels' start. */
  const PAD_LEFT = 10;

  /**
   * The plot's real pixel width, measured. The viewBox is then 1:1 with pixels
   * (uniform scale), so dots stay perfectly round and strokes uniform in every
   * browser. The earlier approach — a fixed 100-wide viewBox stretched with
   * `preserveAspectRatio="none"` — needed `non-scaling-stroke` to keep the round
   * dot-caps circular, and iOS/WebKit skews those caps under the non-uniform
   * transform, rendering the dots as slanted ellipses. A measured, uniform box
   * sidesteps the whole class of bug. `W` falls back until first measure.
   */
  let svgW = $state(0);
  const W = $derived(svgW || 280);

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

  interface Seg {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    /** Faint + dashed: this segment only bridges an empty stretch. */
    faint: boolean;
  }

  const plot = $derived.by(() => {
    const lines: Seg[] = [];
    const dots: { x: number; y: number }[] = [];
    let prev: { i: number; v: number } | null = null;
    values.forEach((v, i) => {
      if (v == null) return;
      dots.push({ x: xOf(i), y: yOf(v) });
      if (prev) {
        // Faint when the segment merely bridges a stretch with no logged value:
        // skipped null indices, or a caller-flagged multi-day gap.
        const faint = i - prev.i > 1 || gaps?.[i] === true;
        lines.push({ x1: xOf(prev.i), y1: yOf(prev.v), x2: xOf(i), y2: yOf(v), faint });
      }
      prev = { i, v };
    });
    return { lines, dots };
  });

  /** The moving-average overlay as an SVG polyline `points` string, or "" when
   *  there's nothing to draw. Continuous across nulls (no gap styling). */
  const smoothPath = $derived.by(() => {
    if (!smooth || smooth.length !== values.length) return "";
    const pts: string[] = [];
    smooth.forEach((v, i) => {
      if (v != null) pts.push(`${xOf(i)},${yOf(v)}`);
    });
    return pts.length >= 2 ? pts.join(" ") : "";
  });

  /** Date labels: about one per 70px of plot, so they never collide. */
  const ticks = $derived(axis ? dateTicks(axis.startMs, axis.endMs, Math.max(2, Math.floor(W / 70)), dateLocale) : []);
</script>

<div class="relative">
  <!-- Scale indication: a hairline y-axis with a tick mark and number at each
       domain bound, plus the baseline. Drawn as HTML overlays (CSS-positioned
       in px) rather than in the SVG, so the axis and labels sit at fixed edges
       regardless of the data plot's width. The svg holding the data marks is
       inset by PAD_LEFT so the trendline never touches the axis; scrub consumers
       must therefore measure the svg, not this wrapper. The label halo is the
       card surface, same assumption the scrub-marker ring already makes. -->
  <span class="sparkline-axis" style:top="{padY}px" style:bottom="{padY}px"></span>
  <span class="sparkline-baseline" style:bottom="{padY - 0.5}px"></span>
  <span class="sparkline-tickmark" style:top="{padY - 0.5}px"></span>
  <span class="sparkline-tickmark" style:bottom="{padY - 0.5}px"></span>
  {#if !bare}
    <span class="sparkline-tick" style:top="0">{domain.hi}</span>
    <span class="sparkline-tick" style:bottom="0">{domain.lo}</span>
  {/if}
  <svg
    bind:clientWidth={svgW}
    viewBox="0 0 {W} {height}"
    role="img"
    class="block overflow-visible"
    style:height="{height}px"
    style:margin-left="{PAD_LEFT}px"
    style:width="calc(100% - {PAD_LEFT}px)"
  >
    {#each ticks as t (t.frac)}
      <line x1={t.frac * W} y1={height - padY} x2={t.frac * W} y2={height - padY + 3} class="stroke-haze" stroke-width="1" />
    {/each}
    {#each plot.lines as s, i (i)}
      <line
        x1={s.x1}
        y1={s.y1}
        x2={s.x2}
        y2={s.y2}
        class={s.faint ? "stroke-faint" : ""}
        stroke={s.faint ? undefined : "currentColor"}
        stroke-width={s.faint ? 1.5 : 2}
        stroke-dasharray={s.faint ? "2 3" : null}
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    {/each}
    <!-- Moving-average trendline: a second, cool-toned line over the data (the
         one data-secondary hue in the system), drawn before the dots so they
         stay crisp on top. -->
    {#if smoothPath}
      <polyline
        points={smoothPath}
        fill="none"
        class="stroke-cool"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        opacity="0.9"
      />
    {/if}
    <!-- A dot at every logged entry: a currentColor disc with a small surface
         core, so it reads as an open ring against the line. Real circles under
         the uniform (1:1-px) viewBox, so they stay round in every browser. -->
    {#each plot.dots as d, i (i)}
      <circle cx={d.x} cy={d.y} r="2.5" fill="currentColor" />
      <circle cx={d.x} cy={d.y} r="1.2" fill="var(--color-night-2)" />
    {/each}
    {#if marker}
      <!-- Scrub marker: a 6px-radius dot with a surface ring. -->
      <circle cx={marker.x} cy={marker.y} r="6" fill="var(--color-night-2)" />
      <circle cx={marker.x} cy={marker.y} r="4" fill="currentColor" />
    {/if}
  </svg>
</div>
{#if ticks.length > 0}
  <!-- Date labels, under the plot and inset like it. Labels near an edge
       align to that edge so they never spill out of the card. -->
  <div class="sparkline-dates" style:margin-left="{PAD_LEFT}px" aria-hidden="true">
    {#each ticks as t (t.frac)}
      <span
        style:left="{t.frac * 100}%"
        style:transform={t.frac < 0.06 ? "none" : t.frac > 0.94 ? "translateX(-100%)" : "translateX(-50%)"}
        >{t.label}</span
      >
    {/each}
  </div>
{/if}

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
  .sparkline-dates {
    position: relative;
    height: 14px;
    margin-top: 2px;
    pointer-events: none;
    user-select: none;
  }
  .sparkline-dates span {
    position: absolute;
    top: 0;
    white-space: nowrap;
    font-family: var(--font-mono);
    font-size: 0.6rem;
    line-height: 14px;
    color: var(--color-faint);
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
