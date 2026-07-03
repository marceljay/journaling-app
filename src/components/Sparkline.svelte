<script lang="ts">
  /**
   * Minimal SVG sparkline. Scales horizontally to its container (viewBox width
   * 100, non-uniform) but keeps strokes crisp and dots round via
   * non-scaling-stroke, so gaps in the data read clearly. Color = currentColor.
   */
  interface Segment {
    kind: "dot" | "line";
    points: { x: number; y: number }[];
  }

  interface Props {
    values: (number | null)[];
    max?: number;
    height?: number;
    /** Index of the point to emphasize (pointer scrub); no-op where null / unlogged. */
    highlight?: number | null;
  }
  let { values, max = 10, height = 44, highlight = null }: Props = $props();

  const W = 100;
  const padY = 5;
  const xOf = $derived((i: number) => (values.length <= 1 ? W / 2 : (i / (values.length - 1)) * W));
  const yOf = $derived((v: number) => height - padY - (v / max) * (height - padY * 2));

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
