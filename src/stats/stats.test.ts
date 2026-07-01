import { describe, it, expect } from "vitest";
import { computeStats, metricSeries, weekdayCounts, loggingHeatmap } from "./stats";
import { entryOn } from "../../test/factories";

/** Local YYYY-MM-DD n days before today, matching how stats bucket dates. */
function daysAgo(n: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

describe("computeStats", () => {
  it("averages each metric across entries", () => {
    const stats = computeStats([
      entryOn(daysAgo(0), (e) => { e.metrics.mood = 8; }),
      entryOn(daysAgo(1), (e) => { e.metrics.mood = 6; }),
    ]);
    expect(stats.metrics.find((m) => m.label === "Mood")!.avg!).toBeAround(7);
  });

  it("includes a General average", () => {
    const stats = computeStats([entryOn(daysAgo(0), (e) => { e.metrics.general.score = 8; })]);
    expect(stats.metrics.find((m) => m.label === "General")!.avg!).toBeAround(8);
  });

  it("excludes don't-know answers from habit rates", () => {
    const yes = entryOn(daysAgo(0), (e) => {
      e.metrics.sleep.checklist.find((c) => c.label === "Read a book")!.state = "yes";
    });
    const unknown = entryOn(daysAgo(1)); // "Read a book" stays unknown
    const stats = computeStats([yes, unknown]);
    const read = stats.checklist.find((c) => c.label === "Read a book")!;
    expect(read.yes).toBe(1);
    expect(read.no).toBe(0);
    expect(read.pct!).toBeAround(1); // 1 of 1 answered, unknown ignored
  });
});

describe("metricSeries", () => {
  it("buckets the week oldest→newest, with empty days as null", () => {
    const entries = [
      entryOn(daysAgo(0), (e) => { e.metrics.mood = 8; }),
      entryOn(daysAgo(1), (e) => { e.metrics.mood = 6; }),
      entryOn(daysAgo(3), (e) => { e.metrics.mood = 4; }),
    ];
    const mood = metricSeries(entries, "week").find((s) => s.label === "Mood")!;
    expect(mood.values).toEqual([null, null, null, 4, null, 6, 8]);
    expect(mood.avg!).toBeAround(6);
  });
});

describe("weekdayCounts", () => {
  it("counts entries by weekday (Mon-first)", () => {
    // 2026-01-05 is a Monday.
    const counts = weekdayCounts([entryOn("2026-01-05"), entryOn("2026-01-05")]);
    expect(counts[0]).toEqual({ label: "Mon", count: 2 });
    expect(counts.reduce((a, c) => a + c.count, 0)).toBe(2);
  });
});

describe("loggingHeatmap", () => {
  it("is 16 weeks of 7 days and marks logged days", () => {
    const grid = loggingHeatmap([entryOn(daysAgo(0)), entryOn(daysAgo(10))]);
    expect(grid).toHaveLength(16);
    expect(grid.every((col) => col.length === 7)).toBe(true);

    const cells = grid.flat();
    expect(cells.find((c) => c.date === daysAgo(0))!.count).toBe(1);
    expect(cells.find((c) => c.date === daysAgo(10))!.count).toBe(1);
    expect(cells.filter((c) => !c.future && c.count > 0)).toHaveLength(2);
  });
});
