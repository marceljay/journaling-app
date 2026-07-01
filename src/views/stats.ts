import { el } from "../ui/dom";
import { sparkline } from "../ui/charts";
import { getVault } from "../state";
import {
  computeStats,
  loggingHeatmap,
  metricSeries,
  periodCaption,
  weekdayCounts,
  type Period,
  type Stats,
} from "../stats/stats";
import { computeCorrelations, type Correlation } from "../stats/correlations";
import { formatDuration } from "../lib/sleep";
import type { Entry } from "../models/types";

function prettyDate(date: string): string {
  return new Date(`${date}T00:00`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** A labeled bar: value text on the right, ember fill proportional to pct (0–1). */
function bar(label: string, value: string, pct: number | null): HTMLElement {
  const fill = el("span", { class: "stat-fill" });
  fill.style.width = pct === null ? "0%" : `${Math.round(pct * 100)}%`;
  return el("div", { class: "stat-row" }, [
    el("span", { class: "stat-label" }, [label]),
    el("span", { class: "stat-track" }, [fill]),
    el("span", { class: "stat-val" }, [value]),
  ]);
}

function section(title: string, ...children: Node[]): HTMLElement {
  return el("section", { class: "settings-section" }, [el("h3", {}, [title]), ...children]);
}

function render(s: Stats): HTMLElement {
  if (s.count === 0) {
    return el("p", { class: "empty" }, ["No entries yet — your statistics will appear here."]);
  }

  const span =
    s.firstDate === s.lastDate
      ? prettyDate(s.firstDate!)
      : `${prettyDate(s.firstDate!)} – ${prettyDate(s.lastDate!)}`;

  const averages = section(
    "Average readings",
    ...s.metrics.map((m) =>
      bar(m.label, m.avg === null ? "—" : m.avg.toFixed(1), m.avg === null ? null : m.avg / 10),
    ),
  );

  const sleep = section(
    "Sleep",
    s.avgInBedMins === null
      ? el("p", { class: "muted" }, ["No nights with both times logged yet."])
      : el("p", { class: "stat-figure" }, [
          el("b", {}, [formatDuration(s.avgInBedMins)]),
          ` average in bed · ${s.nightsLogged} night${s.nightsLogged === 1 ? "" : "s"} logged`,
        ]),
  );

  const checklist = section(
    "Last-night habits",
    s.checklist.length === 0
      ? el("p", { class: "muted" }, ["Nothing answered yet."])
      : el("div", {}, s.checklist.map((c) =>
          bar(
            c.label,
            c.pct === null ? "—" : `${Math.round(c.pct * 100)}% · ${c.yes}/${c.yes + c.no}`,
            c.pct,
          ),
        )),
  );

  const tags = section(
    "Most-used tags",
    s.topTags.length === 0
      ? el("p", { class: "muted" }, ["No tags yet."])
      : el("div", { class: "chips" }, s.topTags.map((t) =>
          el("span", { class: "chip" }, [`#${t.tag}`, el("b", { class: "chip-count" }, [String(t.count)])]),
        )),
  );

  return el("div", {}, [
    el("p", { class: "stat-summary" }, [
      el("b", {}, [String(s.count)]),
      ` entr${s.count === 1 ? "y" : "ies"} · ${span}`,
    ]),
    averages,
    sleep,
    checklist,
    tags,
  ]);
}

function chartCard(label: string, values: (number | null)[], avg: number | null): HTMLElement {
  return el("div", { class: "chart-card" }, [
    el("div", { class: "chart-head" }, [
      el("span", { class: "chart-label" }, [label]),
      el("span", { class: "chart-avg" }, [avg === null ? "—" : `avg ${avg.toFixed(1)}`]),
    ]),
    sparkline(values),
  ]);
}

function trendsSection(entries: Entry[]): HTMLElement {
  const PERIODS: { value: Period; label: string }[] = [
    { value: "week", label: "Week" },
    { value: "month", label: "Month" },
    { value: "quarter", label: "Quarter" },
  ];
  let period: Period = "week";
  const caption = el("div", { class: "readings-title" });
  const charts = el("div", { class: "chart-grid" });
  const buttons: Record<string, HTMLButtonElement> = {};

  const renderCharts = () => {
    caption.textContent = periodCaption(period);
    charts.replaceChildren(
      ...metricSeries(entries, period).map((s) => chartCard(s.label, s.values, s.avg)),
    );
  };
  const setPeriod = (p: Period) => {
    period = p;
    for (const [k, b] of Object.entries(buttons)) b.setAttribute("aria-pressed", String(k === p));
    renderCharts();
  };

  const toggle = el(
    "div",
    { class: "md-toggle", role: "group", "aria-label": "Period" },
    PERIODS.map(({ value, label }) => {
      const b = el("button", {
        type: "button",
        class: "seg-btn",
        onclick: () => setPeriod(value),
      }, [label]) as HTMLButtonElement;
      buttons[value] = b;
      return b;
    }),
  );
  setPeriod("week");

  return el("section", { class: "settings-section" }, [
    el("div", { class: "trends-head" }, [el("h3", {}, ["Trends"]), toggle]),
    caption,
    charts,
  ]);
}

function loggingSection(entries: Entry[]): HTMLElement {
  const wd = weekdayCounts(entries);
  const maxWd = Math.max(1, ...wd.map((d) => d.count));
  const weekdayBars = el("div", {}, wd.map((d) => bar(d.label, String(d.count), d.count / maxWd)));

  const grid = el("div", { class: "heatmap" });
  for (const col of loggingHeatmap(entries, 16)) {
    for (const cell of col) {
      const cls = cell.future ? "heat-cell future" : cell.count > 0 ? "heat-cell on" : "heat-cell";
      grid.append(
        el("div", {
          class: cls,
          title: cell.future
            ? cell.date
            : `${cell.date}: ${cell.count ? `${cell.count} entr${cell.count === 1 ? "y" : "ies"}` : "not logged"}`,
        }),
      );
    }
  }

  return section(
    "Logging",
    el("p", { class: "muted" }, ["Entries by weekday — shorter bars are the days you log least."]),
    weekdayBars,
    el("p", { class: "muted small heatmap-caption" }, ["Last 16 weeks"]),
    el("div", { class: "heatmap-wrap" }, [grid]),
  );
}

function corrRow(c: Correlation): HTMLElement {
  const up = c.r >= 0;
  const fill = el("span", { class: "stat-fill" });
  fill.style.width = `${Math.round(Math.abs(c.r) * 100)}%`;
  return el("div", { class: "corr-row" }, [
    el("span", { class: "corr-desc" }, [el("b", {}, [c.question]), ` · ${c.metric}`]),
    el("span", { class: `corr-track ${up ? "up" : "down"}` }, [fill]),
    el("span", { class: `corr-val ${up ? "up" : "down"}` }, [
      `${up ? "▲" : "▼"} ${c.r.toFixed(2)} · n${c.n}`,
    ]),
  ]);
}

function correlationsSection(entries: Entry[]): HTMLElement {
  const { results, minN, insufficient } = computeCorrelations(entries);
  const children: Node[] = [
    el("p", { class: "muted" }, [
      "How last-night habits relate to your readings. A positive value means the habit tends to go with a higher score. Suggestive only — small samples and many comparisons throw up false signals.",
    ]),
  ];
  if (insufficient) {
    children.push(
      el("p", { class: "muted" }, [
        `Not enough answered questions yet — a pair needs at least ${minN} yes/no answers (don’t-know is excluded).`,
      ]),
    );
  } else if (results.length === 0) {
    children.push(el("p", { class: "muted" }, ["No notable correlations so far."]));
  } else {
    children.push(el("div", {}, results.slice(0, 12).map(corrRow)));
  }
  return section("Habit correlations", ...children);
}

export function statsView(onClose: () => void): HTMLElement {
  const entries = getVault().entries;
  const stats = computeStats(entries);
  const sections: Node[] =
    stats.count === 0
      ? [render(stats)]
      : [
          render(stats),
          trendsSection(entries),
          correlationsSection(entries),
          loggingSection(entries),
        ];

  return el("div", { class: "stats" }, [
    el("header", { class: "bar" }, [
      el("button", { class: "link", onclick: onClose }, ["← Back"]),
      el("h2", {}, ["Statistics"]),
      el("span", {}),
    ]),
    ...sections,
  ]);
}
