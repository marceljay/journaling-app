import { CATEGORIES, questionLabelIndex, type CategoryId, type CategoryQuestions, type Entry } from "../models/types";
import { inBedMinutes } from "../lib/sleep";
import { journalDayOf } from "../lib/datetime";

export interface MetricAvg {
  label: string;
  /** Mean on the 0–10 scale, or null when there are no entries. */
  avg: number | null;
}

export interface ChecklistStat {
  /** Stable question id — labels can collide (two questions, same wording). */
  id: string;
  label: string;
  /** Which category this question belongs to. */
  category: CategoryId;
  categoryLabel: string;
  yes: number;
  no: number;
  /** Share answered "yes", among answered (yes+no); null when none answered. */
  pct: number | null;
  /** For a `specify` question: how often each listed detail came with a
   *  "yes", one count per journal day, most frequent first. Empty otherwise. */
  details: TagCount[];
  /** "Yes" days that listed at least one detail. */
  detailDays: number;
}

export interface TagCount {
  tag: string;
  count: number;
}

export interface NapStats {
  /** Journal days with at least one nap logged. */
  days: number;
  /** Journal days in the data set (for the "x of y days" caption). */
  totalDays: number;
  /** Individual naps logged. */
  count: number;
  /** Mean nap length over naps with a duration; null when none have one. */
  avgMinutes: number | null;
  /** "Fell asleep?" tallies across all naps. */
  fellAsleep: { yes: number; almost: number; no: number };
}

export interface Stats {
  count: number;
  firstDate?: string;
  lastDate?: string;
  metrics: MetricAvg[];
  avgInBedMins: number | null;
  nightsLogged: number;
  naps: NapStats;
  checklist: ChecklistStat[];
  topTags: TagCount[];
}

/** Mean of the non-null values; null when none. Unrated scores (null) are
 *  genuinely missing data and never count toward an average. */
