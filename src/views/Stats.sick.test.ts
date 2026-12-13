// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/svelte";

let stored: unknown;
vi.mock("../db/idb", () => ({
  loadEnvelope: async () => stored,
  saveEnvelope: async (e: unknown) => { stored = e; },
  clearEnvelope: async () => { stored = undefined; },
}));

import { createVault, getSickThreshold, setSickThreshold, upsertEntry, lock } from "../state";
import { newEntry } from "../models/types";
import Stats from "./Stats.svelte";

beforeEach(async () => {
  stored = undefined;
  lock();
  await createVault(null);
});

function addHealth(...days: [string, number][]) {
  for (const [date, score] of days) {
    const e = newEntry(date, "12:00");
    e.metrics.health.score = score;
    upsertEntry(e);
  }
}
const props = { onJournal: () => {}, onStats: () => {}, onOpenTrend: () => {} };

describe("Stats: sick days", () => {
  it("defaults to Health below 9 of 10 (90%)", () => {
    expect(getSickThreshold()).toBe(9);
    addHealth(["2025-02-01", 8.5], ["2025-02-02", 9.5]);
    render(Stats, { props });
    expect(screen.getByText(/below 9 of 10 \(90%\)/)).toBeTruthy();
    expect(screen.getByText("1 sick day")).toBeTruthy();
  });

  it("uses the threshold from Settings and interpolates over the year", async () => {
    await setSickThreshold(4);
    addHealth(["2025-02-01", 2], ["2025-02-02", 8]);
    render(Stats, { props });
    expect(screen.getByText("1 sick day")).toBeTruthy();
    expect(screen.getByText("50%")).toBeTruthy(); // 1 of 2 rated days
    expect(screen.getByText("≈ 183 days")).toBeTruthy(); // 50% × 365
  });
});
