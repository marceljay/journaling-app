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
  forgetTag,
  getHiddenSuggestions,
  getVault,
  hideSuggestion,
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

  it("keeps never-used vocabulary (imports) reachable from the general field only", () => {
    getVault().tags.push("imported");
    expect(knownTags()).toContain("imported");
    expect(knownTags("sleep")).not.toContain("imported");
    expect(knownTags("health")).not.toContain("imported");
  });

  it("forgetTag drops a tag from the vocabulary and all suggestion lists", async () => {
    getVault().tags.push("imported");
    await forgetTag("melatonin"); // used in sleep
    await forgetTag("imported"); // never used
    expect(getVault().tags).not.toContain("melatonin");
    expect(knownTags("sleep")).toEqual([]);
    expect(knownTags()).not.toContain("imported");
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

describe("hideSuggestion: dismissing a curated (built-in) suggestion for good", () => {
  beforeEach(async () => {
    stored = undefined;
    lock();
    await createVault(null);
  });

  it("is empty until a suggestion is hidden", () => {
    expect(getHiddenSuggestions()).toEqual([]);
  });

  it("persists across the vault, and is idempotent", async () => {
    await hideSuggestion("restless");
    expect(getHiddenSuggestions()).toEqual(["restless"]);
    await hideSuggestion("restless"); // no duplicate
    expect(getHiddenSuggestions()).toEqual(["restless"]);
  });

  it("does not touch the vocabulary (vault.tags) -- curated suggestions aren't vocabulary", async () => {
    await hideSuggestion("restless");
    expect(getVault().tags).not.toContain("restless");
  });
});
