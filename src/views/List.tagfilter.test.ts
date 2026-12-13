// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, waitFor } from "@testing-library/svelte";
import { tick } from "svelte";

let stored: unknown;
vi.mock("../db/idb", () => ({
  loadEnvelope: async () => stored,
  saveEnvelope: async (e: unknown) => { stored = e; },
  clearEnvelope: async () => { stored = undefined; },
}));

import { createVault, upsertEntry, lock } from "../state";
import { newEntry } from "../models/types";
import List from "./List.svelte";

function cardPreviews(container: HTMLElement): string[] {
  return [...container.querySelectorAll("button.grid")].map((b) => b.textContent ?? "");
}

function filterButton(container: HTMLElement): HTMLButtonElement {
  return [...container.querySelectorAll("button")].find((b) => /^Filter\b/.test(b.textContent?.trim() ?? "")) as HTMLButtonElement;
}

beforeEach(async () => {
  stored = undefined;
  lock();
  await createVault(null);
});

describe("List: filter entries by tag", () => {
  it("narrows the list to entries carrying the selected tag", async () => {
    const hike = newEntry("2026-01-01", "09:00");
    hike.tags.push("hiking");
    hike.body = "went up the ridge";
    upsertEntry(hike);
    const gym = newEntry("2026-01-02", "09:00");
    gym.tags.push("gym");
    gym.body = "leg day";
    upsertEntry(gym);

    const { container } = render(List, { props: { onOpen: () => {}, onNew: () => {}, onNewOnDay: () => {}, onStats: () => {}, onOpenTrend: () => {} } });
    await waitFor(() => expect(cardPreviews(container).join("")).toMatch(/ridge/));
    expect(cardPreviews(container).join("")).toMatch(/leg day/);

    // Open the tag filter and pick "hiking".
    filterButton(container).click();
    await tick();
    const hikingChip = [...container.querySelectorAll("button[data-tag-filter]")].find(
      (b) => b.textContent?.trim() === "hiking",
    ) as HTMLButtonElement;
    expect(hikingChip).toBeTruthy();
    hikingChip.click();
    await tick();

    const previews = cardPreviews(container).join("\n");
    expect(previews).toMatch(/ridge/);
    expect(previews).not.toMatch(/leg day/);
  });

  it("only offers tags that are actually used on an entry", async () => {
    const e = newEntry("2026-01-01", "09:00");
    e.tags.push("hiking");
    upsertEntry(e);

    const { container } = render(List, { props: { onOpen: () => {}, onNew: () => {}, onNewOnDay: () => {}, onStats: () => {}, onOpenTrend: () => {} } });
    await waitFor(() => expect(filterButton(container)).toBeTruthy());
    filterButton(container).click();
    await tick();

    const offered = [...container.querySelectorAll("button[data-tag-filter]")].map((b) => b.textContent?.trim());
    expect(offered).toEqual(["hiking"]);
  });

  it("clearing the filter shows every entry again", async () => {
    const hike = newEntry("2026-01-01", "09:00");
    hike.tags.push("hiking");
    upsertEntry(hike);
    const gym = newEntry("2026-01-02", "09:00");
    gym.tags.push("gym");
    upsertEntry(gym);

    const { container } = render(List, { props: { onOpen: () => {}, onNew: () => {}, onNewOnDay: () => {}, onStats: () => {}, onOpenTrend: () => {} } });
    await waitFor(() => expect(filterButton(container)).toBeTruthy());
    filterButton(container).click();
    await tick();
    ([...container.querySelectorAll("button[data-tag-filter]")].find((b) => b.textContent?.trim() === "hiking") as HTMLButtonElement).click();
    await tick();

    expect(container.querySelectorAll("button.grid").length).toBe(1);

    ([...container.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Clear all filters") as HTMLButtonElement).click();
    await tick();
    expect(container.querySelectorAll("button.grid").length).toBe(2);
  });
});
