// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/svelte";
import TrendCard from "./TrendCard.svelte";
import type { EntryTrend } from "../stats/stats";

const pt = (date: string, value: number, x: number) => ({ id: date, date, time: "12:00", value, x, t: 0, gap: false });
const trend: EntryTrend = {
  label: "Mood",
  points: [pt("2026-01-01", 3, 0.1), pt("2026-01-02", 5, 0.5), pt("2026-01-03", 7, 0.9)],
  avg: 5,
};

describe("TrendCard: previous / next entry", () => {
  it("steps from the newest point and stops at the ends", async () => {
    const { container } = render(TrendCard, { props: { trend, dateLocale: "en-GB", onExpand: () => {} } });
    const prev = screen.getByRole("button", { name: "Mood: previous entry" });
    const next = screen.getByRole("button", { name: "Mood: next entry" });
    expect(container.textContent).toContain("avg 5.0");
    await fireEvent.click(prev);
    expect(container.textContent).toContain("3 Jan · 12:00 · 7.0");
    expect(next.hasAttribute("disabled")).toBe(true);
    await fireEvent.click(prev);
    await fireEvent.click(prev);
    expect(container.textContent).toContain("1 Jan · 12:00 · 3.0");
    expect(prev.hasAttribute("disabled")).toBe(true);
  });

  it("shows date labels under the chart", () => {
    const axis = { startMs: new Date("2025-12-31T12:00").getTime(), endMs: new Date("2026-01-03T18:00").getTime() };
    const { container } = render(TrendCard, { props: { trend, axis, dateLocale: "en-GB", onExpand: () => {} } });
    expect(container.querySelector(".sparkline-dates")?.textContent).toContain("2 Jan");
  });
});
