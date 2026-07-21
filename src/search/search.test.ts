import { describe, it, expect } from "vitest";
import { searchEntries, filterByTags } from "./search";
import { entryOn } from "../../test/factories";

describe("searchEntries", () => {
  it("returns everything for an empty query", () => {
    const entries = [entryOn("2026-01-01"), entryOn("2026-01-02")];
    expect(searchEntries(entries, "")).toHaveLength(2);
  });

  it("requires every whitespace token to match (AND)", () => {
    const entries = [
      entryOn("2026-01-01", (e) => { e.body = "hiking in the mountains"; }),
      entryOn("2026-01-02", (e) => { e.body = "hiking by the sea"; }),
    ];
    expect(searchEntries(entries, "hiking mountains")).toHaveLength(1);
    expect(searchEntries(entries, "hiking desert")).toHaveLength(0);
  });

  it("searches across body, tags, location, and sleep fields", () => {
    const byTag = entryOn("2026-01-01", (e) => { e.tags = ["gratitude"]; });
    const byPlace = entryOn("2026-01-02", (e) => { e.location = { name: "Lisbon" }; });
    const byDream = entryOn("2026-01-03", (e) => { e.metrics.sleep.dreams = "flying over rooftops"; });
    const all = [byTag, byPlace, byDream];

    expect(searchEntries(all, "gratitude")).toEqual([byTag]);
    expect(searchEntries(all, "lisbon")).toEqual([byPlace]);
    expect(searchEntries(all, "rooftops")).toEqual([byDream]);
  });

  it("does not match checklist answers — only text the user wrote", () => {
    // Answering "yes" to "Screen-free before bed" must not make the entry a
    // hit for "bed"/"screen"; question words would light up nearly everything.
    const answered = entryOn("2026-01-04", (e) => {
      e.checklists.sleep.forEach((c) => (c.state = "yes"));
    });
    expect(searchEntries([answered], "bed")).toEqual([]);
    expect(searchEntries([answered], "read a book")).toEqual([]);
  });
});

describe("filterByTags", () => {
  it("returns everything when no tags are selected", () => {
    const entries = [entryOn("2026-01-01"), entryOn("2026-01-02")];
    expect(filterByTags(entries, [])).toHaveLength(2);
  });

  it("matches a tag from any category -- general, sleep, or health", () => {
    const byGeneral = entryOn("2026-01-01", (e) => { e.tags = ["work"]; });
    const bySleep = entryOn("2026-01-02", (e) => { e.metrics.sleep.tags = ["restless"]; });
    const byHealth = entryOn("2026-01-03", (e) => { e.metrics.health.tags = ["headache"]; });
    const all = [byGeneral, bySleep, byHealth];

    expect(filterByTags(all, ["work"])).toEqual([byGeneral]);
    expect(filterByTags(all, ["restless"])).toEqual([bySleep]);
    expect(filterByTags(all, ["headache"])).toEqual([byHealth]);
  });

  it("requires every selected tag to be present (AND), regardless of category", () => {
    const both = entryOn("2026-01-01", (e) => {
      e.tags = ["work"];
      e.metrics.sleep.tags = ["restless"];
    });
    const onlyWork = entryOn("2026-01-02", (e) => { e.tags = ["work"]; });
    const entries = [both, onlyWork];

    expect(filterByTags(entries, ["work", "restless"])).toEqual([both]);
    expect(filterByTags(entries, ["work"])).toEqual([both, onlyWork]);
  });

  it("composes with searchEntries (both narrow the same list)", () => {
    const match = entryOn("2026-01-01", (e) => {
      e.tags = ["work"];
      e.body = "shipped the release";
    });
    const wrongTag = entryOn("2026-01-02", (e) => {
      e.tags = ["gym"];
      e.body = "shipped the release";
    });
    const entries = [match, wrongTag];

    expect(filterByTags(searchEntries(entries, "shipped"), ["work"])).toEqual([match]);
  });
});
