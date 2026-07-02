// @vitest-environment jsdom
import { describe, it, expect, beforeAll, vi } from "vitest";
import { tick } from "svelte";
import { render } from "@testing-library/svelte";
import Harness from "./SliderBindingHarness.svelte";

beforeAll(() => {
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
});

describe("Slider bind:value write-back", () => {
  it("propagates a drag back to the parent's bound value", async () => {
    const { container } = render(Harness);
    const wrap = container.querySelector("[data-bound]") as HTMLElement;
    const track = container.querySelector('[role="slider"]') as HTMLElement;
    track.getBoundingClientRect = () =>
      ({ left: 0, top: 0, right: 200, bottom: 22, width: 200, height: 22, x: 0, y: 0, toJSON() {} }) as DOMRect;

    expect(wrap.getAttribute("data-bound")).toBe("5");
    track.dispatchEvent(new PointerEvent("pointerdown", { clientX: 150, pointerId: 1, bubbles: true }));
    await tick();
    expect(wrap.getAttribute("data-bound")).toBe("7.5");
  });
});
