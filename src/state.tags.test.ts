// In-memory persistence so the REAL state.ts runs; we only stub the
// IndexedDB edge (same pattern as Editor.realstate.test.ts).
let stored: unknown;
vi.mock("./db/idb", () => ({
  loadEnvelope: async () => stored,
  saveEnvelope: async (e: unknown) => { stored = e; },
  clearEnvelope: async () => { stored = undefined; },
}));

import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  createVault,
  getHiddenSuggestions,
  getVault,
  hideTag,
  knownTags,
  upsertEntry,
  usedTags,
  lock,
} from "./state";
import { newEntry } from "./models/types";

describe("knownTags per-category scoping", () => {
  beforeEach(async () => {
    stored = undefined;
    lock();
    await createVault(null);
    const e = newEntry("2026-07-01", "09:00");
    e.tags.push("work");
    e.metrics.sleep.tags.push("melatonin");
    e.metrics.health.tags.push("headache");
    upsertEntry(e);
  });

  it("scopes quick-picks to the category the tag was used in", () => {
    expect(knownTags("sleep")).toEqual(["melatonin"]);
    expect(knownTags("health")).toEqual(["headache"]);
    expect(knownTags()).toEqual(["work"]);
  });

  it("never offers tags no entry uses, e.g. an imported vocabulary", () => {
    getVault().tags.push("imported");
    expect(knownTags()).not.toContain("imported");
    expect(knownTags("sleep")).not.toContain("imported");
    expect(knownTags("health")).not.toContain("imported");
  });

  it("hideTag drops a tag from every suggestion list", async () => {
    await hideTag("melatonin"); // used in sleep
    expect(knownTags("sleep")).toEqual([]);
  });

  it("stops offering a tag once no entry carries it any more", () => {
    // Autosave persists a draft the moment a tag is typed, so a tag that was
    // typed and then deleted again must not linger as a suggestion.
    const e = newEntry("2026-07-02", "09:00");
    e.tags.push("typpo");
    upsertEntry(e);
    expect(knownTags()).toContain("typpo");

    e.tags.length = 0;
    upsertEntry(e);
    expect(knownTags()).not.toContain("typpo");
  });

  it("keeps a dismissal stuck when an entry still carrying the tag is re-saved", async () => {
    await hideTag("work");
    expect(knownTags()).not.toContain("work");

    // Re-saving an untouched old entry (any edit autosaves) must not resurrect
    // it. The Editor saves a structuredClone of the entry, so clone here too --
    // passing the stored object back by reference would pass trivially.
    const old = structuredClone(getVault().entries.find((e) => e.tags.includes("work"))!);
    upsertEntry(old);
    expect(knownTags()).not.toContain("work");
  });

  it("un-dismisses a tag the user deliberately uses again", async () => {
    await hideTag("work");
    expect(knownTags()).not.toContain("work");

    const e = newEntry("2026-07-03", "09:00");
    e.tags.push("work");
    upsertEntry(e);
    expect(knownTags()).toContain("work");
    expect(getHiddenSuggestions()).not.toContain("work");
  });

  it("ranks within a scope by use count in that scope", () => {
    const e2 = newEntry("2026-07-02", "09:00");
    e2.metrics.sleep.tags.push("earplugs");
    upsertEntry(e2);
    const e3 = newEntry("2026-07-03", "09:00");
    e3.metrics.sleep.tags.push("earplugs");
    upsertEntry(e3);
    expect(knownTags("sleep")).toEqual(["earplugs", "melatonin"]);
  });
});

describe("usedTags: the combined pool for filtering entries by tag", () => {
  beforeEach(async () => {
    stored = undefined;
    lock();
    await createVault(null);
  });

  it("includes tags from every category, deduped", () => {
    const e = newEntry("2026-07-01", "09:00");
    e.tags.push("work");
    e.metrics.sleep.tags.push("melatonin");
    e.metrics.health.tags.push("headache");
    upsertEntry(e);
    expect(new Set(usedTags())).toEqual(new Set(["work", "melatonin", "headache"]));
  });

  it("excludes never-used vocabulary (e.g. imports) -- only tags actually on an entry", () => {
    const e = newEntry("2026-07-01", "09:00");
    e.tags.push("work");
    upsertEntry(e);
    getVault().tags.push("imported");
    expect(usedTags()).not.toContain("imported");
  });

  it("ranks by total use count across all categories, ties alphabetical", () => {
    const e1 = newEntry("2026-07-01", "09:00");
    e1.tags.push("work");
    upsertEntry(e1);
    const e2 = newEntry("2026-07-02", "09:00");
    e2.metrics.sleep.tags.push("work");
    upsertEntry(e2);
    const e3 = newEntry("2026-07-03", "09:00");
    e3.tags.push("gym");
    upsertEntry(e3);
    expect(usedTags()).toEqual(["work", "gym"]);
  });
});

describe("hideTag: dismissing a quick-pick suggestion for good", () => {
  beforeEach(async () => {
    stored = undefined;
    lock();
    await createVault(null);
  });

  it("is empty until a tag is hidden", () => {
    expect(getHiddenSuggestions()).toEqual([]);
  });

  it("persists across the vault, and is idempotent", async () => {
    await hideTag("restless");
    expect(getHiddenSuggestions()).toEqual(["restless"]);
    await hideTag("restless"); // no duplicate
    expect(getHiddenSuggestions()).toEqual(["restless"]);
  });

  it("leaves entries alone -- dismissing only suppresses the suggestion", async () => {
    const e = newEntry("2026-07-01", "09:00");
    e.metrics.sleep.tags.push("restless");
    upsertEntry(e);
    await hideTag("restless");
    expect(getVault().entries[0].metrics.sleep.tags).toContain("restless");
  });
});
