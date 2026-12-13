import { describe, it, expect } from "vitest";
import { computeStats, entryTrends, timeOfDay, weekdayCounts, loggingHeatmap, sickDays } from "./stats";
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

  it("excludes don't-know answers from habit rates", () => {
    const yes = entryOn(daysAgo(0), (e) => {
      e.checklists.sleep.find((c) => c.label === "Read a book")!.state = "yes";
    });
    const unknown = entryOn(daysAgo(1)); // "Read a book" stays unknown
    const stats = computeStats([yes, unknown]);
    const read = stats.checklist.find((c) => c.label === "Read a book")!;
    expect(read.yes).toBe(1);
    expect(read.no).toBe(0);
    expect(read.pct!).toBeAround(1); // 1 of 1 answered, unknown ignored
  });

  it("counts a question's details per yes-day, most frequent first", () => {
    const withItems = (date: string, state: "yes" | "no", items: string[]) =>
      entryOn(date, (e) => {
        const it = e.checklists.sleep.find((c) => c.label === "Read a book")!;
        it.state = state;
        it.items = items;
      });
    const stats = computeStats([
      withItems(daysAgo(0), "yes", ["Novel", "News", "Novel"]), // duplicate counts once
      withItems(daysAgo(1), "yes", ["Novel"]),
      withItems(daysAgo(2), "yes", []),
      withItems(daysAgo(3), "no", ["News"]), // kept from an earlier yes; not counted
    ]);
    const read = stats.checklist.find((c) => c.label === "Read a book")!;
    expect(read.details).toEqual([
      { tag: "Novel", count: 2 },
      { tag: "News", count: 1 },
    ]);
    expect(read.detailDays).toBe(2);
    expect(read.yes).toBe(3);
  });
});

describe("entryTrends", () => {
  it("keeps each entry as its own point, oldest→newest, no same-day averaging", () => {
    // Two entries the same day must stay two points (not one average).
    const entries = [
      entryOn(daysAgo(0), (e) => { e.metrics.mood = 8; e.time = "21:00"; e.createdAt = `${daysAgo(0)}T21:00:00Z`; }),
      entryOn(daysAgo(0), (e) => { e.metrics.mood = 4; e.time = "07:00"; e.createdAt = `${daysAgo(0)}T07:00:00Z`; }),
      entryOn(daysAgo(2), (e) => { e.metrics.mood = 6; e.time = "12:00"; e.createdAt = `${daysAgo(2)}T12:00:00Z`; }),
    ];
    const mood = entryTrends(entries, "week").find((s) => s.label === "Mood")!;
    expect(mood.points.map((p) => p.value)).toEqual([6, 4, 8]); // by createdAt: day-2, then 07:00, 21:00
    expect(mood.points[1].time).toBe("07:00");
    expect(mood.avg!).toBeAround(6);
  });

  it("spaces points by real time, not evenly by index", () => {
    // Same day: 08:00 and 10:00 (2h apart); plus one 16h+ earlier the day before.
    const entries = [
      entryOn(daysAgo(1), (e) => { e.metrics.mood = 5; e.time = "18:00"; e.createdAt = `${daysAgo(1)}T18:00:00Z`; }),
      entryOn(daysAgo(0), (e) => { e.metrics.mood = 6; e.time = "08:00"; e.createdAt = `${daysAgo(0)}T08:00:00Z`; }),
      entryOn(daysAgo(0), (e) => { e.metrics.mood = 7; e.time = "10:00"; e.createdAt = `${daysAgo(0)}T10:00:00Z`; }),
    ];
    const p = entryTrends(entries, "month").find((s) => s.label === "Mood")!.points;
    const gapWithinDay = p[2].x - p[1].x; // 08:00 → 10:00, 2h
    const gapAcrossDays = p[1].x - p[0].x; // prev-day 18:00 → 08:00, 14h
    expect(gapAcrossDays).toBeGreaterThan(gapWithinDay * 5);
  });

  it("flags a point whose segment bridges an empty day (>1 day gap)", () => {
    const entries = [
      entryOn(daysAgo(5), (e) => { e.metrics.mood = 5; }),
      entryOn(daysAgo(4), (e) => { e.metrics.mood = 6; }), // adjacent day: no gap
      entryOn(daysAgo(1), (e) => { e.metrics.mood = 7; }), // 3 days later: gap
    ];
    const pts = entryTrends(entries, "week").find((s) => s.label === "Mood")!.points;
    expect(pts.map((p) => p.gap)).toEqual([false, false, true]);
  });

  it("collapses Sleep to one nightly point per day", () => {
    const entries = [
      entryOn(daysAgo(0), (e) => { e.metrics.sleep.score = 7; e.createdAt = `${daysAgo(0)}T08:00:00Z`; }),
      entryOn(daysAgo(0), (e) => { e.metrics.sleep.score = 7; e.createdAt = `${daysAgo(0)}T22:00:00Z`; }),
    ];
    const sleep = entryTrends(entries, "week").find((s) => s.label === "Sleep")!;
    expect(sleep.points).toHaveLength(1);
  });
});

