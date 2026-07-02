// @vitest-environment jsdom
import { describe, it, expect, beforeAll, vi } from "vitest";
import { tick } from "svelte";
import { render } from "@testing-library/svelte";

// In-memory persistence so the REAL state.ts runs (real emit/subscribe,
// real upsertEntry, real stateVersion bridge). We only stub the IndexedDB
// and filesystem edges.
let stored: unknown;
vi.mock("../db/idb", () => ({
  loadEnvelope: async () => stored,
  saveEnvelope: async (e: unknown) => { stored = e; },
  clearEnvelope: async () => { stored = undefined; },
}));
vi.mock("../sync/fsaccess", () => ({
  isFolderSyncSupported: () => false,
  getBoundFolderHandle: async () => undefined,
  isFolderBound: async () => false,
  bindFolder: async () => false,
  unbindFolder: async () => {},
  syncToFolder: async () => {},
}));

import { createVault, upsertEntry, getVault } from "../state";
import { newEntry } from "../models/types";
import Harness from "./EditorRealStateHarness.svelte";

beforeAll(() => {
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
});

describe("Editor over the REAL state module (emit/version bridge)", () => {
  it("moving the slider does not trigger an effect loop", async () => {
    await createVault(null); // unencrypted, autosave defaults true
    const entry = newEntry("2026-07-02", "09:00");
    upsertEntry(entry);
    const id = getVault().entries[0].id;

    const { container } = render(Harness, { props: { entryId: id } });
    const track = container.querySelector('[role="slider"]') as HTMLElement;
    expect(track).toBeTruthy();

    track.getBoundingClientRect = () =>
      ({ left: 0, top: 0, right: 200, bottom: 22, width: 200, height: 22, x: 0, y: 0, toJSON() {} }) as DOMRect;
    track.dispatchEvent(new PointerEvent("pointerdown", { clientX: 150, pointerId: 1, bubbles: true }));
    await tick();
    await tick();

    expect(track.getAttribute("aria-valuenow")).toBe("7.5");
    expect(getVault().entries[0].metrics.mood).toBe(7.5);
  });
});
