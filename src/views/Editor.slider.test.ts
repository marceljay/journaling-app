// @vitest-environment jsdom
import { describe, it, expect, beforeAll, vi } from "vitest";
import { tick } from "svelte";
import { render } from "@testing-library/svelte";

// Mock only the persistence/settings module so the real Editor (real
// normalizeEntry, bits-ui Tabs, autosave effect, everything) renders.
vi.mock("../state", () => ({
  isAutosave: () => false,
  isUse24Hour: () => false,
  getTimezone: () => "UTC",
  knownTags: () => [],
  upsertEntry: vi.fn(),
  deleteEntry: vi.fn(),
}));

import Editor from "./Editor.svelte";

beforeAll(() => {
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
});

describe("Editor: the real Mood slider", () => {
  it("responds to keyboard and click", async () => {
    const { container } = render(Editor, { props: { existing: null, onLeave: () => {} } });
    const track = container.querySelector('[role="slider"]') as HTMLElement;
    expect(track).toBeTruthy();
    expect(track.getAttribute("aria-valuenow")).toBe("5");

    track.getBoundingClientRect = () =>
      ({ left: 0, top: 0, right: 200, bottom: 22, width: 200, height: 22, x: 0, y: 0, toJSON() {} }) as DOMRect;
    track.dispatchEvent(new PointerEvent("pointerdown", { clientX: 150, pointerId: 1, bubbles: true }));
    await tick();
    expect(track.getAttribute("aria-valuenow")).toBe("7.5");

    track.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    await tick();
    expect(track.getAttribute("aria-valuenow")).toBe("8");
  });
});
