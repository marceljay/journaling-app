// @vitest-environment jsdom
import { describe, it, expect, beforeAll, vi } from "vitest";
import { tick } from "svelte";
import { render, screen } from "@testing-library/svelte";
import Slider from "./Slider.svelte";

// jsdom implements neither layout nor pointer capture. Give every element no-op
// capture methods so the pointer handlers don't throw, and stub the track's
// geometry per-test so the pointer→value math is exercisable.
beforeAll(() => {
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
});

function mountSlider(initial = 5) {
  render(Slider, { props: { label: "Mood", value: initial } });
  // By accessible name: a slider that loses its label fails here, not in the wild.
  const track = screen.getByRole("slider", { name: "Mood" });
  // 200px wide track spanning x=0..200 → 20px per point on a 0..10 scale.
  track.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: 200, bottom: 22, width: 200, height: 22, x: 0, y: 0, toJSON() {} }) as DOMRect;
  return track;
}

function pointer(track: HTMLElement, type: string, clientX: number) {
  track.dispatchEvent(
    new PointerEvent(type, { clientX, clientY: 10, pointerId: 1, bubbles: true, cancelable: true }),
  );
}

function touch(track: HTMLElement, type: string, clientX: number, clientY = 10) {
  track.dispatchEvent(
    new PointerEvent(type, {
      clientX,
      clientY,
      pointerId: 2,
      pointerType: "touch",
      bubbles: true,
      cancelable: true,
    }),
  );
}

// The Slider reflects its current value in aria-valuenow, so we can read it back
// from the DOM without wiring up a two-way binding.
const now = (track: HTMLElement) => Number(track.getAttribute("aria-valuenow"));

describe("Slider", () => {
  it("renders the initial value", () => {
    expect(now(mountSlider(7))).toBe(7);
  });

  it("labels the numeric readout after the slider", () => {
    mountSlider(7);
    const readout = screen.getByRole("spinbutton", { name: "Mood value" }) as HTMLInputElement;
    expect(readout.value).toBe("7");
  });

  it("sets the value on a click (pointerdown) at a position", async () => {
    const track = mountSlider(5);
    pointer(track, "pointerdown", 150); // 150/200 * 10 = 7.5
    await tick();
    expect(now(track)).toBe(7.5);
  });

  it("tracks the value while dragging", async () => {
    const track = mountSlider(5);
    pointer(track, "pointerdown", 20); // 1.0
    await tick();
    expect(now(track)).toBe(1);
    pointer(track, "pointermove", 120); // 6.0
    await tick();
    expect(now(track)).toBe(6);
    pointer(track, "pointerup", 120);
  });

  it("does not move on pointermove unless a drag is in progress", async () => {
    const track = mountSlider(5);
    pointer(track, "pointermove", 180); // no preceding pointerdown
    await tick();
    expect(now(track)).toBe(5);
  });

  it("clamps to the 0–10 range at the edges", async () => {
    const track = mountSlider(5);
    pointer(track, "pointerdown", -50);
    await tick();
    expect(now(track)).toBe(0);
    pointer(track, "pointermove", 999);
    await tick();
    expect(now(track)).toBe(10);
  });

  it("still sets the value when setPointerCapture throws", async () => {
    const spy = vi
      .spyOn(Element.prototype, "setPointerCapture")
      .mockImplementation(() => {
        throw new DOMException("no active pointer", "NotFoundError");
      });
    try {
      const track = mountSlider(5);
      pointer(track, "pointerdown", 150); // 7.5
      await tick();
      expect(now(track)).toBe(7.5);
    } finally {
      spy.mockRestore();
    }
  });

  it("nudges by keyboard (arrows, Home, End)", async () => {
    const track = mountSlider(5);
    track.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    await tick();
    expect(now(track)).toBe(5.5);
    track.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
    await tick();
    expect(now(track)).toBe(0);
    track.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
    await tick();
    expect(now(track)).toBe(10);
  });

  describe("touch", () => {
    it("does not change the value on touchdown alone", async () => {
      const track = mountSlider(5);
      touch(track, "pointerdown", 150);
      await tick();
      expect(now(track)).toBe(5);
    });

    it("sets the value on a tap", async () => {
      const track = mountSlider(5);
      touch(track, "pointerdown", 150);
      touch(track, "pointerup", 152); // within slop; value from the lift point (7.6)
      await tick();
      expect(now(track)).toBe(7.6);
    });

    it("leaves the value alone when the finger moves vertically (a scroll)", async () => {
      const track = mountSlider(5);
      touch(track, "pointerdown", 150, 10);
      touch(track, "pointermove", 152, 40);
      touch(track, "pointercancel", 152, 40);
      touch(track, "pointerup", 152, 40);
      await tick();
      expect(now(track)).toBe(5);
    });

    it("drags after a horizontal move past the slop", async () => {
      const track = mountSlider(5);
      touch(track, "pointerdown", 100, 10);
      touch(track, "pointermove", 120, 12); // 6.0
      await tick();
      expect(now(track)).toBe(6);
      touch(track, "pointermove", 160, 30); // 8.0, vertical drift allowed once dragging
      await tick();
      expect(now(track)).toBe(8);
      touch(track, "pointerup", 160, 30);
    });

    it("ignores a touch that stops a scroll in progress", async () => {
      const track = mountSlider(5);
      document.dispatchEvent(new Event("scroll"));
      touch(track, "pointerdown", 150);
      touch(track, "pointerup", 150);
      await tick();
      expect(now(track)).toBe(5);
    });
  });
});
