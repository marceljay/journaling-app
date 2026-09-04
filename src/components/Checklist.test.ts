// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { tick } from "svelte";
import Checklist from "./Checklist.svelte";
import type { ChecklistItem } from "../models/types";

function mount(state: ChecklistItem["state"] = "unknown") {
  const items: ChecklistItem[] = [{ id: "caffeine", label: "Had caffeine?", state }];
  render(Checklist, { props: { items } });
  const group = screen.getByRole("radiogroup", { name: "Had caffeine?" });
  const radio = (name: string) => within(group).getByRole("radio", { name });
  return { items, group, radio };
}

describe("Checklist tri-state is a radio group", () => {
  it("exposes all three answers, with the unanswered state as a chosen option", () => {
    const { radio } = mount("unknown");
    expect(radio("Yes").getAttribute("aria-checked")).toBe("false");
    expect(radio("No").getAttribute("aria-checked")).toBe("false");
    expect(radio("Don’t know / skip").getAttribute("aria-checked")).toBe("true");
  });

  it("clicking an answer sets it and unsets the others", async () => {
    const { items, radio } = mount("unknown");
    await userEvent.setup().click(radio("No"));
    await tick();
    expect(items[0].state).toBe("no");
    expect(radio("No").getAttribute("aria-checked")).toBe("true");
    expect(radio("Don’t know / skip").getAttribute("aria-checked")).toBe("false");
  });

  it("arrow keys move the selection", async () => {
    const user = userEvent.setup();
    const { items, radio } = mount("yes");
    radio("Yes").focus();
    await user.keyboard("{ArrowRight}");
    await tick();
    expect(items[0].state).toBe("no");
    expect(radio("No").getAttribute("aria-checked")).toBe("true");
    await user.keyboard("{ArrowRight}");
    await tick();
    expect(items[0].state).toBe("unknown");
  });
});
