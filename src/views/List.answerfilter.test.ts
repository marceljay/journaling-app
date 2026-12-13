// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/svelte";

let stored: unknown;
vi.mock("../db/idb", () => ({
  loadEnvelope: async () => stored,
  saveEnvelope: async (e: unknown) => { stored = e; },
  clearEnvelope: async () => { stored = undefined; },
}));

import { createVault, upsertEntry, lock } from "../state";
import { newEntry } from "../models/types";
import List from "./List.svelte";

beforeEach(async () => {
  stored = undefined;
  lock();
  await createVault(null);
});

describe("List: filter entries by condition", () => {
  it("keeps only entries where the chosen question was answered Yes", async () => {
    const read = newEntry("2026-01-01", "09:00");
    const book = read.checklists.sleep.find((c) => c.label === "Read a book")!;
    book.state = "yes";
    read.body = "finished the novel";
    upsertEntry(read);
    const skipped = newEntry("2026-01-02", "09:00");
    skipped.checklists.sleep.find((c) => c.label === "Read a book")!.state = "no";
    skipped.body = "scrolled instead";
    upsertEntry(skipped);

    render(List, { props: { onOpen: () => {}, onNew: () => {}, onNewOnDay: () => {}, onStats: () => {}, onOpenTrend: () => {} } });
    await waitFor(() => expect(screen.getByText(/finished the novel/)).toBeTruthy());
    expect(screen.getByText(/scrolled instead/)).toBeTruthy();

    await fireEvent.click(screen.getByRole("button", { name: /^Filter/ }));
    await fireEvent.change(screen.getByRole("combobox", { name: "Add a condition" }), {
      target: { value: `answer:sleep:${book.id}` },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Yes" }));
    await fireEvent.click(screen.getByRole("button", { name: "Add condition" }));

    expect(screen.getByText(/finished the novel/)).toBeTruthy();
    expect(screen.queryByText(/scrolled instead/)).toBeNull();
    expect(screen.getByText(/Read a book: Yes/)).toBeTruthy();
    expect(screen.getByRole("status").textContent?.replace(/\s+/g, " ").trim()).toBe("1 of 2 entries");

    await fireEvent.click(screen.getByRole("button", { name: "Clear all filters" }));
    expect(screen.getByText(/scrolled instead/)).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("composes a No answer before adding it", async () => {
    const e = newEntry("2026-01-01", "09:00");
    const book = e.checklists.sleep.find((c) => c.label === "Read a book")!;
    book.state = "no";
    e.body = "no book tonight";
    upsertEntry(e);
    render(List, { props: { onOpen: () => {}, onNew: () => {}, onNewOnDay: () => {}, onStats: () => {}, onOpenTrend: () => {} } });
    await fireEvent.click(screen.getByRole("button", { name: /^Filter/ }));
    await fireEvent.change(screen.getByRole("combobox", { name: "Add a condition" }), {
      target: { value: `answer:sleep:${book.id}` },
    });
    expect(screen.getByRole("button", { name: "Yes" }).getAttribute("aria-pressed")).toBe("true");
    await fireEvent.click(screen.getByRole("button", { name: "No" }));
    expect(screen.queryByText("Read a book: No")).toBeNull(); // not applied until Add
    await fireEvent.click(screen.getByRole("button", { name: "Add condition" }));
    expect(screen.getByText("Read a book: No")).toBeTruthy();
    expect(screen.getByText(/no book tonight/)).toBeTruthy();
  });

  it("clears the filters from the result count line", async () => {
    const read = newEntry("2026-01-01", "09:00");
    const book = read.checklists.sleep.find((c) => c.label === "Read a book")!;
    book.state = "yes";
    upsertEntry(read);
    upsertEntry(newEntry("2026-01-02", "09:00"));
    render(List, { props: { onOpen: () => {}, onNew: () => {}, onNewOnDay: () => {}, onStats: () => {}, onOpenTrend: () => {} } });
    await fireEvent.click(screen.getByRole("button", { name: /^Filter/ }));
    await fireEvent.change(screen.getByRole("combobox", { name: "Add a condition" }), {
      target: { value: `answer:sleep:${book.id}` },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Yes" }));
    await fireEvent.click(screen.getByRole("button", { name: "Add condition" }));
    expect(screen.getByRole("status").textContent).toContain("of 2");
    await fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("filters by a reading level", async () => {
    for (const [date, mood, body] of [["2026-01-01", 2, "a grey day"], ["2026-01-02", 8, "a bright day"]] as const) {
      const e = newEntry(date, "09:00");
      e.metrics.mood = mood;
      e.body = body;
      upsertEntry(e);
    }
    render(List, { props: { onOpen: () => {}, onNew: () => {}, onNewOnDay: () => {}, onStats: () => {}, onOpenTrend: () => {} } });
    await waitFor(() => expect(screen.getByText(/a grey day/)).toBeTruthy());

    await fireEvent.click(screen.getByRole("button", { name: /^Filter/ }));
    await fireEvent.change(screen.getByRole("combobox", { name: "Add a condition" }), {
      target: { value: "metric:mood" },
    });
    await fireEvent.click(screen.getByRole("button", { name: "at most" }));
    expect(screen.getByRole("button", { name: "at most" }).getAttribute("aria-pressed")).toBe("true");
    await fireEvent.click(screen.getByRole("button", { name: "Lower level" })); // 5 → 4
    await fireEvent.click(screen.getByRole("button", { name: "Add condition" }));

    expect(screen.getByText(/a grey day/)).toBeTruthy();
    expect(screen.queryByText(/a bright day/)).toBeNull();
    expect(screen.getByText("Mood ≤ 4")).toBeTruthy();
  });
});
