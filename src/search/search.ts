import { entryTags, type CategoryId, type Entry, type TriState } from "../models/types";

/**
 * Only text the user actually wrote (plus the date). Checklist answers are
 * deliberately NOT searched: answering "yes" to a question doesn't write its
 * words into the entry, and common words in question labels ("bed", "sleep")
 * would match nearly every entry. Question aggregation lives in Stats.
 */
function haystack(e: Entry): string {
  return [
    e.date,
    e.body,
    e.tags.join(" "),
    e.location?.name ?? "",
    e.metrics.sleep.note,
    e.metrics.sleep.dreams ?? "",
    e.metrics.sleep.tags.join(" "),
    e.metrics.health.note,
    e.metrics.health.tags.join(" "),
  ]
    .join(" ")
    .toLowerCase();
}

/** Simple in-memory full-text filter: every whitespace token must match. */
export function searchEntries(entries: Entry[], query: string): Entry[] {
  const q = query.trim().toLowerCase();
  if (!q) return entries;
  const tokens = q.split(/\s+/);
  return entries.filter((e) => {
    const hay = haystack(e);
    return tokens.every((t) => hay.includes(t));
  });
}

/** Entries carrying every tag in `tags` (AND), across any category. Selecting
 *  none is a no-op filter, so callers can compose it unconditionally. */
export function filterByTags(entries: Entry[], tags: string[]): Entry[] {
  if (tags.length === 0) return entries;
  return entries.filter((e) => {
    const has = new Set(entryTags(e));
    return tags.every((t) => has.has(t));
  });
}

/** A reading an entry can be filtered on: Mood and Energy are per-moment,
 *  Sleep and Health are the scores of their blocks. */
export type FilterMetric = "mood" | "energy" | "sleep" | "health";

/**
 * One requirement an entry must meet. `answer`: checklist question `qid` in
 * `category` was answered `state`. `metric`: the reading is scored and at
 * least / at most `value` (0–10).
 */
export type EntryCondition =
  | { kind: "answer"; category: CategoryId; qid: string; state: Exclude<TriState, "unknown"> }
  | { kind: "metric"; metric: FilterMetric; op: "atLeast" | "atMost"; value: number };

export function metricScore(e: Entry, metric: FilterMetric): number | null {
  switch (metric) {
    case "mood":
      return e.metrics.mood;
    case "energy":
      return e.metrics.energy;
    case "sleep":
      return e.metrics.sleep.score;
    case "health":
      return e.metrics.health.score;
  }
}

function meets(e: Entry, c: EntryCondition): boolean {
  if (c.kind === "answer") {
    return (e.checklists?.[c.category] ?? []).some((it) => it.id === c.qid && it.state === c.state);
  }
  const v = metricScore(e, c.metric);
  if (v === null) return false; // unrated never matches a level
  return c.op === "atLeast" ? v >= c.value : v <= c.value;
}

/** Entries meeting every condition (AND). An empty list is a no-op, like
 *  filterByTags. An unanswered question or unrated reading matches nothing. */
export function filterByConditions(entries: Entry[], conditions: EntryCondition[]): Entry[] {
  if (conditions.length === 0) return entries;
  return entries.filter((e) => conditions.every((c) => meets(e, c)));
}
