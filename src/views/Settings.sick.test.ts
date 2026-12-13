// @vitest-environment jsdom
import { describe, it, expect, beforeAll, vi } from "vitest";
import { render, fireEvent } from "@testing-library/svelte";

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

import { createVault, getSickThreshold } from "../state";
import Settings from "./Settings.svelte";

beforeAll(() => {
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
});

describe("Settings: sick-day threshold", () => {
  it("takes the value on the 0–10 Health scale, decimals with comma or dot", async () => {
    await createVault(null);
    const { container } = render(Settings, { props: { onJournal: () => {}, onStats: () => {} } });
    const input = container.querySelector<HTMLInputElement>("#sick-threshold")!;
    expect(input.value).toBe("9");
    expect(input.getAttribute("inputmode")).toBe("decimal");

    await fireEvent.change(input, { target: { value: "8" } });
    expect(getSickThreshold()).toBe(8);

    await fireEvent.change(input, { target: { value: "7,5" } });
    expect(getSickThreshold()).toBe(7.5);
    expect(input.value).toBe("7.5");
    expect(container.textContent).toContain("(75%)");

    await fireEvent.change(input, { target: { value: "12" } });
    expect(getSickThreshold()).toBe(7.5);
    expect(input.value).toBe("7.5");
  });
});
