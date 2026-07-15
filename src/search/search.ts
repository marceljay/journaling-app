import { type Entry } from "../models/types";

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
