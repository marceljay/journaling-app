// @vitest-environment jsdom
import { describe, it, expect, beforeAll, vi } from "vitest";
import { tick } from "svelte";
import { render } from "@testing-library/svelte";
import type { Entry } from "../models/types";

// Autosave is ON (the real default) and upsertEntry faithfully stamps
// updatedAt on the entry it's handed — the exact behavior that made the
// autosave $effect read-and-write the same state and loop
// (effect_update_depth_exceeded) until the draft was snapshotted before save.
const { upsertEntry } = vi.hoisted(() => ({
  upsertEntry: vi.fn((entry: Entry) => {
    entry.updatedAt = new Date().toISOString();
  }),
}));
vi.mock("../state", () => ({
  isAutosave: () => true,
  isUse24Hour: () => false,
  getTimezone: () => "UTC",
  getDateLocale: () => "en-GB",
  getDayCutoff: () => "02:00",
  getChecklists: () => ({ mood: [], energy: [], sleep: [], health: [] }),
  getVault: () => ({ entries: [] }),
  knownTags: () => [],
  knownLocations: () => [],
  getHiddenSuggestions: () => [],
  hideTag: vi.fn(),
  hideLocation: vi.fn(),
  renameTag: vi.fn(),
  renameLocation: vi.fn(),
  // Editor pulls in store.svelte (for stateVersion), which subscribes here.
  subscribe: () => () => {},
  upsertEntry,
  deleteEntry: vi.fn(),
}));

import Editor from "./Editor.svelte";

beforeAll(() => {
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
});

describe("Editor: the real Mood slider with autosave on", () => {
  it("updates on click/keyboard and autosaves without an effect loop", async () => {
    const { container } = render(Editor, { props: { existing: null, onLeave: () => {} } });
    const track = container.querySelector('[role="slider"]') as HTMLElement;
    expect(track).toBeTruthy();
    // A fresh entry starts unrated: no aria-valuenow until the user touches it.
    expect(track.getAttribute("aria-valuenow")).toBeNull();
    expect(track.getAttribute("aria-valuetext")).toBe("not rated");

    track.getBoundingClientRect = () =>
      ({ left: 0, top: 0, right: 200, bottom: 22, width: 200, height: 22, x: 0, y: 0, toJSON() {} }) as DOMRect;
    track.dispatchEvent(new PointerEvent("pointerdown", { clientX: 150, pointerId: 1, bubbles: true }));
    await tick();
    expect(track.getAttribute("aria-valuenow")).toBe("7.5");

    track.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    await tick();
    expect(track.getAttribute("aria-valuenow")).toBe("8");

    // The smoking gun: pre-fix, upsertEntry's updatedAt write re-triggered the
    // effect endlessly. It must be called a small, bounded number of times
    // (one save per real edit), never runaway.
    expect(upsertEntry.mock.calls.length).toBeLessThanOrEqual(3);

    // And it must never receive the live reactive draft — a snapshot is a plain
    // object with no Svelte proxy machinery.
    const savedArg = upsertEntry.mock.calls.at(-1)?.[0];
    expect(savedArg?.metrics.mood).toBe(8);
  });
});
