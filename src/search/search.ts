import type { Entry } from "../models/types";

function haystack(e: Entry): string {
  return [
    e.date,
    e.body,
    e.tags.join(" "),
    e.location?.name ?? "",
    e.location?.tags?.join(" ") ?? "",
    e.metrics.sleep.note,
    e.metrics.sleep.dreams ?? "",
    e.metrics.sleep.tags.join(" "),
    (e.metrics.sleep.checklist ?? [])
      .filter((c) => c.state === "yes")
      .map((c) => c.label)
      .join(" "),
    e.metrics.health.note,
    e.metrics.health.tags.join(" "),
    e.metrics.general?.note ?? "",
    e.metrics.general?.tags?.join(" ") ?? "",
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
