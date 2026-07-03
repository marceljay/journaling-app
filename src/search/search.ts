import { CATEGORIES, type Entry } from "../models/types";

function haystack(e: Entry): string {
  const answeredYes = CATEGORIES.flatMap(({ id }) =>
    (e.checklists?.[id] ?? []).filter((c) => c.state === "yes").map((c) => c.label),
  );
  return [
    e.date,
    e.body,
    e.tags.join(" "),
    e.location?.name ?? "",
    e.metrics.sleep.note,
    e.metrics.sleep.dreams ?? "",
    e.metrics.sleep.tags.join(" "),
    answeredYes.join(" "),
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
