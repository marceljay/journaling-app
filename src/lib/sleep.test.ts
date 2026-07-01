import { describe, it, expect } from "vitest";
import { inBedMinutes, formatDuration } from "./sleep";

describe("inBedMinutes", () => {
  it("measures a night that crosses midnight", () => {
    expect(inBedMinutes("23:00", "07:00")).toBe(480);
  });

  it("measures a night that starts after midnight", () => {
    expect(inBedMinutes("00:30", "06:30")).toBe(360);
  });

  it("treats got-up before lights-off as the next morning", () => {
    // 22:00 → 06:00 is 8h, not a negative span.
    expect(inBedMinutes("22:00", "06:00")).toBe(480);
  });

  it("returns null when either time is missing", () => {
    expect(inBedMinutes("", "07:00")).toBeNull();
    expect(inBedMinutes("23:00", "")).toBeNull();
  });
});

describe("formatDuration", () => {
  it("formats hours and zero-padded minutes", () => {
    expect(formatDuration(480)).toBe("8h 00m");
    expect(formatDuration(365)).toBe("6h 05m");
  });
});