function mean(values: (number | null)[]): number | null {
  const xs = values.filter((v): v is number => v !== null);
  if (xs.length === 0) return null;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

// --- Time-series trends ----------------------------------------------------

export type Period = "week" | "month" | "quarter";

/** One entry's reading, for the per-entry trend (no same-day averaging). */
export interface TrendPoint {
  /** The entry behind this point, so a chart can open it. */
  id: string;
  /** Journal day (YYYY-MM-DD) the entry counts for. */
  date: string;
  /** Local HH:MM the entry was written. */
  time: string;
  value: number;
  /** Position on the period's time axis, 0 = window start … 1 = now. Points are
   *  spaced by real time, so two entries 2h apart sit close and 16h apart far. */
  x: number;
  /** The entry's timestamp (local date + time), in ms. */
  t: number;
  /** True when a whole calendar day (or more) with no entry sits between this
   *  point and the previous one — the connecting line is then an extrapolation. */
  gap: boolean;
}

export interface EntryTrend {
  label: string;
  /** One point per entry with a value, oldest → newest. */
  points: TrendPoint[];
  avg: number | null;
}

const METRIC_DEFS: { label: string; get: (e: Entry) => number | null; dayFact?: boolean }[] = [
  { label: "Mood", get: (e) => e.metrics.mood },
  { label: "Energy", get: (e) => e.metrics.energy },
  // Sleep is a nightly figure mirrored across a day's entries, not a moment
  // reading: it stays one point per day and is left out of the time-of-day view.
  { label: "Sleep", get: (e) => e.metrics.sleep.score, dayFact: true },
  { label: "Health", get: (e) => e.metrics.health.score },
];

function midnight(d: Date): Date {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}

function dayDiff(dateStr: string, today: Date): number {
  const that = midnight(new Date(`${dateStr}T00:00`));
  return Math.round((today.getTime() - that.getTime()) / 86_400_000);
}

/** How many trailing days each trend period spans. */
const PERIOD_DAYS: Record<Period, number> = { week: 7, month: 30, quarter: 90 };

/**
 * Per-entry trend for each metric within the period window: every entry that
 * has a value is its own point, ordered oldest → newest, with **no same-day
 * averaging** — two entries on one day are two points. Momentary readings
 * (mood/energy/health) are per entry; Sleep is a nightly day-fact, so it keeps
 * a single point per day (the day's first logged night).
 */
export function entryTrends(entries: Entry[], period: Period, cutoff = "00:00"): EntryTrend[] {
  return entryTrendsOverDays(entries, PERIOD_DAYS[period], cutoff);
}

/** An entry's position on the time axis (its stated date + time, local). */
const timeOf = (e: Entry) => new Date(`${e.date}T${e.time || "12:00"}`).getTime();

/**
 * Shared core: plot an already-filtered set of entries onto the axis
 * [startMs, endMs]. Callers decide *which* entries belong in the window —
 * the trailing-day presets select by journal day, the zoomable chart by
 * timestamp — because those two answer differently for an entry stamped later
 * today, and the presets' answer is the one the home strip has always used.
 */
function buildTrends(inWindow: Entry[], startMs: number, endMs: number, cutoff: string): EntryTrend[] {
  const span = Math.max(1, endMs - startMs);
  const ordered = [...inWindow].sort((a, b) => timeOf(a) - timeOf(b));

  const daysBetween = (a: string, b: string) =>
    Math.round((Date.parse(`${b}T00:00`) - Date.parse(`${a}T00:00`)) / 86_400_000);

  return METRIC_DEFS.map(({ label, get, dayFact }) => {
    const points: TrendPoint[] = [];
    const seenDay = new Set<string>();
    let prevDay: string | null = null;
    for (const e of ordered) {
      const v = get(e);
      if (v === null) continue;
      const day = journalDayOf(e, cutoff);
      if (dayFact && seenDay.has(day)) continue; // one nightly figure per day
      seenDay.add(day);
      const x = Math.min(1, Math.max(0, (timeOf(e) - startMs) / span));
      // Gap = a whole calendar day (or more) with no plotted entry in between.
      const gap = prevDay !== null && daysBetween(prevDay, day) > 1;
      points.push({ id: e.id, date: day, time: e.time, value: v, x, t: timeOf(e), gap });
      prevDay = day;
    }
    return { label, points, avg: mean(points.map((p) => p.value)) };
  });
}

/** As {@link entryTrends}, over an explicit trailing-day window (home strip). */
export function entryTrendsOverDays(entries: Entry[], days: number, cutoff = "00:00"): EntryTrend[] {
  const today = midnight(new Date());
  // Time axis: [now − days, now] in ms. A point's x is its real clock position
  // in that window, so spacing reflects hours elapsed, not entry count.
  const now = Date.now();
  const inWindow = entries.filter((e) => {
    const diff = dayDiff(journalDayOf(e, cutoff), today);
    return diff >= 0 && diff < days;
  });
  return buildTrends(inWindow, now - days * 86_400_000, now, cutoff);
}

/**
 * Per-entry trend over an arbitrary time range — what the zoomable trend charts
 * pan and zoom over. Unlike the trailing-day presets this selects by timestamp,
 * so the window can be any slice of history, down to a few hours.
 */
export function entryTrendsInRange(
  entries: Entry[],
  startMs: number,
  endMs: number,
  cutoff = "00:00",
): EntryTrend[] {
  const inWindow = entries.filter((e) => {
    const t = timeOf(e);
    return t >= startMs && t <= endMs;
  });
  return buildTrends(inWindow, startMs, endMs, cutoff);
}

/**
 * Oldest → newest entry timestamps, the limit a chart may zoom out to.
 * Null when nothing is logged. The end is never earlier than now, so "all
 * history" always runs up to today rather than stopping at the last entry.
 */
export function trendExtent(entries: Entry[]): { startMs: number; endMs: number } | null {
  if (entries.length === 0) return null;
  const times = entries.map(timeOf).filter((t) => Number.isFinite(t));
  if (times.length === 0) return null;
  return { startMs: Math.min(...times), endMs: Math.max(Date.now(), ...times) };
}

/** The time window a period preset plots, ending now — the trend charts' x axis. */
export function periodWindow(period: Period, now = Date.now()): { startMs: number; endMs: number } {
  return { startMs: now - PERIOD_DAYS[period] * 86_400_000, endMs: now };
}

/** Short label for a period's range button: "Past 7d", "Past 30d", "Past 90d". */
export function periodLabel(period: Period): string {
  return `Past ${PERIOD_DAYS[period]}d`;
}

export function periodCaption(period: Period): string {
  return { week: "Last 7 days", month: "Last 30 days", quarter: "Last 90 days" }[period];
}

/**
 * Centered moving average of a trend's values — one smoothed reading per point,
 * aligned to the same points (so a chart can draw it against the same x axis).
 * It reads through the day-to-day noise to the underlying drift. The window
 * scales with how many points there are and shrinks at the ends; `null` when
 * there are too few points (<4) to smooth into anything meaningful.
 */
export function trendMovingAverage(points: TrendPoint[]): number[] | null {
  const n = points.length;
  if (n < 4) return null;
  const vals = points.map((p) => p.value);
  // Half-window ≈ n/8 (so the full window is ~a quarter of the series), capped
  // so it smooths noise without flattening the whole line toward the mean.
  const half = Math.max(1, Math.min(15, Math.round(n / 8)));
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    let sum = 0;
    let count = 0;
    for (let j = Math.max(0, i - half); j <= Math.min(n - 1, i + half); j++) {
      sum += vals[j];
      count++;
    }
    out.push(sum / count);
  }
  return out;
}

