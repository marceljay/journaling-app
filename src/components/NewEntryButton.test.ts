// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { tick } from "svelte";
import { render, screen } from "@testing-library/svelte";

vi.mock("../state", () => ({
  getDateLocale: () => "en-GB",
  getDayCutoff: () => "02:00",
  getTimezone: () => "UTC",
}));

import NewEntryButton from "./NewEntryButton.svelte";

function mount() {
  const onNew = vi.fn();
  const onNewOnDay = vi.fn();
  render(NewEntryButton, { props: { onNew, onNewOnDay } });
  const button = screen.getByRole("button", { name: "+ New entry" });
  return { button, onNew, onNewOnDay };
}

const down = (el: HTMLElement) =>
  el.dispatchEvent(new PointerEvent("pointerdown", { button: 0, clientX: 5, clientY: 5, bubbles: true }));
const up = (el: HTMLElement) => el.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));

afterEach(() => vi.useRealTimers());

describe("NewEntryButton", () => {
  it("a tap creates an entry now", () => {
    const { button, onNew } = mount();
    down(button);
    up(button);
    button.click();
    expect(onNew).toHaveBeenCalledOnce();
  });

  it("a one-second hold opens the past-date menu instead", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-22T15:00:00Z"));
    const { button, onNew, onNewOnDay } = mount();
    down(button);
    vi.advanceTimersByTime(1000);
    await tick();
    up(button);
    button.click(); // the click that follows the release
    expect(onNew).not.toHaveBeenCalled();

    (await screen.findByRole("button", { name: /Yesterday/ })).click();
    expect(onNewOnDay).toHaveBeenCalledWith("2026-11-21");
  });

  it("a shorter hold is still a tap", () => {
    vi.useFakeTimers();
    const { button, onNew } = mount();
    down(button);
    vi.advanceTimersByTime(600);
    up(button);
    button.click();
    expect(onNew).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(1000);
    expect(screen.queryByRole("button", { name: /Yesterday/ })).toBeNull();
  });
});
