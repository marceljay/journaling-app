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
  }
  let { values, max = 10, height = 44 }: Props = $props();

  const W = 100;
  const padY = 5;

  const segments = $derived.by((): Segment[] => {
    const n = values.length;
    const x = (i: number) => (n <= 1 ? W / 2 : (i / (n - 1)) * W);
    const y = (v: number) => height - padY - (v / max) * (height - padY * 2);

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
</svg>
