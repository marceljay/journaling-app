import raw from "./default-questions.md?raw";
import type { CategoryId } from "./types";

/**
 * Build-time-parsed default checklist questions.
 *
 * The labels live in the sibling `default-questions.md` so they can be edited
 * as plain prose (see that file's header for the parsing contract). We import
 * it raw and parse the `## Shipped` section here, then `types.ts` turns the
 * labels into `Question`s with stable slug ids. Only a *type* is imported from
 * `types.ts`, so there is no runtime import cycle.
 */

/** Heading text (lower-cased) under `## Shipped` → category id. */
const HEADING_TO_ID: Record<string, CategoryId> = {
  mood: "mood",
  energy: "energy",
  sleep: "sleep",
  health: "health",
};

/** Parse the `## Shipped` section of the markdown into labels per category. */
function parseShipped(md: string): Record<CategoryId, string[]> {
  const result: Record<CategoryId, string[]> = { mood: [], energy: [], sleep: [], health: [] };
  let inShipped = false;
  let current: CategoryId | null = null;

  for (const line of md.split(/\r?\n/)) {
    const h3 = line.match(/^###\s+(.+?)\s*$/);
    if (h3) {
      current = inShipped ? (HEADING_TO_ID[h3[1].trim().toLowerCase()] ?? null) : null;
      continue;
    }
    const h2 = line.match(/^##\s+(.+?)\s*$/);
    if (h2) {
      inShipped = h2[1].trim().toLowerCase() === "shipped";
      current = null;
      continue;
    }
    const bullet = line.match(/^\s*[-*]\s+(.+?)\s*$/);
    if (bullet && current) {
      const label = bullet[1].trim();
      if (label && !/^\(none\)$/i.test(label)) result[current].push(label);
    }
  }
  return result;
}

/** Default question labels per category, as authored in `default-questions.md`. */
export const DEFAULT_QUESTION_LABELS: Record<CategoryId, string[]> = parseShipped(raw);
