// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { tick } from "svelte";
import Harness from "./TagInputTestHarness.svelte";

// Everything is found by accessible name. A chip that loses its "Remove x"
// label, or a suggestion row that loses its group name, fails here.
const suggestionGroup = () => screen.queryByRole("group", { name: "Suggested tags" });

/** Quick-pick names in DOM order. Plain mode: one button per chip. Edit mode:
 *  each chip is a span with rename/remove buttons — read the remove ones. */
function quickPicks(): string[] {
  const group = suggestionGroup();
  if (!group) return [];
  const removes = within(group).queryAllByRole("button", { name: /^Remove .* from suggestions$/ });
  if (removes.length) return removes.map((b) => b.getAttribute("aria-label")!.replace(/^Remove (.*) from suggestions$/, "$1"));
  return within(group)
    .getAllByRole("button")
    .map((b) => b.textContent!.trim())
    .filter((t) => !/^\+\d+ more$/.test(t) && t !== "Edit Tags" && t !== "Done");
}
/** Tags in the field, read from their remove buttons' names. */
function fieldChips(): string[] {
  return screen.queryAllByRole("button", { name: /^Remove (?!.* from suggestions$)/ }).map((b) =>
    b.getAttribute("aria-label")!.replace(/^Remove /, ""),
  );
}
const editToggle = () => screen.queryByRole("button", { name: /^(Edit Tags|Done)$/ });

describe("TagInput: typing", () => {
  it("Enter adds the typed tag as a chip and clears the input", async () => {
    const user = userEvent.setup();
    render(Harness, { props: { label: "Tags" } });
    const input = screen.getByRole("textbox", { name: "Tags" });
    await user.type(input, "work{Enter}");
    expect(fieldChips()).toEqual(["work"]);
    expect((input as HTMLInputElement).value).toBe("");
  });

  it("a comma adds the tag too, and duplicates are ignored", async () => {
    const user = userEvent.setup();
    render(Harness, { props: { label: "Tags", initial: ["work"] } });
    const input = screen.getByRole("textbox", { name: "Tags" });
    await user.type(input, "gym,");
    await user.type(input, "work{Enter}");
    expect(fieldChips()).toEqual(["work", "gym"]);
  });

  it("leaving the field keeps what was typed", async () => {
    const user = userEvent.setup();
    render(Harness, { props: { label: "Tags" } });
    await user.type(screen.getByRole("textbox", { name: "Tags" }), "late");
    await user.tab();
    expect(fieldChips()).toEqual(["late"]);
  });
});

describe("TagInput: clicking a quick-pick moves it into the field", () => {
  it("removes the chip from the suggestion row once selected", async () => {
    render(Harness, { props: { known: ["work", "gym"] } });
    expect(quickPicks()).toEqual(["work", "gym"]);

    screen.getByRole("button", { name: "work" }).click();
    await tick();

    expect(fieldChips()).toEqual(["work"]);
    expect(quickPicks()).toEqual(["gym"]);
  });

  it("puts the tag back in the suggestion row when removed from the field", async () => {
    render(Harness, { props: { initial: ["work"], known: ["work", "gym"] } });
    expect(quickPicks()).toEqual(["gym"]);

    screen.getByRole("button", { name: "Remove work" }).click();
    await tick();

    expect(fieldChips()).toEqual([]);
    expect(quickPicks()).toEqual(["work", "gym"]);
  });
});

describe("TagInput: forgetting tags from the suggestion row", () => {
  it("edit mode turns known chips into remove buttons; forgetting hides the chip", async () => {
    const onforget = vi.fn();
    render(Harness, { props: { known: ["work", "gym"], onforget } });

    screen.getByRole("button", { name: "Edit Tags" }).click();
    await tick();
    screen.getByRole("button", { name: "Remove work from suggestions" }).click();
    await tick();

    expect(onforget).toHaveBeenCalledWith("work");
    expect(quickPicks()).toEqual(["gym"]);
    expect(fieldChips()).toEqual([]); // forgotten, not picked
  });

  it("curated suggestions are also dismissable in edit mode", async () => {
    const onforget = vi.fn();
    render(Harness, { props: { suggestions: ["nap"], known: ["work"], onforget } });

    screen.getByRole("button", { name: "Edit Tags" }).click();
    await tick();
    screen.getByRole("button", { name: "Remove nap from suggestions" }).click();
    await tick();

    expect(onforget).toHaveBeenCalledWith("nap");
    expect(quickPicks()).toEqual(["work"]);
    expect(fieldChips()).toEqual([]);
  });

  it("shows no edit toggle without an onforget handler", () => {
    render(Harness, { props: { known: ["work"] } });
    expect(editToggle()).toBeNull();
  });

  it("shows the edit toggle for curated suggestions even with no vocabulary yet", () => {
    render(Harness, { props: { suggestions: ["nap"], onforget: vi.fn() } });
    expect(editToggle()).toBeTruthy();
  });
});

describe("TagInput: renaming a tag from the suggestion row", () => {
  it("offers a pencil per chip in edit mode, and reports which tag it is", async () => {
    const onforget = vi.fn();
    const onrename = vi.fn();
    render(Harness, { props: { known: ["work", "gym"], onforget, onrename } });

    expect(screen.queryByRole("button", { name: "Rename gym" })).toBeNull(); // not until edit mode
    screen.getByRole("button", { name: "Edit Tags" }).click();
    await tick();

    screen.getByRole("button", { name: "Rename gym" }).click();
    expect(onrename).toHaveBeenCalledWith("gym");
    expect(onforget).not.toHaveBeenCalled();
  });

  it("offers no pencil for curated suggestions -- there is no entry to rewrite", async () => {
    render(Harness, {
      props: { suggestions: ["nap"], known: ["work"], onforget: vi.fn(), onrename: vi.fn() },
    });
    screen.getByRole("button", { name: "Edit Tags" }).click();
    await tick();

    expect(screen.getByRole("button", { name: "Rename work" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Rename nap" })).toBeNull();
  });
});
