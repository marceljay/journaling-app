// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/svelte";

vi.mock("../state", () => ({
  peekEnvelope: vi.fn(async () => ({ name: "Journal" })),
  unlockWithKey: vi.fn(),
  unlockWithPassword: vi.fn(),
}));

import Lock from "./Lock.svelte";

describe("Lock screen", () => {
  it("shows Unlock only once a password is typed", async () => {
    render(Lock, { onUnlocked: () => {} });
    expect(screen.queryByRole("button", { name: "Unlock" })).toBeNull();
    await fireEvent.input(screen.getByLabelText("Password"), { target: { value: "x" } });
    expect(screen.getByRole("button", { name: "Unlock" })).toBeTruthy();
  });

  it("reveals the password with the eye button", async () => {
    render(Lock, { onUnlocked: () => {} });
    const input = screen.getByLabelText("Password") as HTMLInputElement;
    expect(input.type).toBe("password");
    await fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(input.type).toBe("text");
    expect(screen.getByRole("button", { name: "Hide password" })).toBeTruthy();
  });
});
