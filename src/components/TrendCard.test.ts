// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/svelte";
import TrendCard from "./TrendCard.svelte";
import type { EntryTrend } from "../stats/stats";

const pt = (date: string, value: number, x: number) => ({ id: date, date, time: "12:00", value, x, t: 0, gap: false });
const trend: EntryTrend = {
  label: "Mood",
  points: [pt("2026-01-01", 3, 0.1), pt("2026-01-02", 5, 0.5), pt("2026-01-03", 7, 0.9)],
  avg: 5,
};

describe("TrendCard", () => {
  it("keeps the header to the readout and the expand button", () => {
    const { container } = render(TrendCard, { props: { trend, dateLocale: "en-GB", onExpand: () => {} } });
    expect(container.textContent).toContain("avg 5.0");
    expect(container.textContent).not.toMatch(/pts?\b/);
    expect(screen.queryByRole("button", { name: /previous entry|next entry/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Mood: open full chart" })).toBeTruthy();
  });

  it("shows date labels under the chart", () => {
    const axis = { startMs: new Date("2025-12-31T12:00").getTime(), endMs: new Date("2026-01-03T18:00").getTime() };
    const { container } = render(TrendCard, { props: { trend, axis, dateLocale: "en-GB", onExpand: () => {} } });
    const dates = container.querySelector(".sparkline-dates")?.textContent ?? "";
    expect(dates).toContain("1 Jan");
    expect(dates.trim().endsWith("3 Jan")).toBe(true); // the end date closes the axis
  });
});
