// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/svelte";
import DateTimeInput from "./DateTimeInput.svelte";

function segmentOrder(locale: string): string[] {
  render(DateTimeInput, {
    props: { label: "When", date: "2026-07-03", time: "09:30", locale },
  });
  // Each segment is a spinbutton bits-ui names after its part ("day, ",
  // "month, ", …). Read them in DOM order.
  return screen
    .getAllByRole("spinbutton")
    .map((el) => (el.getAttribute("aria-label") ?? "").replace(/,\s*$/, ""))
    .filter((s) => s === "day" || s === "month" || s === "year");
}

describe("DateTimeInput locale drives date segment order", () => {
  it("European (en-GB) => day before month", () => {
    const order = segmentOrder("en-GB");
    expect(order.slice(0, 3)).toEqual(["day", "month", "year"]);
  });
  it("US (en-US) => month before day", () => {
    const order = segmentOrder("en-US");
    expect(order.slice(0, 3)).toEqual(["month", "day", "year"]);
  });
});
