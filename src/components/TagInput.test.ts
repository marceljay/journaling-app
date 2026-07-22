// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/svelte";
import { tick } from "svelte";
import Harness from "./TagInputTestHarness.svelte";

// In edit mode the chip becomes a <span> wrapping its own rename/remove
// buttons, so match the attribute on any element rather than on a button.
function quickPicks(container: HTMLElement): string[] {
  return [...container.querySelectorAll("[data-quickpick]")].map(
    (b) => b.getAttribute("data-quickpick") ?? "",
  );
}
function removeBtn(container: HTMLElement, tag: string): HTMLButtonElement {
  return container.querySelector(`[data-quickpick-remove="${tag}"]`) as HTMLButtonElement;
}
function fieldChips(container: HTMLElement): string[] {
  return [...container.querySelectorAll(".chip")].map(
    (c) => c.firstChild?.textContent?.trim() ?? "",
  );
}
function pick(container: HTMLElement, tag: string): HTMLButtonElement {
  return container.querySelector(`button[data-quickpick="${tag}"]`) as HTMLButtonElement;
}

describe("TagInput: clicking a quick-pick moves it into the field", () => {
  it("removes the chip from the suggestion row once selected", async () => {
    const { container } = render(Harness, { props: { known: ["work", "gym"] } });
    expect(quickPicks(container)).toEqual(["work", "gym"]);

    pick(container, "work").click();
    await tick();

    expect(fieldChips(container)).toEqual(["work"]);
    expect(quickPicks(container)).toEqual(["gym"]);
  });

  it("puts the tag back in the suggestion row when removed from the field", async () => {
    const { container } = render(Harness, { props: { initial: ["work"], known: ["work", "gym"] } });
    expect(quickPicks(container)).toEqual(["gym"]);

    (container.querySelector(".chip-x") as HTMLButtonElement).click();
    await tick();

    expect(fieldChips(container)).toEqual([]);
    expect(quickPicks(container)).toEqual(["work", "gym"]);
  });
});

describe("TagInput: forgetting tags from the suggestion row", () => {
  it("edit mode turns known chips into remove buttons; forgetting hides the chip", async () => {
    const onforget = vi.fn();
    const { container } = render(Harness, { props: { known: ["work", "gym"], onforget } });

    (container.querySelector("[data-edit-toggle]") as HTMLButtonElement).click();
    await tick();
    removeBtn(container, "work").click();
    await tick();

    expect(onforget).toHaveBeenCalledWith("work");
    expect(quickPicks(container)).toEqual(["gym"]);
    expect(fieldChips(container)).toEqual([]); // forgotten, not picked
  });

  it("curated suggestions are also dismissable in edit mode", async () => {
    const onforget = vi.fn();
    const { container } = render(Harness, {
      props: { suggestions: ["nap"], known: ["work"], onforget },
    });

    (container.querySelector("[data-edit-toggle]") as HTMLButtonElement).click();
    await tick();
    removeBtn(container, "nap").click();
    await tick();

    expect(onforget).toHaveBeenCalledWith("nap");
    expect(quickPicks(container)).toEqual(["work"]);
    expect(fieldChips(container)).toEqual([]); // forgotten, not picked
  });

  it("shows no edit toggle without an onforget handler", () => {
    const { container } = render(Harness, { props: { known: ["work"] } });
    expect(container.querySelector("[data-edit-toggle]")).toBeNull();
  });

  it("shows the edit toggle for curated suggestions even with no vocabulary yet", () => {
    const onforget = vi.fn();
    const { container } = render(Harness, { props: { suggestions: ["nap"], onforget } });
    expect(container.querySelector("[data-edit-toggle]")).toBeTruthy();
  });
});

describe("TagInput: renaming a tag from the suggestion row", () => {
  it("offers a pencil per chip in edit mode, and reports which tag it is", async () => {
    const onforget = vi.fn();
    const onrename = vi.fn();
    const { container } = render(Harness, { props: { known: ["work", "gym"], onforget, onrename } });

    expect(container.querySelector("[data-quickpick-rename]")).toBeNull(); // not until edit mode
    (container.querySelector("[data-edit-toggle]") as HTMLButtonElement).click();
    await tick();

    (container.querySelector('[data-quickpick-rename="gym"]') as HTMLButtonElement).click();
    expect(onrename).toHaveBeenCalledWith("gym");
    expect(onforget).not.toHaveBeenCalled();
  });

  it("offers no pencil for curated suggestions -- there is no entry to rewrite", async () => {
    const { container } = render(Harness, {
      props: { suggestions: ["nap"], known: ["work"], onforget: vi.fn(), onrename: vi.fn() },
    });
    (container.querySelector("[data-edit-toggle]") as HTMLButtonElement).click();
    await tick();

    expect(container.querySelector('[data-quickpick-rename="work"]')).toBeTruthy();
    expect(container.querySelector('[data-quickpick-rename="nap"]')).toBeNull();
  });
});