// --- Time of day -----------------------------------------------------------

export interface HourStat {
  hour: number;
  /** Mean score across entries logged in this hour; null when none. */
  avg: number | null;
  /** Entries logged in this hour with a value. */
  n: number;
}

export interface TimeOfDayStat {
  label: string;
  /** 24 buckets, hour 0 → 23. */
  hours: HourStat[];
  /** Mean across every logged entry for this metric. */
  avg: number | null;
}

/** Hour 0–23 from a local HH:MM string, or null if unparseable. */
function hourOf(time: string): number | null {
  const m = /^(\d{1,2}):\d{2}/.exec(time);
  if (!m) return null;
  const h = Number(m[1]);
  return h >= 0 && h < 24 ? h : null;
}

/**
 * Average of each momentary reading (mood/energy/health) by hour of day, across
 * every entry — this is where an afternoon energy dip or a bright-morning mood
 * shows up. Sleep is excluded: its score is last night's, not the log time's.
 */
export function timeOfDay(entries: Entry[]): TimeOfDayStat[] {
  return METRIC_DEFS.filter((m) => !m.dayFact).map(({ label, get }) => {
    const sums = new Array(24).fill(0);
    const counts = new Array(24).fill(0);
    for (const e of entries) {
      const v = get(e);
      if (v === null) continue;
      const h = hourOf(e.time);
      if (h === null) continue;
      sums[h] += v;
      counts[h] += 1;
    }
    const hours: HourStat[] = Array.from({ length: 24 }, (_, h) => ({
      hour: h,
      avg: counts[h] ? sums[h] / counts[h] : null,
      n: counts[h],
    }));
    return { label, hours, avg: mean(entries.map(get)) };
  });
}

// --- Logging cadence -------------------------------------------------------

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Entry counts per weekday (Mon→Sun) so under-logged days stand out. */
export function weekdayCounts(entries: Entry[], cutoff = "00:00"): { label: string; count: number }[] {
  const counts = new Array(7).fill(0);
  for (const e of entries) {
    const wd = (new Date(`${journalDayOf(e, cutoff)}T00:00`).getDay() + 6) % 7; // 0 = Monday
    counts[wd]++;
  }
  return WEEKDAYS.map((label, i) => ({ label, count: counts[i] }));
}

export interface HeatCell {
  date: string;
  count: number;
  future: boolean;
}

