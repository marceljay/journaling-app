import { describe, it, expect } from "vitest";
import {
  DEFAULT_SLEEP_CHECKLIST,
  normalizeEntry,
  reconcileSleepChecklist,
} from "./types";
import { entryOn } from "../../test/factories";

describe("reconcileSleepChecklist", () => {
  it("drops questions that are no longer in the defaults", () => {
    const reconciled = reconcileSleepChecklist([
      { label: "Read a book", state: "yes" },
      { label: "Ancient question", state: "no" },
    ]);
    const labels = reconciled.map((c) => c.label);
    expect(labels).not.toContain("Ancient question");
    expect(labels).toEqual([...DEFAULT_SLEEP_CHECKLIST]);
  });

  it("keeps existing answers by label", () => {
    const reconciled = reconcileSleepChecklist([{ label: "Read a book", state: "yes" }]);
    expect(reconciled.find((c) => c.label === "Read a book")!.state).toBe("yes");
  });

  it("adds missing default questions as unknown", () => {
    const reconciled = reconcileSleepChecklist([]);
    expect(reconciled).toHaveLength(DEFAULT_SLEEP_CHECKLIST.length);
    expect(reconciled.every((c) => c.state === "unknown")).toBe(true);
  });

  it("converts the legacy boolean `checked` field to tri-state", () => {
    const reconciled = reconcileSleepChecklist([
      { label: "Drank Alcohol", checked: true },
      { label: "Read a book", checked: false },
    ]);
    expect(reconciled.find((c) => c.label === "Drank Alcohol")!.state).toBe("yes");
    expect(reconciled.find((c) => c.label === "Read a book")!.state).toBe("no");
  });
});

describe("normalizeEntry", () => {
  it("leaves an entry with only current questions and preserves answers", () => {
    const entry = entryOn("2026-01-01", (e) => {
      e.metrics.sleep.checklist.find((c) => c.label === "Read a book")!.state = "yes";
      e.metrics.sleep.checklist.push({ label: "Stale question", state: "no" });
    });

    normalizeEntry(entry);

    expect(entry).toHaveNoStaleSleepQuestions();
    expect(entry).toAnswerQuestion("Read a book", "yes");
    expect(entry).not.toAskSleepQuestion("Stale question");
  });

  it("backfills fields added in later versions", () => {
    const entry = entryOn("2026-01-01");
    // Simulate an old record missing newer fields.
    delete (entry as { time?: string }).time;
    delete (entry as { location?: unknown }).location;
    const sleep = entry.metrics.sleep as { dreams?: string; lightsOff?: string };
    delete sleep.dreams;
    delete sleep.lightsOff;

    normalizeEntry(entry);

    expect(entry.time).toBe("00:00");
    expect(entry.location).toEqual({ name: "", tags: [] });
    expect(entry.metrics.sleep.dreams).toBe("");
    expect(entry.metrics.sleep.lightsOff).toBe("");
  });

  it("backfills a missing general metric block", () => {
    const entry = entryOn("2026-01-01");
    delete (entry.metrics as { general?: unknown }).general;

    normalizeEntry(entry);

    expect(entry.metrics.general).toEqual({ score: 5, tags: [], note: "" });
  });
});
