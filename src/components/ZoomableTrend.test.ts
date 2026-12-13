// @vitest-environment jsdom
import { describe, it, expect, beforeAll, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/svelte";
import ZoomableTrend from "./ZoomableTrend.svelte";
import { newEntry, type Entry } from "../models/types";
import { trendExtent } from "../stats/stats";

beforeAll(() => {
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
});

function mood(date: string, value: number): Entry {
  const e = newEntry(date, "12:00");
  e.metrics.mood = value;
  return e;
}
const entries = [mood("2026-01-01", 3), mood("2026-01-05", 4), mood("2026-01-10", 6), mood("2026-01-11", 7)];
const at = (s: string) => new Date(s).getTime();
// The chart opens on 9–12 Jan: only the last two entries are in frame.
const preset = { startMs: at("2026-01-09T00:00"), endMs: at("2026-01-12T00:00") };

function setup() {
  return render(ZoomableTrend, {
    props: {
      entries,
      label: "Mood",
      preset,
      extent: trendExtent(entries),
      cutoff: "00:00",
      dateLocale: "en-GB",
      onOpenEntry: () => {},
    },
  });
}
const prev = () => screen.getByRole("button", { name: "Previous entry" });
const next = () => screen.getByRole("button", { name: "Next entry" });

describe("ZoomableTrend: stepping between entries", () => {
  it("starts at the newest entry in frame and steps back past the window edge", async () => {
    const { container } = setup();
    await fireEvent.click(prev());
    expect(container.textContent).toContain("Sun 11 Jan");
    await fireEvent.click(prev());
    expect(container.textContent).toContain("Sat 10 Jan");
    // 5 Jan is outside the window: the chart moves to bring it into frame.
    await fireEvent.click(prev());
    expect(container.textContent).toContain("Mon 5 Jan");
    expect(screen.getByRole("button", { name: "Reset" }).hasAttribute("disabled")).toBe(false);
    await fireEvent.click(prev());
    expect(container.textContent).toContain("Thu 1 Jan");
    expect(prev().hasAttribute("disabled")).toBe(true);
    await fireEvent.click(next());
    expect(container.textContent).toContain("Mon 5 Jan");
  });

  it("labels the x axis with dates", () => {
    const { container } = setup();
    expect(container.textContent).toContain("avg 6.5 · 2 entries");
    expect(container.textContent).toContain("10 Jan");
    expect(container.textContent).toContain("11 Jan");
  });
});

describe("ZoomableTrend: selected entry preview", () => {
  it("shows the other readings and the start of the text", async () => {
    entries[3].body = "## Evening\n\nA **long** walk by the river. " + "More words here. ".repeat(40);
    entries[3].metrics.energy = 5;
    const { container } = setup();
    await fireEvent.click(prev()); // 11 Jan
    const text = container.textContent ?? "";
    expect(text).toContain("Evening A long walk by the river.");
    expect(text).toMatch(/Energy\s*5\.0/);
    expect(text).toMatch(/Sleep\s*—/);
    expect(text).toContain("…");
    expect(screen.getByRole("button", { name: /Open entry/ })).toBeTruthy();
  });
});

describe("ZoomableTrend: range slider", () => {
  it("moves the window with the arrow keys", async () => {
    setup();
    const win = screen.getByRole("slider", { name: "Visible range" });
    const before = win.getAttribute("aria-valuetext");
    await fireEvent.keyDown(win, { key: "ArrowLeft" });
    expect(win.getAttribute("aria-valuetext")).not.toBe(before);
    expect(screen.getByRole("button", { name: "Reset" }).hasAttribute("disabled")).toBe(false);
  });

  it("widens the window from its start edge", async () => {
    setup();
    const start = screen.getByRole("slider", { name: "Range start" });
    const end = screen.getByRole("slider", { name: "Range end" });
    const endBefore = end.getAttribute("aria-valuetext");
    expect(start.getAttribute("aria-valuetext")).toBe("9 Jan 2026");
    // Each press moves the edge a tenth of the window: 7.2 h, then 7.9 h.
    await fireEvent.keyDown(start, { key: "ArrowLeft" });
    await fireEvent.keyDown(start, { key: "ArrowLeft" });
    expect(start.getAttribute("aria-valuetext")).toBe("8 Jan 2026");
    expect(end.getAttribute("aria-valuetext")).toBe(endBefore);
  });
});
