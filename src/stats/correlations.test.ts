import { describe, it, expect } from "vitest";
import { computeCorrelations } from "./correlations";
import { entryOn } from "../../test/factories";
import type { Entry, TriState } from "../models/types";

/** n entries answering `question` with `state` and a fixed sleep score.
 *  Each night gets its own journal day — same-day entries share their sleep
 *  block (day-facts), so the Sleep metric counts one pair per day. */
let dayCounter = 0;
function nights(n: number, question: string, state: TriState, sleep: number): Entry[] {
  return Array.from({ length: n }, () =>
    entryOn(new Date(Date.UTC(2026, 0, 1) + dayCounter++ * 86400000).toISOString().slice(0, 10), (e) => {
      e.metrics.sleep.score = sleep;
      e.checklists.sleep.find((c) => c.label === question)!.state = state;
    }),
  );
}

describe("computeCorrelations", () => {
  it("reports a negative correlation when a habit goes with a lower metric", () => {
    const entries = [
      ...nights(15, "Caffeine after 4pm", "yes", 3),
      ...nights(15, "Caffeine after 4pm", "no", 8),
    ];
    const { results } = computeCorrelations(entries);
    const caffeineVsSleep = results.find((c) => c.question === "Caffeine after 4pm" && c.metric === "Sleep")!;
    expect(caffeineVsSleep).toBeNegativeCorrelation();
  });

  it("gates on a minimum sample size", () => {
    const entries = [
      ...nights(3, "Read a book", "yes", 8),
      ...nights(3, "Read a book", "no", 3),
    ];
    const { results, insufficient } = computeCorrelations(entries);
    expect(insufficient).toBe(true);
    expect(results).toHaveLength(0);
  });

  it("ignores metrics that never vary", () => {
    // Sleep varies with the habit, but Mood is constant → no Mood correlation.
    const entries = [
      ...nights(15, "Read a book", "yes", 8),
      ...nights(15, "Read a book", "no", 3),
    ];
    const { results } = computeCorrelations(entries);
    expect(results.some((c) => c.metric === "Mood")).toBe(false);
    expect(results.some((c) => c.metric === "Sleep")).toBe(true);
  });

  it("excludes don't-know answers from the sample", () => {
    // 20 "unknown" (ignored) + 16 answered pairs with no real signal.
    const unknowns = nights(20, "Read a book", "unknown", 5);
    const answered = [
      ...nights(8, "Read a book", "yes", 5),
      ...nights(8, "Read a book", "no", 5),
    ];
    const { results } = computeCorrelations([...unknowns, ...answered]);
    // Sleep is constant among answered → no spurious correlation from the unknowns.
    expect(results.some((c) => c.question === "Read a book")).toBe(false);
  });
});
