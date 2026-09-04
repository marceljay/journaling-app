import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Source-text guard for the test conventions in
 * _planning/plans/2026-09-04-form-control-layer.md (step 5). Cheaper than an
 * ESLint setup for two rules, and it runs with everything else.
 *
 * 1. No `data-testid` anywhere in `src`. Tests find controls by role and
 *    accessible name, so a missing label fails a test instead of shipping.
 * 2. Every component test under `src/components` uses at least one
 *    accessible query and no `[data-…]` selector of its own. (Bits UI's
 *    `data-segment` on date segments is the library's attribute and is
 *    allowed.) View tests are not held to this yet — see STATUS.md.
 */
const SRC = fileURLToPath(new URL(".", import.meta.url));

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const SELF = fileURLToPath(import.meta.url);
const files = walk(SRC).filter((f) => f !== SELF); // this file names the forbidden strings
const componentTests = files.filter((f) => f.includes("/components/") && f.endsWith(".test.ts"));

const ACCESSIBLE_QUERY = /\b(get|query|find)(All)?By(Role|LabelText)\(/;
const OWN_DATA_SELECTOR = /querySelector(All)?\(\s*[`'"][^`'"]*\[data-(?!segment\b)/;

describe("test conventions", () => {
  it("nothing in src uses data-testid", () => {
    const offenders = files.filter((f) => readFileSync(f, "utf8").includes("data-testid"));
    expect(offenders).toEqual([]);
  });

  it("every component test queries by role or label", () => {
    expect(componentTests.length).toBeGreaterThan(0);
    const offenders = componentTests.filter((f) => !ACCESSIBLE_QUERY.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });

  it("no component test selects by a data attribute of its own", () => {
    const offenders = componentTests.filter((f) => OWN_DATA_SELECTOR.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });
});
