import { describe, it, expect } from "vitest";
import { dateTicks } from "./axis";

const at = (s: string) => new Date(s).getTime();

describe("dateTicks", () => {
  it("labels a week by day, on local midnights", () => {
    const ticks = dateTicks(at("2026-05-04T10:00"), at("2026-05-11T10:00"), 8, "en-GB");
    expect(ticks.map((t) => t.label)).toEqual(["5 May", "6 May", "7 May", "8 May", "9 May", "10 May", "11 May"]);
    expect(ticks[0].frac).toBeCloseTo(14 / (7 * 24));
  });

  it("switches to a coarser step when the labels would not fit", () => {
    const ticks = dateTicks(at("2026-05-01T00:00"), at("2026-05-31T00:00"), 5, "en-GB");
    expect(ticks.length).toBeLessThanOrEqual(5);
    expect(ticks.every((t) => t.frac >= 0 && t.frac <= 1)).toBe(true);
    // Weekly ticks fall on Mondays.
    expect(ticks.map((t) => t.label)).toEqual(["4 May", "11 May", "18 May", "25 May"]);
  });

  it("names months, with the year at January, over a long span", () => {
    const ticks = dateTicks(at("2025-06-15T00:00"), at("2026-06-15T00:00"), 5, "en-GB");
    expect(ticks.map((t) => t.label)).toEqual(["Jul 25", "Oct 25", "2026", "Apr 26"]);
  });

  it("shows hours within a single day", () => {
    const ticks = dateTicks(at("2026-05-04T06:30"), at("2026-05-04T20:00"), 6, "en-GB");
    expect(ticks.map((t) => t.label)).toEqual(["9:00", "12:00", "15:00", "18:00"]);
  });

  it("returns nothing for an empty span", () => {
    expect(dateTicks(5, 5, 4, "en")).toEqual([]);
  });
});
