// @vitest-environment jsdom
import { describe, it, expect, beforeAll, vi } from "vitest";
import { render } from "@testing-library/svelte";

// In-memory persistence so the REAL state module runs; stub only the IndexedDB
// and filesystem edges. Folder sync is reported supported so its toggle row
// renders alongside the others.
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
vi.mock("../sync/fsaccess", () => ({
  isFolderSyncSupported: () => true,
  getBoundFolderHandle: async () => undefined,
  isFolderBound: async () => false,
  bindFolder: async () => false,
  unbindFolder: async () => {},
  syncToFolder: async () => {},
}));

import { createVault } from "../state";
import Settings from "./Settings.svelte";

beforeAll(() => {
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
});

describe("Settings: toggle/button rows are uniform", () => {
  it("every setting row is the same box (⇒ same height & margins)", async () => {
    // Encrypted vault so the Session PIN toggle and Change-password button rows
    // both render, covering every row kind.
    await createVault("test-password-123");
    const { container } = render(Settings, { props: { onJournal: () => {}, onStats: () => {} } });

    const rows = Array.from(container.querySelectorAll<HTMLElement>(".setting-row"));
    expect(rows.length).toBeGreaterThan(4);

    // Height and vertical margins are entirely class-driven (min-h-[44px] +
    // the `.setting-row + .setting-row` hairline, no per-row overrides). So the
    // uniformity contract is: every row carries exactly the `setting-row` class
    // and nothing else. A stray height/margin utility on any row fails here.
    for (const row of rows) {
      expect(row.className).toBe("setting-row");
    }
  });

  it("covers toggle rows and a button row", async () => {
    const { container } = render(Settings, { props: { onJournal: () => {}, onStats: () => {} } });
    const rows = Array.from(container.querySelectorAll<HTMLElement>(".setting-row"));

    // Toggle rows: autosave, 24-hour, European dates, encryption, session PIN,
    // folder sync.
    const toggleRows = rows.filter((r) => r.querySelector('[role="switch"]'));
    expect(toggleRows.length).toBeGreaterThanOrEqual(5);

    // A control button row (Change password) — the info-tooltip triggers are
    // transparent icon buttons, so match the real action button by its class.
    const buttonRows = rows.filter((r) => r.querySelector("button.secondary"));
    expect(buttonRows.length).toBeGreaterThanOrEqual(1);
  });
});
