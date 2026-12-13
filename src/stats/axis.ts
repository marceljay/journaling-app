/**
 * Date labels for a chart's time axis. Ticks land on round boundaries —
 * whole hours, days, Mondays, month starts or new years — picking the finest
 * step that still leaves room between labels, the way price charts label
 * their x axis.
 */

export interface AxisTick {
  /** Position on the axis, 0 = start … 1 = end. */
  frac: number;
  label: string;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

type Unit = "hour" | "day" | "week" | "month" | "year";
interface Step {
  unit: Unit;
  n: number;
  /** Rough length, to compare against the span. */
  ms: number;
}

const STEPS: Step[] = [
  { unit: "hour", n: 1, ms: HOUR },
  { unit: "hour", n: 3, ms: 3 * HOUR },
  { unit: "hour", n: 6, ms: 6 * HOUR },
  { unit: "hour", n: 12, ms: 12 * HOUR },
  { unit: "day", n: 1, ms: DAY },
  { unit: "day", n: 2, ms: 2 * DAY },
  { unit: "week", n: 1, ms: 7 * DAY },
  { unit: "week", n: 2, ms: 14 * DAY },
  { unit: "month", n: 1, ms: 30 * DAY },
  { unit: "month", n: 3, ms: 91 * DAY },
  { unit: "month", n: 6, ms: 182 * DAY },
  { unit: "year", n: 1, ms: 365 * DAY },
  { unit: "year", n: 2, ms: 730 * DAY },
  { unit: "year", n: 5, ms: 1826 * DAY },
];

/** First boundary of `step` at or after `ms` (local time). */
function firstBoundary(ms: number, step: Step): Date {
  const d = new Date(ms);
  d.setMinutes(0, 0, 0);
  if (step.unit === "hour") {
    while (d.getTime() < ms || d.getHours() % step.n !== 0) d.setHours(d.getHours() + 1);
    return d;
  }
  d.setHours(0);
  if (step.unit === "day") {
    if (d.getTime() < ms) d.setDate(d.getDate() + 1);
    return d;
  }
  if (step.unit === "week") {
    if (d.getTime() < ms) d.setDate(d.getDate() + 1);
    while (d.getDay() !== 1) d.setDate(d.getDate() + 1); // Monday
    return d;
  }
  d.setDate(1);
  if (step.unit === "month") {
    if (d.getTime() < ms) d.setMonth(d.getMonth() + 1);
    while (d.getMonth() % step.n !== 0) d.setMonth(d.getMonth() + 1);
    return d;
  }
  d.setMonth(0);
  if (d.getTime() < ms) d.setFullYear(d.getFullYear() + 1);
  while (d.getFullYear() % step.n !== 0) d.setFullYear(d.getFullYear() + 1);
  return d;
}

function advance(d: Date, step: Step): void {
  if (step.unit === "hour") d.setHours(d.getHours() + step.n);
  else if (step.unit === "day") d.setDate(d.getDate() + step.n);
  else if (step.unit === "week") d.setDate(d.getDate() + 7 * step.n);
  else if (step.unit === "month") d.setMonth(d.getMonth() + step.n);
  else d.setFullYear(d.getFullYear() + step.n);
}

function format(d: Date, step: Step, spanMs: number, locale: string): string {
  if (step.unit === "hour") {
    // Midnight names the day instead, so a multi-day hourly axis stays readable.
    if (d.getHours() === 0) return d.toLocaleDateString(locale, { day: "numeric", month: "short" });
    return d.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  }
  if (step.unit === "day" || step.unit === "week") return d.toLocaleDateString(locale, { day: "numeric", month: "short" });
  if (step.unit === "month") {
    // Over a year, January carries the year so the reader knows where they are.
    if (spanMs > 300 * DAY && d.getMonth() === 0) return String(d.getFullYear());
    return d.toLocaleDateString(locale, spanMs > 300 * DAY ? { month: "short", year: "2-digit" } : { month: "short" });
  }
  return String(d.getFullYear());
}

/** Label for the axis end: "Now" / "Today" when the window runs up to the
 *  present, else the end's time (hourly axis) or date. */
function endLabel(endMs: number, step: Step, span: number, locale: string, now: number): string {
  const end = new Date(endMs);
  if (step.unit === "hour") {
    if (Math.abs(now - endMs) < 60_000) return "Now";
    return end.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  }
  if (end.toDateString() === new Date(now).toDateString()) return "Today";
  return end.toLocaleDateString(
    locale,
    span > 300 * DAY ? { month: "short", year: "2-digit" } : { day: "numeric", month: "short" },
  );
}

/**
 * Ticks for the axis [startMs, endMs], at most `maxTicks` of them, always
 * ending with a label at the right edge ("Today" or the end date) so the
 * reader knows where the chart stops. Round ticks too close to that edge
 * label are dropped rather than overlapping it.
 */
export function dateTicks(
  startMs: number,
  endMs: number,
  maxTicks: number,
  locale: string,
  now = Date.now(),
): AxisTick[] {
  const span = endMs - startMs;
  if (!(span > 0) || maxTicks < 1) return [];
  // One slot is kept for the end label.
  const slots = Math.max(1, maxTicks - 1);
  const step = STEPS.find((s) => span / s.ms <= slots) ?? STEPS[STEPS.length - 1];
  const ticks: AxisTick[] = [];
  const d = firstBoundary(startMs, step);
  const minGap = 0.7 / maxTicks; // keep a label's width between neighbours
  for (let guard = 0; d.getTime() <= endMs && guard < 200; guard++) {
    const frac = (d.getTime() - startMs) / span;
    if (frac <= 1 - minGap) ticks.push({ frac, label: format(d, step, span, locale) });
    advance(d, step);
  }
  const end = endLabel(endMs, step, span, locale, now);
  // A round tick naming the same day as the end label would repeat it.
  return [...ticks.filter((t) => t.label !== end), { frac: 1, label: end }];
}
