import { describe, it, expect } from "vitest";
import { bodyPreview } from "./preview";

describe("bodyPreview", () => {
  it("drops Markdown marks and collapses whitespace", () => {
    expect(bodyPreview("# Morning\n\n- **Slept** well\n- read [a book](https://x.y)\n\n> calm")).toBe(
      "Morning Slept well read a book calm",
    );
  });

  it("cuts long text at a word boundary with an ellipsis", () => {
    const body = "word ".repeat(100);
    const out = bodyPreview(body, 32);
    expect(out).toBe("word word word word word word…");
    expect(out.length).toBeLessThanOrEqual(33);
  });

  it("keeps short text whole", () => {
    expect(bodyPreview("Just a line.")).toBe("Just a line.");
  });
});
