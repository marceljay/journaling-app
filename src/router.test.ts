import { describe, it, expect } from "vitest";
import { parseRoute, entryHash } from "./router";

describe("parseRoute", () => {
  it("defaults an empty hash to the list", () => {
    expect(parseRoute("")).toEqual({ name: "list" });
    expect(parseRoute("#/")).toEqual({ name: "list" });
  });

  it("routes #/new to a blank editor", () => {
    expect(parseRoute("#/new")).toEqual({ name: "editor", entryId: null });
  });

  it("routes #/new/:day to a new entry on that day", () => {
    expect(parseRoute("#/new/2026-11-20")).toEqual({ name: "editor", entryId: null, day: "2026-11-20" });
  });

  it("ignores a malformed #/new day", () => {
    expect(parseRoute("#/new/yesterday")).toEqual({ name: "editor", entryId: null });
  });

  it("routes #/entry/:id to the editor for that entry", () => {
    expect(parseRoute("#/entry/abc-123")).toEqual({ name: "editor", entryId: "abc-123" });
  });

  it("falls back to the list for #/entry with no id", () => {
    expect(parseRoute("#/entry")).toEqual({ name: "list" });
  });

  it("routes settings and stats", () => {
    expect(parseRoute("#/settings")).toEqual({ name: "settings" });
    expect(parseRoute("#/stats")).toEqual({ name: "stats" });
  });

  it("falls back to the list for unknown routes", () => {
    expect(parseRoute("#/nonsense")).toEqual({ name: "list" });
  });

  it("entryHash builds the entry route", () => {
    expect(entryHash("x1")).toBe("#/entry/x1");
  });
});
