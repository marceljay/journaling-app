// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, waitFor } from "@testing-library/svelte";

// In-memory persistence so the real boot path (init -> loadEnvelope) runs.
let stored: unknown;
vi.mock("./db/idb", () => ({
  loadEnvelope: async () => stored,
  saveEnvelope: async (e: unknown) => { stored = e; },
  clearEnvelope: async () => { stored = undefined; },
}));

import { createVault, upsertEntry, flush, getVault } from "./state";
import { newEntry } from "./models/types";
import { entryHash, listHash, newHash, settingsHash, statsHash } from "./router";
import App from "./App.svelte";

function btn(container: HTMLElement, label: string): HTMLButtonElement {
  return container.querySelector(`button[aria-label="${label}"]`) as HTMLButtonElement;
}

/** The page title next to the Back button ("Statistics", "Settings", …). */
function pageTitle(container: HTMLElement): string {
  return btn(container, "Back")?.nextElementSibling?.textContent?.trim() ?? "";
}

async function seedVaultWithEntry(): Promise<string> {
  await createVault(null);
  upsertEntry(newEntry("2026-07-02", "09:00"));
  await flush();
  return getVault().entries[0].id;
}

beforeEach(() => {
  stored = undefined;
  window.location.hash = "";
});

describe("Back always returns to the opener page or the journal list", () => {
  it("entry -> stats: back lands on the entry, then back lands on the list", async () => {
    const id = await seedVaultWithEntry();
    const { container } = render(App);
    await waitFor(() => expect(btn(container, "Statistics")).toBeTruthy());

    window.location.hash = entryHash(id); // open the entry, as List's onOpen does
    await waitFor(() => expect(container.querySelector('[role="slider"]')).toBeTruthy());

    btn(container, "Statistics").click();
    await waitFor(() => expect(pageTitle(container)).toBe("Statistics"));
    expect(window.location.hash).toBe(statsHash);

    btn(container, "Back").click();
    await waitFor(() => expect(window.location.hash).toBe(entryHash(id)));
    await waitFor(() => expect(container.querySelector('[role="slider"]')).toBeTruthy());

    btn(container, "Back").click();
    await waitFor(() => expect(window.location.hash).toBe(listHash));
  });

  it("stats -> settings hop: back skips the hop and lands on the list", async () => {
    await seedVaultWithEntry();
    const { container } = render(App);
    await waitFor(() => expect(btn(container, "Statistics")).toBeTruthy());

    btn(container, "Statistics").click();
    await waitFor(() => expect(pageTitle(container)).toBe("Statistics"));
    btn(container, "Settings").click();
    await waitFor(() => expect(pageTitle(container)).toBe("Settings"));
    expect(window.location.hash).toBe(settingsHash);

    btn(container, "Back").click();
    await waitFor(() => expect(window.location.hash).toBe(listHash));
  });

  it("deep link to settings: back lands on the list, not outside the app", async () => {
    await seedVaultWithEntry();
    window.location.hash = settingsHash;
    const { container } = render(App);
    await waitFor(() => expect(btn(container, "Back")).toBeTruthy());

    btn(container, "Back").click();
    await waitFor(() => expect(window.location.hash).toBe(listHash));
  });

  it("new entry -> settings: back lands on the list, not a fresh blank entry", async () => {
    await seedVaultWithEntry();
    window.location.hash = newHash; // start a new entry, as List's onNew does
    const { container } = render(App);
    await waitFor(() => expect(container.querySelector('[role="slider"]')).toBeTruthy());

    btn(container, "Settings").click();
    await waitFor(() => expect(pageTitle(container)).toBe("Settings"));

    btn(container, "Back").click();
    // Must not return to #/new (which would spawn another blank entry).
    await waitFor(() => expect(window.location.hash).toBe(listHash));
  });
});
