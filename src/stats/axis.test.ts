import { describe, it, expect } from "vitest";
import { dateTicks } from "./axis";

const at = (s: string) => new Date(s).getTime();
const NOW = at("2026-12-13T12:00");

describe("dateTicks", () => {
  it("labels a week by day, on local midnights", () => {
    const ticks = dateTicks(at("2026-05-04T10:00"), at("2026-05-11T10:00"), 8, "en-GB", NOW);
    expect(ticks.map((t) => t.label)).toEqual(["5 May", "6 May", "7 May", "8 May", "9 May", "10 May", "11 May"]);
    expect(ticks[0].frac).toBeCloseTo(14 / (7 * 24));
  });

  it("switches to a coarser step when the labels would not fit", () => {
    const ticks = dateTicks(at("2026-05-01T00:00"), at("2026-05-31T00:00"), 5, "en-GB", NOW);
    expect(ticks.length).toBeLessThanOrEqual(5);
    expect(ticks.every((t) => t.frac >= 0 && t.frac <= 1)).toBe(true);
    // Fortnightly ticks fall on Mondays; the end date closes the axis.
    expect(ticks.map((t) => t.label)).toEqual(["4 May", "18 May", "31 May"]);
  });

  it("names months, with the year at January, over a long span", () => {
    const ticks = dateTicks(at("2025-06-15T00:00"), at("2026-06-15T00:00"), 5, "en-GB", NOW);
    expect(ticks.map((t) => t.label)).toEqual(["Jul 25", "2026", "Jun 26"]);
  });

  it("shows hours within a single day", () => {
    const ticks = dateTicks(at("2026-05-04T06:30"), at("2026-05-04T20:00"), 6, "en-GB", NOW);
    expect(ticks.map((t) => t.label)).toEqual(["9:00", "12:00", "15:00", "18:00", "20:00"]);
  });

  it("ends with Today when the window runs up to now", () => {
    const ticks = dateTicks(NOW - 7 * 86_400_000, NOW, 5, "en-GB", NOW);
    expect(ticks.at(-1)).toEqual({ frac: 1, label: "Today" });
    expect(ticks.map((t) => t.label)).not.toContain("13 Dec");
  });

  it("returns nothing for an empty span", () => {
    expect(dateTicks(5, 5, 4, "en")).toEqual([]);
  });
});
