import { describe, it, expect } from "vitest";
import {
  DEFAULT_SLEEP_CHECKLIST,
  normalizeEntry,
  questionsFromLabels,
  reconcileChecklist,
  type Entry,
  type TriState,
} from "./types";
import { entryOn } from "../../test/factories";

const SLEEP_QUESTIONS = questionsFromLabels(DEFAULT_SLEEP_CHECKLIST);

describe("reconcileChecklist", () => {
  it("drops questions that are no longer in the set", () => {
    const reconciled = reconcileChecklist(
      [
        { label: "Read a book", state: "yes" },
        { label: "Ancient question", state: "no" },
      ],
      SLEEP_QUESTIONS,
    );
    const labels = reconciled.map((c) => c.label);
    expect(labels).not.toContain("Ancient question");
    expect(labels).toEqual([...DEFAULT_SLEEP_CHECKLIST]);
  });

  it("keeps existing answers by label (pre-id / imported data)", () => {
    const reconciled = reconcileChecklist([{ label: "Read a book", state: "yes" }], SLEEP_QUESTIONS);
    expect(reconciled.find((c) => c.label === "Read a book")!.state).toBe("yes");
  });

  it("preserves an answer across a rename via the stable id", () => {
    const [q] = questionsFromLabels(["Meditated"]);
    const answered = [{ id: q.id, label: q.label, state: "yes" as TriState }];
    // Same id, new label — a rename.
    const reconciled = reconcileChecklist(answered, [{ id: q.id, label: "Meditated in the morning" }]);
    expect(reconciled).toHaveLength(1);
    expect(reconciled[0].label).toBe("Meditated in the morning");
    expect(reconciled[0].state).toBe("yes");
  });

  it("prefers the id match over a colliding label", () => {
    // Two questions, and a stored answer whose label matches the OTHER question.
    const stored = [{ id: "keep", label: "Shared text", state: "yes" as TriState }];
    const reconciled = reconcileChecklist(stored, [
      { id: "other", label: "Shared text" },
      { id: "keep", label: "Renamed since" },
    ]);
    expect(reconciled.find((c) => c.id === "keep")!.state).toBe("yes");
    expect(reconciled.find((c) => c.id === "other")!.state).toBe("unknown");
  });

  it("projects onto an arbitrary (non-sleep) question set", () => {
    const questions = questionsFromLabels(["Went for a walk", "Took medication"]);
    const reconciled = reconcileChecklist([{ label: "Took medication", state: "yes" }], questions);
    expect(reconciled.map((c) => c.label)).toEqual(["Went for a walk", "Took medication"]);
    expect(reconciled.find((c) => c.label === "Took medication")!.state).toBe("yes");
    expect(reconciled.find((c) => c.label === "Went for a walk")!.state).toBe("unknown");
  });

  it("adds missing questions as unknown", () => {
    const reconciled = reconcileChecklist([], SLEEP_QUESTIONS);
    expect(reconciled).toHaveLength(DEFAULT_SLEEP_CHECKLIST.length);
    expect(reconciled.every((c) => c.state === "unknown")).toBe(true);
  });

  it("converts the legacy boolean `checked` field to tri-state", () => {
    const reconciled = reconcileChecklist(
      [
        { label: "Drank Alcohol", checked: true },
        { label: "Read a book", checked: false },
      ],
      SLEEP_QUESTIONS,
    );
    expect(reconciled.find((c) => c.label === "Drank Alcohol")!.state).toBe("yes");
    expect(reconciled.find((c) => c.label === "Read a book")!.state).toBe("no");
  });
});

describe("normalizeEntry", () => {
  it("leaves an entry with only current questions and preserves answers", () => {
    const entry = entryOn("2026-01-01", (e) => {
      e.checklists.sleep.find((c) => c.label === "Read a book")!.state = "yes";
      e.checklists.sleep.push({ id: "stale-question", label: "Stale question", state: "no" });
    });

    normalizeEntry(entry);

    expect(entry).toHaveNoStaleSleepQuestions();
    expect(entry).toAnswerQuestion("Read a book", "yes");
    expect(entry).not.toAskSleepQuestion("Stale question");
  });

  it("migrates a legacy metrics.sleep.checklist into checklists.sleep", () => {
    const entry = entryOn("2026-01-01");
    // Simulate a pre-generalization record: answers on the old sleep block (no
    // ids, matched by label), and no top-level checklists map at all.
    (entry.metrics.sleep as { checklist?: { label: string; state: TriState }[] }).checklist = [
      { label: "Read a book", state: "yes" },
    ];
    delete (entry as { checklists?: unknown }).checklists;

    normalizeEntry(entry as Entry);

    expect(entry).toAnswerQuestion("Read a book", "yes");
    expect((entry.metrics.sleep as { checklist?: unknown }).checklist).toBeUndefined();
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
    expect(entry.location).toEqual({ name: "" });
    expect(entry.metrics.sleep.dreams).toBe("");
    expect(entry.metrics.sleep.lightsOff).toBe("");
  });
});
