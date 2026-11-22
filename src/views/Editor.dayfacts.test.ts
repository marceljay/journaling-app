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

import { createVault, getTimezone, setAutosave, upsertEntry } from "../state";
import { newEntry } from "../models/types";
import { nowParts } from "../lib/datetime";
import Editor from "./Editor.svelte";

beforeEach(() => {
  stored = undefined;
});

beforeAll(() => {
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
});

const sleepScore = () => screen.getByRole("slider", { name: "Sleep score" }).getAttribute("aria-valuenow");

async function shiftDay(key: "ArrowUp" | "ArrowDown") {
  const day = screen.getAllByRole("spinbutton").find((el) => el.getAttribute("aria-label")?.startsWith("day"));
  if (!day) throw new Error("no day segment");
  day.focus();
  day.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  await tick();
  await tick();
}

describe("Editor day-facts when the date changes", () => {
  it("does not carry today's answers onto a day with no entries, and re-adopts them on return", async () => {
    await createVault(null);
    await setAutosave(false); // keep the draft out of the vault while it moves
    // An entry already logged now, so a new entry is seeded from its day-facts.
    const { date, time } = nowParts(getTimezone());
    const today = newEntry(date, time);
    today.metrics.sleep.score = 7;
    upsertEntry(today);

    render(Editor, { props: { existing: null, onLeave: () => {} } });
    expect(sleepScore()).toBe("7"); // seeded from today's entry

    await shiftDay("ArrowDown"); // a day with no entries
    expect(sleepScore()).toBeNull();

    await shiftDay("ArrowUp"); // back to today
    expect(sleepScore()).toBe("7");
  });

  it("creates a new entry on the requested day with blank day-facts", async () => {
    await createVault(null);
    await setAutosave(false);
    const { date, time } = nowParts(getTimezone());
    const today = newEntry(date, time);
    today.metrics.sleep.score = 7;
    upsertEntry(today);

    render(Editor, { props: { existing: null, initialDay: "2020-01-15", onLeave: () => {} } });
    expect(sleepScore()).toBeNull();
  });
});
