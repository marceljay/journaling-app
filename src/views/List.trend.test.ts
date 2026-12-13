// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/svelte";

let stored: unknown;
vi.mock("../db/idb", () => ({
  loadEnvelope: async () => stored,
  saveEnvelope: async (e: unknown) => { stored = e; },
  clearEnvelope: async () => { stored = undefined; },
}));

import { createVault, upsertEntry, lock } from "../state";
import { newEntry } from "../models/types";
import List from "./List.svelte";

beforeEach(async () => {
  stored = undefined;
  lock();
  await createVault(null);
});

describe("List: mini trend", () => {
  it("opens the full chart for the metric shown", async () => {
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const e = newEntry(iso, "00:01");
    e.metrics.mood = 6;
    e.metrics.energy = 4;
    upsertEntry(e);
    const onOpenTrend = vi.fn();
    render(List, { props: { onOpen: () => {}, onNew: () => {}, onNewOnDay: () => {}, onStats: () => {}, onOpenTrend } });
    await fireEvent.click(screen.getByRole("button", { name: "Mood: open full chart" }));
    expect(onOpenTrend).toHaveBeenCalledWith("Mood");
    await fireEvent.click(screen.getByRole("button", { name: "Energy" }));
    await fireEvent.click(screen.getByRole("button", { name: "Energy: open full chart" }));
    expect(onOpenTrend).toHaveBeenLastCalledWith("Energy");
  });
});
