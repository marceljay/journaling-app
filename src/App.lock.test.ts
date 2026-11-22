// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/svelte";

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

  it("on an unencrypted journal, asks for a password, encrypts, then locks", async () => {
    await createVault(null);
    await flush();
    render(App);
    (await screen.findByRole("button", { name: "Lock journal" })).click();

    const dialog = await screen.findByRole("dialog", { name: "Set a password to lock" });
    const fields = dialog.querySelectorAll<HTMLInputElement>('input[type="password"]');
    expect(fields.length).toBe(2); // password + confirmation
    for (const f of fields) await fireEvent.input(f, { target: { value: "correct horse battery" } });
    (await screen.findByRole("button", { name: "Encrypt and lock" })).click();

    expect(await screen.findByLabelText("Password")).toBeTruthy();
    expect((stored as { encrypted: boolean }).encrypted).toBe(true); // saved encrypted
  });
});