/** Contribution-style grid: `weeks` columns of 7 days (Mon→Sun), oldest first. */
export function loggingHeatmap(entries: Entry[], weeks = 16, cutoff = "00:00"): HeatCell[][] {
  const byDay = new Map<string, number>();
  for (const e of entries) {
    const day = journalDayOf(e, cutoff);
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
  }

  const today = midnight(new Date());
  const monThisWeek = new Date(today);
  monThisWeek.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const start = new Date(monThisWeek);
  start.setDate(monThisWeek.getDate() - (weeks - 1) * 7);

  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  const cols: HeatCell[][] = [];
  for (let w = 0; w < weeks; w++) {
    const col: HeatCell[] = [];
    for (let day = 0; day < 7; day++) {
      const d = new Date(start);
      d.setDate(start.getDate() + w * 7 + day);
      const key = fmt(d);
      col.push({ date: key, count: byDay.get(key) ?? 0, future: d.getTime() > today.getTime() });
    }
    cols.push(col);
  }
  return cols;
}

/**
 * `questions` (the current definitions) enables read-time label resolution:
 * renamed questions show their new label on old answers, deleted questions
 * are hidden. Without it, the labels stored on each entry are used as-is.
 */
export function computeStats(entries: Entry[], questions?: CategoryQuestions, cutoff = "00:00"): Stats {
  const dates = entries.map((e) => journalDayOf(e, cutoff)).sort();

  // Day-scoped facts (sleep block, checklist answers) are mirrored across all
  // of a day's entries (state.ts syncDayFacts), so aggregate them over one
  // entry per journal day — otherwise a two-entry day would count its night
  // and habits twice. Per-moment scores (mood/energy/health) stay per-entry.
  const firstOfDay = new Map<string, Entry>();
  for (const e of entries) {
    const d = journalDayOf(e, cutoff);
    if (!firstOfDay.has(d)) firstOfDay.set(d, e);
  }
  const daily = [...firstOfDay.values()];

  const metrics: MetricAvg[] = [
    { label: "Mood", avg: mean(entries.map((e) => e.metrics.mood)) },
    { label: "Energy", avg: mean(entries.map((e) => e.metrics.energy)) },
    { label: "Sleep", avg: mean(daily.map((e) => e.metrics.sleep.score)) },
    { label: "Health", avg: mean(entries.map((e) => e.metrics.health.score)) },
  ];

  const inBed: number[] = [];
  for (const e of daily) {
    const m = inBedMinutes(e.metrics.sleep.lightsOff, e.metrics.sleep.gotUp);
    if (m !== null) inBed.push(m);
  }

  // Naps are day-facts too — tally over one entry per day.
  const naps: NapStats = {
    days: 0,
    totalDays: daily.length,
    count: 0,
    avgMinutes: null,
    fellAsleep: { yes: 0, almost: 0, no: 0 },
  };
  const napMins: number[] = [];
  for (const e of daily) {
    const dayNaps = e.metrics.sleep.naps ?? [];
    if (dayNaps.length > 0) naps.days++;
    for (const n of dayNaps) {
      naps.count++;
      if (n.minutes !== null) napMins.push(n.minutes);
      naps.fellAsleep[n.fellAsleep]++;
    }
  }
  naps.avgMinutes = mean(napMins);

  // Aggregate checklist answers per question, ignoring "unknown". Keyed by
  // category + stable question id, so a rename doesn't split a question's
  // history and identical labels in different categories don't merge.
  const index = questions && questionLabelIndex(questions);
  const order: string[] = [];
  const tally = new Map<
    string,
    {
      qid: string;
      label: string;
      category: CategoryId;
      categoryLabel: string;
      yes: number;
      no: number;
      details: Map<string, number>;
      detailDays: number;
    }
  >();
  for (const e of daily) {
    for (const { id, label: categoryLabel } of CATEGORIES) {
      const current = index?.[id];
      for (const item of e.checklists?.[id] ?? []) {
        if (item.state === "unknown") continue;
        if (current && !current.has(item.id)) continue; // question since deleted — hidden, answer stays stored
        const key = `${id}:${item.id}`;
        let t = tally.get(key);
        if (!t) {
          t = {
            qid: item.id,
            label: current?.get(item.id) ?? item.label,
            category: id,
            categoryLabel,
            yes: 0,
            no: 0,
            details: new Map(),
            detailDays: 0,
          };
          tally.set(key, t);
          order.push(key);
        }
        if (item.state === "yes") {
          t.yes++;
          // Details are kept when the answer flips away from "yes" (so a
          // toggle doesn't lose them); only a "yes" day's list counts.
          const listed = new Set((item.items ?? []).map((d) => d.trim()).filter(Boolean));
          if (listed.size > 0) t.detailDays++;
          for (const d of listed) t.details.set(d, (t.details.get(d) ?? 0) + 1);
        } else t.no++;
      }
    }
  }
  const checklist: ChecklistStat[] = order.map((key) => {
    const { qid, label, category, categoryLabel, yes, no, details, detailDays } = tally.get(key)!;
    const answered = yes + no;
    return {
      id: qid,
      label,
      category,
      categoryLabel,
      yes,
      no,
      pct: answered ? yes / answered : null,
      details: [...details.entries()]
        .map(([tag, count]) => ({ tag, count }))
        .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag)),
      detailDays,
    };
  });

  // Tag frequency across all tag fields.
  const tagTally = new Map<string, number>();
  for (const e of entries) {
    const all = [
      ...e.tags,
      ...e.metrics.sleep.tags,
      ...e.metrics.health.tags,
    ];
    for (const t of new Set(all)) tagTally.set(t, (tagTally.get(t) ?? 0) + 1);
  }
  const topTags = [...tagTally.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
    .slice(0, 10);

  return {
    count: entries.length,
    firstDate: dates[0],
    lastDate: dates[dates.length - 1],
    metrics,
    avgInBedMins: mean(inBed),
    nightsLogged: inBed.length,
    naps,
    checklist,
    topTags,
  };
}

