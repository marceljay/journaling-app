// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen } from "@testing-library/svelte";
import { tick } from "svelte";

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

import { createVault, upsertEntry, lock } from "../state";
import { newEntry } from "../models/types";
import List from "./List.svelte";

function scrollTo(y: number) {
  Object.defineProperty(window, "scrollY", { configurable: true, value: y });
  window.dispatchEvent(new Event("scroll"));
}

beforeEach(async () => {
  stored = undefined;
  lock();
  await createVault(null);
  upsertEntry(newEntry("2026-01-10", "09:00"));
  upsertEntry(newEntry("2026-03-10", "09:00"));
  vi.useFakeTimers();
});
afterEach(() => {
  scrollTo(0);
  vi.useRealTimers();
});

const scrubber = () => screen.getAllByRole("slider", { hidden: true }).find((el) => el.getAttribute("aria-label") === "Jump to date")!;
const shown = () => scrubber().classList.contains("visible");

describe("List month scrubber", () => {
  it("is hidden at rest, shows while scrolling down the list, and fades after", async () => {
    render(List, { props: { onOpen: () => {}, onNew: () => {}, onNewOnDay: () => {}, onStats: () => {}, onOpenTrend: () => {} } });
    await tick();
    expect(shown()).toBe(false);

    scrollTo(600);
    await tick();
    expect(shown()).toBe(true);

    vi.advanceTimersByTime(1300);
    await tick();
    expect(shown()).toBe(false);
  });

  it("stays hidden near the top of the list", async () => {
    render(List, { props: { onOpen: () => {}, onNew: () => {}, onNewOnDay: () => {}, onStats: () => {}, onOpenTrend: () => {} } });
    scrollTo(50);
    await tick();
    expect(shown()).toBe(false);
  });
});
