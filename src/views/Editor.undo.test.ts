// @vitest-environment jsdom
import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { tick } from "svelte";
import { render, screen } from "@testing-library/svelte";

// In-memory persistence so the real state.ts runs; only IndexedDB is stubbed.
let stored: unknown;
vi.mock("../db/idb", () => ({
  loadEnvelope: async () => stored,
  saveEnvelope: async (e: unknown) => {
    stored = e;
  },
  clearEnvelope: async () => {
    stored = undefined;
  },
}));

import { createVault, getVault, lock, upsertEntry } from "../state";
import { newEntry } from "../models/types";
import Editor from "./Editor.svelte";

beforeEach(() => {
  lock();
  stored = undefined;
});
beforeAll(() => {
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
});

function moodTrack() {
  const track = screen.getByRole("slider", { name: "Mood" });
  track.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: 200, bottom: 24, width: 200, height: 24, x: 0, y: 0, toJSON() {} }) as DOMRect;
  return track;
}
const ptr = (el: HTMLElement, type: string, clientX: number) =>
  el.dispatchEvent(new PointerEvent(type, { clientX, pointerId: 1, bubbles: true }));

async function openExisting(mood: number) {
  await createVault(null);
  const e = newEntry("2026-07-02", "09:00");
  e.metrics.mood = mood;
  upsertEntry(e);
  const onLeave = vi.fn();
  render(Editor, { props: { existing: structuredClone(getVault().entries[0]), onLeave } });
  return { id: e.id, onLeave };
}

describe("Editor undo", () => {
  it("has no Undo button until something changes", async () => {
    await openExisting(5);
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });

  it("undoes an accidental slider change, and autosave stores the restored value", async () => {
    const { id } = await openExisting(5);
    const track = moodTrack();
    ptr(track, "pointerdown", 180); // 9
    ptr(track, "pointerup", 180);
    await tick();
    expect(track.getAttribute("aria-valuenow")).toBe("9");

    screen.getByRole("button", { name: "Undo" }).click();
    await tick();
    expect(track.getAttribute("aria-valuenow")).toBe("5");
    expect(getVault().entries.find((e) => e.id === id)?.metrics.mood).toBe(5);
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });

  it("treats a whole drag as one step", async () => {
    await openExisting(5);
    const track = moodTrack();
    ptr(track, "pointerdown", 100);
    await tick();
    ptr(track, "pointermove", 140);
    await tick();
    ptr(track, "pointermove", 180);
    await tick();
    ptr(track, "pointerup", 180);

    screen.getByRole("button", { name: "Undo" }).click();
    await tick();
    expect(track.getAttribute("aria-valuenow")).toBe("5");
  });

  it("Ctrl+Z undoes outside text fields", async () => {
    await openExisting(5);
    const track = moodTrack();
    ptr(track, "pointerdown", 180);
    await tick();
    track.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true }));
    await tick();
    expect(track.getAttribute("aria-valuenow")).toBe("5");
  });
});

describe("Editor discard", () => {
  it("restores the stored entry and leaves", async () => {
    const { id, onLeave } = await openExisting(5);
    const track = moodTrack();
    ptr(track, "pointerdown", 180);
    await tick();
    expect(getVault().entries.find((e) => e.id === id)?.metrics.mood).toBe(9); // autosaved

    screen.getByRole("button", { name: "Discard changes" }).click();
    (await screen.findByRole("button", { name: "Discard" })).click();
    await tick();
    expect(getVault().entries.find((e) => e.id === id)?.metrics.mood).toBe(5);
    expect(onLeave).toHaveBeenCalledOnce();
  });

  it("removes a new entry that was already autosaved", async () => {
    await createVault(null);
    const onLeave = vi.fn();
    render(Editor, { props: { existing: null, onLeave } });
    const track = moodTrack();
    ptr(track, "pointerdown", 180);
    await tick();
    expect(getVault().entries.length).toBe(1);

    screen.getByRole("button", { name: "Discard entry" }).click();
    (await screen.findByRole("button", { name: "Discard" })).click();
    await tick();
    expect(getVault().entries.length).toBe(0);
    expect(onLeave).toHaveBeenCalledOnce();
  });
});