// --- Sick days ---------------------------------------------------------------

export interface SickYear {
  year: number;
  /** Journal days whose average Health score was below the threshold. */
  sick: number;
  /** Journal days with any Health score — the days we know about. */
  rated: number;
  /** Days in the year, or days elapsed so far for the current year. */
  daysInScope: number;
  /** sick / rated; null when no day was rated. */
  shareOfRated: number | null;
  /** sick / daysInScope: the logged count against the whole year. */
  shareOfYear: number;
  /** Interpolation: unrated days assumed sick at the rated days' rate,
   *  i.e. shareOfRated × daysInScope. null when no day was rated. */
  estimated: number | null;
}

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

function dayOfYear(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86_400_000) + 1;
}

/**
 * Sick days per calendar year, most recent first. Health is a per-moment
 * reading, so a journal day counts as sick when the *average* of its Health
 * scores is below `threshold` — one rough hour doesn't make a sick day.
 * `today` (journal day, YYYY-MM-DD) caps the current year's scope at the
 * days elapsed so far.
 */
export function sickDays(entries: Entry[], threshold: number, today: string, cutoff = "00:00"): SickYear[] {
  const byDay = new Map<string, number[]>();
  for (const e of entries) {
    const score = e.metrics.health.score;
    if (score === null) continue;
    const d = journalDayOf(e, cutoff);
    const list = byDay.get(d);
    if (list) list.push(score);
    else byDay.set(d, [score]);
  }
  const years = new Map<number, { sick: number; rated: number }>();
  for (const [day, scores] of byDay) {
    const y = Number(day.slice(0, 4));
    const t = years.get(y) ?? { sick: 0, rated: 0 };
    t.rated++;
    if (mean(scores)! < threshold) t.sick++;
    years.set(y, t);
  }
  const thisYear = Number(today.slice(0, 4));
  return [...years.entries()]
    .sort(([a], [b]) => b - a)
    .map(([year, { sick, rated }]) => {
      const full = isLeap(year) ? 366 : 365;
      const daysInScope = year === thisYear ? Math.max(rated, dayOfYear(today)) : full;
      const shareOfRated = rated ? sick / rated : null;
      return {
        year,
        sick,
        rated,
        daysInScope,
        shareOfRated,
        shareOfYear: sick / daysInScope,
        estimated: shareOfRated === null ? null : shareOfRated * daysInScope,
      };
    });
}
