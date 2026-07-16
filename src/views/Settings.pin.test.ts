// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach, vi } from "vitest";
import { render, fireEvent, waitFor, cleanup } from "@testing-library/svelte";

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
  isFolderSyncSupported: () => false,
  getBoundFolderHandle: async () => undefined,
  isFolderBound: async () => false,
  bindFolder: async () => false,
  unbindFolder: async () => {},
  syncToFolder: async () => {},
}));

import { createVault } from "../state";
import { hasSessionPin, clearSessionPin } from "../crypto/pin";
import Settings from "./Settings.svelte";

beforeAll(() => {
  // bits-ui Dialog touches these; jsdom lacks them.
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
  window.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never;
});

afterEach(() => {
  cleanup();
  clearSessionPin();
});

const nav = { onJournal: () => {}, onStats: () => {} };

describe("Settings: session PIN toggle reflects set/remove", () => {
  it("flips on after setting a PIN and off after removing it", async () => {
    await createVault("password-123"); // encrypted + unlocked, so the PIN row shows
    const { getByRole } = render(Settings, { props: nav });

    const sw = getByRole("switch", { name: "Session PIN" });
    expect(sw.getAttribute("aria-checked")).toBe("false");

    // Toggling on opens the prompt; entering a PIN sets it.
    await fireEvent.click(sw);
    const input = document.getElementById("prompt-dialog-input") as HTMLInputElement;
    expect(input).toBeTruthy();
    await fireEvent.input(input, { target: { value: "1234" } });
    await fireEvent.submit(input.closest("form")!);

    // The stored PIN and the toggle both reflect the change (the regression:
    // sessionStorage writes don't emit, so the derived must be nudged).
    await waitFor(() => expect(hasSessionPin()).toBe(true));
    await waitFor(() => expect(sw.getAttribute("aria-checked")).toBe("true"));

    // Toggling off removes it and flips the switch back.
    await fireEvent.click(sw);
    await waitFor(() => expect(hasSessionPin()).toBe(false));
    await waitFor(() => expect(sw.getAttribute("aria-checked")).toBe("false"));
  });
});
