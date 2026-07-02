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
vi.mock("./sync/fsaccess", () => ({
  isFolderSyncSupported: () => false,
  getBoundFolderHandle: async () => undefined,
  isFolderBound: async () => false,
  bindFolder: async () => false,
  unbindFolder: async () => {},
  syncToFolder: async () => {},
}));

import { createVault, upsertEntry, flush, lock, getVault } from "./state";
import { newEntry } from "./models/types";
import { entryHash } from "./router";
import App from "./App.svelte";

beforeEach(() => {
  stored = undefined;
  window.location.hash = "";
});

describe("deep link to an entry via url/hash", () => {
  it("opens the entry (does not bounce to the list) on a fresh load", async () => {
    // Seed an unencrypted vault with one entry, persist it to 'disk', then
    // drop it from memory to simulate a cold page load.
    await createVault(null);
    const entry = newEntry("2026-07-02", "09:00");
    upsertEntry(entry);
    await flush();
    const id = getVault().entries[0].id;
    lock(); // vault = null, as on a real fresh load

    window.location.hash = entryHash(id); // #/entry/<id>
    const { container } = render(App);

    // Once boot() loads the vault, the Editor (with its Mood slider) must show,
    // and the hash must still point at the entry -- not be rewritten to the list.
    await waitFor(() => {
      expect(container.querySelector('[role="slider"]')).toBeTruthy();
    });
    expect(window.location.hash).toBe(entryHash(id));
  });
});