describe("timeOfDay", () => {
  it("averages momentary readings by hour and omits Sleep", () => {
    const entries = [
      entryOn(daysAgo(0), (e) => { e.metrics.energy = 8; e.time = "07:30"; }),
      entryOn(daysAgo(1), (e) => { e.metrics.energy = 6; e.time = "07:05"; }),
      entryOn(daysAgo(2), (e) => { e.metrics.energy = 3; e.time = "15:20"; }),
    ];
    const tod = timeOfDay(entries);
    expect(tod.map((t) => t.label)).toEqual(["Mood", "Energy", "Health"]); // no Sleep
    const energy = tod.find((t) => t.label === "Energy")!;
    expect(energy.hours[7]).toEqual({ hour: 7, avg: 7, n: 2 }); // (8+6)/2
    expect(energy.hours[15]).toEqual({ hour: 15, avg: 3, n: 1 });
    expect(energy.hours[9].avg).toBeNull();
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

describe("sickDays", () => {
  const health = (date: string, score: number | null, time = "12:00") =>
    entryOn(date, (e) => {
      e.metrics.health.score = score;
      e.time = time;
    });

  it("compares decimal scores against a decimal threshold", () => {
    const entries = [health("2025-03-01", 7.5), health("2025-03-02", 8), health("2025-03-03", 8.1)];
    expect(sickDays(entries, 8, "2026-01-10")[0].sick).toBe(1);
    expect(sickDays(entries, 8.1, "2026-01-10")[0].sick).toBe(2);
  });

  it("counts days whose average Health is below the threshold, per year", () => {
    const entries = [
      health("2025-03-01", 2), // sick
      health("2025-03-02", 3, "08:00"), // averages to 5 with the next → not sick
      health("2025-03-02", 7, "20:00"),
      health("2025-03-03", 8),
      health("2025-03-04", null), // unrated: not a known day
      health("2024-06-01", 1),
    ];
    const [y2025, y2024] = sickDays(entries, 4, "2026-01-10");
    expect(y2025).toMatchObject({ year: 2025, sick: 1, rated: 3, daysInScope: 365 });
    expect(y2025.shareOfRated!).toBeAround(1 / 3);
    expect(y2025.shareOfYear).toBeAround(1 / 365);
    expect(y2025.estimated!).toBeAround(365 / 3); // rated-day rate over the whole year
    expect(y2024).toMatchObject({ year: 2024, sick: 1, rated: 1, daysInScope: 366 });
  });

  it("scopes the current year to the days elapsed so far", () => {
    const [y] = sickDays([health("2026-01-05", 1), health("2026-01-06", 9)], 4, "2026-01-10");
    expect(y.daysInScope).toBe(10);
    expect(y.estimated!).toBeAround(5);
  });
});
