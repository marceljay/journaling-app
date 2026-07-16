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
  }
  let { values, height = 44, highlight = null }: Props = $props();

  const W = 100;
  const padY = 5;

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
    while (hi - lo < MIN_SPAN) {
      if (lo > 0) lo--;
      else hi++;
    }
    return { lo, hi };
  });

  const xOf = $derived((i: number) => (values.length <= 1 ? W / 2 : (i / (values.length - 1)) * W));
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

<svg
  viewBox="0 0 {W} {height}"
  preserveAspectRatio="none"
  role="img"
  class="block h-11 w-full overflow-visible"
>
  <line
    x1="0"
    y1={height - padY}
    x2={W}
    y2={height - padY}
    class="stroke-haze"
    stroke-width="1"
    vector-effect="non-scaling-stroke"
  />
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
