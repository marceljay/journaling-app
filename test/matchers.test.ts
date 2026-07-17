import { describe, it, expect } from "vitest";
import { encryptedEnvelope, entryOn, vaultWith } from "./factories";
import { computeCorrelations } from "../src/stats/correlations";

describe("crypto matchers", () => {
  it("toBeEncrypted distinguishes encrypted from plaintext envelopes", async () => {
    const env = await encryptedEnvelope(vaultWith());
    expect(env).toBeEncrypted();
    expect({ format: "journal-vault", version: 1, encrypted: false, payload: "{}" }).not.toBeEncrypted();
  });

  it("toHidePlaintext checks the secret never appears in the envelope", async () => {
    const env = await encryptedEnvelope(vaultWith(entryOn("2026-01-01", (e) => { e.body = "my secret diary"; })));
    expect(env).toHidePlaintext("my secret diary");
    expect(env).not.toHidePlaintext("journal-vault"); // the format tag is visible
  });

  it("toDecryptWith accepts the right password", async () => {
    const env = await encryptedEnvelope(vaultWith(), "hunter2");
    await expect(env).toDecryptWith("hunter2");
  });

  it("toRejectPassword flags the wrong password", async () => {
    const env = await encryptedEnvelope(vaultWith(), "hunter2");
    await expect(env).toRejectPassword("wrong");
  });
});

describe("entry / checklist matchers", () => {
  it("toAskSleepQuestion checks a question is present", () => {
    const entry = entryOn("2026-01-01");
    expect(entry).toAskSleepQuestion("Read a book");
    expect(entry).not.toAskSleepQuestion("Nonexistent question");
  });

  it("toAnswerQuestion checks the recorded answer", () => {
    const entry = entryOn("2026-01-01", (e) => {
      const q = e.checklists.sleep.find((c) => c.label === "Read a book")!;
      q.state = "yes";
    });
    expect(entry).toAnswerQuestion("Read a book", "yes");
    expect(entry).not.toAnswerQuestion("Read a book", "no");
  });

  it("toHaveNoStaleSleepQuestions rejects labels outside the defaults", () => {
    const clean = entryOn("2026-01-01");
    expect(clean).toHaveNoStaleSleepQuestions();

    const stale = entryOn("2026-01-01", (e) => {
      e.checklists.sleep.push({ id: "ancient-question", label: "Ancient question", state: "no" });
    });
    expect(stale).not.toHaveNoStaleSleepQuestions();
  });
});

describe("numeric / correlation matchers", () => {
  it("toBeAround compares within a tolerance", () => {
    expect(7.0001).toBeAround(7);
    expect(7.5).not.toBeAround(7);
  });

  it("toBePositiveCorrelation / toBeNegativeCorrelation read the sign", () => {
    // Build data where "Read a book" clearly goes with higher sleep. One
    // entry per journal day — same-day entries share their sleep block, so
    // the Sleep metric counts one pair per day.
    const entries = [];
    const day = (i: number) => new Date(Date.UTC(2026, 0, 1) + i * 86400000).toISOString().slice(0, 10);
    for (let i = 0; i < 15; i++) {
      entries.push(entryOn(day(2 * i), (e) => {
        e.metrics.sleep.score = 8;
        e.checklists.sleep.find((c) => c.label === "Read a book")!.state = "yes";
      }));
      entries.push(entryOn(day(2 * i + 1), (e) => {
        e.metrics.sleep.score = 3;
        e.checklists.sleep.find((c) => c.label === "Read a book")!.state = "no";
      }));
    }
    const { results } = computeCorrelations(entries);
    const readVsSleep = results.find((c) => c.question === "Read a book" && c.metric === "Sleep")!;
    expect(readVsSleep).toBePositiveCorrelation();
    expect(readVsSleep).not.toBeNegativeCorrelation();
  });
});
