import { expect } from "vitest";
import { decryptVault, WrongPasswordError } from "../src/crypto/envelope";
import { DEFAULT_SLEEP_CHECKLIST, type Entry, type Envelope, type TriState } from "../src/models/types";

interface Result {
  pass: boolean;
  message: () => string;
}

function sleepLabels(entry: Entry): string[] {
  return (entry?.metrics?.sleep?.checklist ?? []).map((c) => c.label);
}

expect.extend({
  toBeEncrypted(received: Envelope): Result {
    const pass =
      !!received &&
      received.encrypted === true &&
      typeof received.payload === "string" &&
      !!received.kdf &&
      !!received.cipher;
    return {
      pass,
      message: () =>
        pass
          ? `expected envelope NOT to be encrypted, but it is (kdf=${received.kdf?.name}, cipher=${received.cipher?.name})`
          : `expected envelope to be encrypted with kdf+cipher, but got encrypted=${received?.encrypted}`,
    };
  },

  toHidePlaintext(received: Envelope, secret: string): Result {
    const serialized = JSON.stringify(received);
    const pass = !serialized.includes(secret);
    return {
      pass,
      message: () =>
        pass
          ? `expected the envelope to contain "${secret}", but it did not`
          : `expected the encrypted envelope to hide "${secret}", but it appears in plaintext`,
    };
  },

  async toDecryptWith(received: Envelope, password: string): Promise<Result> {
    try {
      await decryptVault(received, password);
      return { pass: true, message: () => `expected envelope NOT to decrypt with "${password}", but it did` };
    } catch (e) {
      return {
        pass: false,
        message: () =>
          `expected envelope to decrypt with "${password}", but it threw ${(e as Error).name}: ${(e as Error).message}`,
      };
    }
  },

  async toRejectPassword(received: Envelope, password: string): Promise<Result> {
    try {
      await decryptVault(received, password);
      return { pass: false, message: () => `expected password "${password}" to be rejected, but it decrypted the vault` };
    } catch (e) {
      const pass = e instanceof WrongPasswordError;
      return {
        pass,
        message: () =>
          pass
            ? `expected password "${password}" to be accepted, but it was rejected`
            : `expected a WrongPasswordError for "${password}", but got ${(e as Error).name}`,
      };
    }
  },

  toAskSleepQuestion(received: Entry, label: string): Result {
    const labels = sleepLabels(received);
    const pass = labels.includes(label);
    return {
      pass,
      message: () =>
        pass
          ? `expected the entry NOT to ask "${label}", but it does`
          : `expected the entry to ask sleep question "${label}".\n  Questions present: ${labels.join(", ") || "(none)"}`,
    };
  },

  toAnswerQuestion(received: Entry, label: string, state: TriState): Result {
    const item = received?.metrics?.sleep?.checklist?.find((c) => c.label === label);
    const pass = !!item && item.state === state;
    return {
      pass,
      message: () =>
        pass
          ? `expected "${label}" NOT to be answered "${state}", but it was`
          : `expected "${label}" to be answered "${state}", but it was "${item ? item.state : "absent"}"`,
    };
  },

  toHaveNoStaleSleepQuestions(received: Entry): Result {
    const allowed = new Set<string>(DEFAULT_SLEEP_CHECKLIST);
    const stale = sleepLabels(received).filter((l) => !allowed.has(l));
    const pass = stale.length === 0;
    return {
      pass,
      message: () =>
        pass
          ? `expected the entry to have stale sleep questions, but every question is current`
          : `expected no stale sleep questions, but found: ${stale.join(", ")}`,
    };
  },

  toBeAround(received: number, expected: number, epsilon = 1e-3): Result {
    const diff = Math.abs(received - expected);
    const pass = diff <= epsilon;
    return {
      pass,
      message: () =>
        pass
          ? `expected ${received} NOT to be around ${expected} (±${epsilon})`
          : `expected ${received} to be around ${expected} (±${epsilon}), off by ${diff}`,
    };
  },

  toBePositiveCorrelation(received: number | { r: number }): Result {
    const r = typeof received === "number" ? received : received?.r;
    const pass = r > 0;
    return {
      pass,
      message: () =>
        pass
          ? `expected r=${r} NOT to be a positive correlation`
          : `expected a positive correlation (r > 0), but r=${r}`,
    };
  },

  toBeNegativeCorrelation(received: number | { r: number }): Result {
    const r = typeof received === "number" ? received : received?.r;
    const pass = r < 0;
    return {
      pass,
      message: () =>
        pass
          ? `expected r=${r} NOT to be a negative correlation`
          : `expected a negative correlation (r < 0), but r=${r}`,
    };
  },
});

interface CustomMatchers<R = unknown> {
  toBeEncrypted(): R;
  toHidePlaintext(secret: string): R;
  toDecryptWith(password: string): Promise<R>;
  toRejectPassword(password: string): Promise<R>;
  toAskSleepQuestion(label: string): R;
  toAnswerQuestion(label: string, state: TriState): R;
  toHaveNoStaleSleepQuestions(): R;
  toBeAround(expected: number, epsilon?: number): R;
  toBePositiveCorrelation(): R;
  toBeNegativeCorrelation(): R;
}

declare module "vitest" {
  /* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-empty-object-type */
  interface Assertion<T = any> extends CustomMatchers<T> {}
  interface AsymmetricMatchersContaining extends CustomMatchers {}
}
