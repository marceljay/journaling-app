<script lang="ts">
  /**
   * Visual bench for Sparkline.svelte — a dev-only page, not a test: it renders
   * the component against deliberately awkward inputs side by side so the
   * geometry can be eyeballed without hunting for a real journal that happens
   * to have the shape you need. Reach for it after touching the component's
   * scaling, gap or dot maths. Served at /_sparkline-harness.html in dev; it is
   * not a Vite build input, so it never ships.
   */
  import Sparkline from "./src/components/Sparkline.svelte";
  import { trendMovingAverage, type TrendPoint } from "./src/stats/stats";

  /** The real moving average the app overlays, length-aligned back onto
   *  `values` (nulls where nothing was logged) as Sparkline expects.
   *  `undefined` under 4 points, where trendMovingAverage declines to smooth. */
  function smoothFor(values: (number | null)[]): (number | null)[] | undefined {
    const at: number[] = [];
    const points: TrendPoint[] = [];
    values.forEach((v, i) => {
      if (v == null) return;
      at.push(i);
      points.push({ id: `p${i}`, date: "2026-01-01", time: "12:00", value: v, x: 0, gap: false });
    });
    const avg = trendMovingAverage(points);
    if (!avg) return undefined;
    const out: (number | null)[] = values.map(() => null);
    at.forEach((i, k) => (out[i] = avg[k]));
    return out;
  }

  /** ~4 months of twice-daily entries with a slow drift under the noise —
   *  the density the full-page chart hits at the "All" range. */
  const dense = Array.from({ length: 120 }, (_, i) => {
    const drift = 4 + (i / 119) * 3;
    return Math.round((drift + Math.sin(i / 3) * 1.4 + Math.cos(i / 7) * 0.8) * 10) / 10;
  });
  /** Uneven positions for the same series: entries cluster in the mornings and
   *  evenings rather than landing on a regular grid. */
  const denseXs = dense.map((_, i) => {
    const day = Math.floor(i / 2);
    const hour = i % 2 === 0 ? 8 : 21;
    return (day * 24 + hour) / (60 * 24);
  });

  interface Case {
    label: string;
    /** What to look for — the point of the case, not a description of it. */
    note: string;
    values: (number | null)[];
    highlight?: number;
    xs?: number[];
    gaps?: boolean[];
    /** Overlay the real moving-average trendline. */
    smooth?: boolean;
    height?: number;
    /** Span the full grid width — for series too dense to read in a half. */
    wide?: boolean;
  }

  const cases: Case[] = [
    {
      label: "Health hovering 9–10",
      note: "The original flat-line complaint: the axis must fit 9–10, not 0–10.",
      values: [9, 9.5, 10, 9, 9.5, 10, 10, 9, 9.5, 10, 9.5, 9, 10, 9.5],
    },
    {
      label: "Full range with nulls",
      note: "Skipped indices: line goes faint + dashed across each, no dot.",
      values: [3, null, 7, 8, null, null, 2, 9, 5, null, 6, 10, 4, 7],
    },
    {
      label: "All identical (min span)",
      note: "Constant data sits mid-band on a span of 2 — never a divide-by-zero.",
      values: [7, 7, 7, 7, 7, 7, 7],
    },
    {
      label: "Low values near 0",
      note: "Lower bound must clamp at 0 and not widen below it.",
      values: [0, 1, 0.5, 1, 0, 0.5, 1],
    },
    {
      label: "Single value",
      note: "One dot, centred, no line. Axis still labelled.",
      values: [null, null, 8, null, null],
    },
    {
      label: "With scrub marker",
      note: "Marker ring sits exactly on its dot.",
      values: [9, 9.5, 10, 9, 9.5, 10, 10, 9, 9.5, 10, 9.5, 9, 10, 9.5],
      highlight: 4,
    },
    {
      label: "Time-spaced (xs)",
      note: "Same 8 values, spaced by real time — a burst, then a long quiet stretch.",
      values: [5, 6, 5.5, 7, 6.5, 4, 8, 7.5],
      xs: [0, 0.02, 0.05, 0.08, 0.55, 0.6, 0.95, 1],
    },
    {
      label: "Multi-day gaps (gaps[])",
      note: "No nulls — every point is logged, but the flagged segments bridge >1 day and must read faint/dashed anyway.",
      values: [6, 6.5, 7, 5, 5.5, 8, 7, 6],
      gaps: [false, false, false, true, false, false, true, false],
    },
    {
      label: "With trendline",
      note: "Moving average rides through the noise without leaving the band.",
      values: [3, 8, 4, 9, 5, 7, 4, 8, 6, 9, 5, 8, 6, 7],
      smooth: true,
    },
    {
      label: "Too few points to smooth",
      note: "Under 4 points trendMovingAverage returns null — the overlay must simply be absent, not a stub line.",
      values: [4, 8, 5],
      smooth: true,
    },
    {
      label: "Dense — 120 points, card height",
      note: "iOS dot-skew check (b76cce3): every dot must be round, not a slanted ellipse. Strokes uniform at this squeeze.",
      values: dense,
      wide: true,
    },
    {
      label: "Dense — full-page height, all three props",
      note: "xs + gaps + smooth together at the height TrendDetail uses. The trendline must not touch the y-axis.",
      values: dense,
      xs: denseXs,
      gaps: dense.map((_, i) => i === 40 || i === 41 || i === 90),
      smooth: true,
      height: 200,
      highlight: 60,
      wide: true,
    },
  ];
</script>

<div class="mx-auto grid max-w-3xl grid-cols-2 gap-3.5 p-6">
  {#each cases as c (c.label)}
    <div
      class="rounded-sm border border-haze-soft bg-night-2 px-3.5 pb-2 pt-3 text-ember"
      class:col-span-2={c.wide}
    >
      <div class="mb-1 text-[0.72rem] uppercase tracking-[0.1em] text-muted">{c.label}</div>
      <div class="mb-2 text-[0.7rem] leading-snug text-muted opacity-70">{c.note}</div>
      <Sparkline
        values={c.values}
        highlight={c.highlight ?? null}
        xs={c.xs}
        gaps={c.gaps}
        smooth={c.smooth ? smoothFor(c.values) : undefined}
        height={c.height ?? 44}
      />
    </div>
  {/each}
</div>
