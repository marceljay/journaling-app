// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/svelte";

// In-memory persistence so the real boot path (init -> loadEnvelope) runs.
let stored: unknown;
vi.mock("./db/idb", () => ({
  loadEnvelope: async () => stored,
  saveEnvelope: async (e: unknown) => {
    stored = e;
  },
  clearEnvelope: async () => {
    stored = undefined;
  },
}));

import { createVault, flush, lock } from "./state";
import App from "./App.svelte";

beforeEach(() => {
  lock();
  stored = undefined;
  window.location.hash = "";
});

describe("Lock button in the top bar", () => {
  it("shows for an encrypted journal and locks it at once", async () => {
    await createVault("correct horse battery");
    await flush();
    render(App);
    const button = await screen.findByRole("button", { name: "Lock journal" });
    button.click();
    // The lock screen's password field replaces the journal.
    expect(await screen.findByLabelText("Password")).toBeTruthy();
  });

  it("is hidden for an unencrypted journal", async () => {
    await createVault(null);
    await flush();
    render(App);
    await screen.findByRole("button", { name: "Settings" });
    await waitFor(() => expect(screen.queryByRole("button", { name: "Lock journal" })).toBeNull());
  });
});
