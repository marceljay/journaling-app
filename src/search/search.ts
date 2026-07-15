import { CATEGORIES, questionLabelIndex, type CategoryId, type CategoryQuestions, type Entry } from "../models/types";

type LabelIndex = Record<CategoryId, Map<string, string>>;

function haystack(e: Entry, index?: LabelIndex): string {
  // Yes-answers match by the question's *current* label (a rename in Settings
  // is searchable immediately); deleted questions drop out of the haystack.
  const answeredYes = CATEGORIES.flatMap(({ id }) => {
    const current = index?.[id];
    return (e.checklists?.[id] ?? [])
      .filter((c) => c.state === "yes" && !(current && !current.has(c.id)))
      .map((c) => current?.get(c.id) ?? c.label);
  });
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
export function searchEntries(entries: Entry[], query: string, questions?: CategoryQuestions): Entry[] {
  const q = query.trim().toLowerCase();
  if (!q) return entries;
  const index = questions && questionLabelIndex(questions);
  const tokens = q.split(/\s+/);
  return entries.filter((e) => {
    const hay = haystack(e, index);
    return tokens.every((t) => hay.includes(t));
  });
}
