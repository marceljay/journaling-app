/**
 * Minimal SVG sparkline. Scales horizontally to its container (viewBox width
 * 100, non-uniform) but keeps strokes crisp and dots round via
 * non-scaling-stroke, so gaps in the data read clearly. Color = currentColor.
 */
const SVG_NS = "http://www.w3.org/2000/svg";

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

export function sparkline(values: (number | null)[], max = 10, height = 44): SVGElement {
  const W = 100;
  const padY = 5;
  const n = values.length;
  const x = (i: number) => (n <= 1 ? W / 2 : (i / (n - 1)) * W);
  const y = (v: number) => height - padY - (v / max) * (height - padY * 2);

  const svg = svgEl("svg", {
    viewBox: `0 0 ${W} ${height}`,
    preserveAspectRatio: "none",
    class: "spark",
    role: "img",
  });

  // Baseline.
  svg.append(svgEl("line", { x1: 0, y1: height - padY, x2: W, y2: height - padY, class: "spark-base" }));

  // Split into contiguous runs of present values; draw each as a polyline,
  // and isolated points as zero-length round-capped lines (dots).
  let run: { i: number; v: number }[] = [];
  const flush = () => {
    if (run.length === 1) {
      const p = run[0];
      svg.append(svgEl("line", { x1: x(p.i), y1: y(p.v), x2: x(p.i), y2: y(p.v), class: "spark-dot" }));
    } else if (run.length > 1) {
      svg.append(
        svgEl("polyline", { points: run.map((p) => `${x(p.i)},${y(p.v)}`).join(" "), class: "spark-line" }),
      );
    }
    run = [];
  };
  values.forEach((v, i) => {
    if (v === null) flush();
    else run.push({ i, v });
  });
  flush();

  return svg;
}
