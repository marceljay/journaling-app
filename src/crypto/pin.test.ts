import { describe, it, expect, beforeEach } from "vitest";
import {
  setSessionPin,
  unlockWithPin,
  hasSessionPin,
  clearSessionPin,
  pinAttemptsLeft,
  MAX_PIN_ATTEMPTS,
  PinLockedOutError,
  WrongPinError,
} from "./pin";
import { decryptWithKey, deriveKey, encryptVault, newKdf, newSalt } from "./envelope";
import { FAST_ARGON2ID } from "../../test/factories";
import { emptyVault, type Vault } from "../models/types";

// pin.ts talks to sessionStorage; the vitest env is "node", which has none.
// Back it with a minimal in-memory Storage for the duration of each test.
class MemoryStorage {
  private m = new Map<string, string>();
  getItem(k: string): string | null {
    return this.m.has(k) ? this.m.get(k)! : null;
  }
  setItem(k: string, v: string): void {
    this.m.set(k, String(v));
  }
  removeItem(k: string): void {
    this.m.delete(k);
  }
  clear(): void {
    this.m.clear();
  }
}

/** A master key + an envelope only that exact key can decrypt. */
async function keyAndVault(): Promise<{ key: CryptoKey; vault: Vault; envelope: Awaited<ReturnType<typeof encryptVault>> }> {
  const salt = newSalt();
  const key = await deriveKey("master password", salt, FAST_ARGON2ID);
  const vault = emptyVault();
  vault.entries = [];
  const envelope = await encryptVault(vault, key, newKdf(salt, FAST_ARGON2ID));
  return { key, vault, envelope };
}

beforeEach(() => {
  globalThis.sessionStorage = new MemoryStorage() as unknown as Storage;
});

describe("session PIN quick-unlock", () => {
  it("unwraps the exact master key set with the PIN", async () => {
    const { key, envelope } = await keyAndVault();
    await setSessionPin(key, "1234");

    const unlocked = await unlockWithPin("1234");
    // Proof it's the same key: it decrypts an envelope produced by the original.
    await expect(decryptWithKey(envelope, unlocked)).resolves.toBeTruthy();
  });

  it("reports and clears session presence", async () => {
    const { key } = await keyAndVault();
    expect(hasSessionPin()).toBe(false);
    await setSessionPin(key, "1234");
    expect(hasSessionPin()).toBe(true);
    expect(pinAttemptsLeft()).toBe(MAX_PIN_ATTEMPTS);
    clearSessionPin();
    expect(hasSessionPin()).toBe(false);
    expect(pinAttemptsLeft()).toBe(0);
  });

  it("rejects a wrong PIN and decrements the attempt counter", async () => {
    const { key } = await keyAndVault();
    await setSessionPin(key, "1234");

    await expect(unlockWithPin("0000")).rejects.toBeInstanceOf(WrongPinError);
    expect(pinAttemptsLeft()).toBe(MAX_PIN_ATTEMPTS - 1);
    // Session survives so the user can retry.
    expect(hasSessionPin()).toBe(true);
  });

  it("surfaces the remaining attempts on the WrongPinError", async () => {
    const { key } = await keyAndVault();
    await setSessionPin(key, "1234");

    await expect(unlockWithPin("0000")).rejects.toMatchObject({
      attemptsLeft: MAX_PIN_ATTEMPTS - 1,
    });
  });

  it("locks out and wipes the wrap after MAX_PIN_ATTEMPTS wrong tries", async () => {
    const { key } = await keyAndVault();
    await setSessionPin(key, "1234");

    for (let i = 1; i < MAX_PIN_ATTEMPTS; i++) {
      await expect(unlockWithPin("0000")).rejects.toBeInstanceOf(WrongPinError);
    }
    // The final wrong attempt exhausts the budget: lockout, not WrongPin.
    await expect(unlockWithPin("0000")).rejects.toBeInstanceOf(PinLockedOutError);
    // The wrapped key is gone — a cold start must fall back to the password.
    expect(hasSessionPin()).toBe(false);
    expect(pinAttemptsLeft()).toBe(0);
  });

  it("still unlocks with the correct PIN after some wrong tries", async () => {
    const { key, envelope } = await keyAndVault();
    await setSessionPin(key, "1234");

    await expect(unlockWithPin("0000")).rejects.toBeInstanceOf(WrongPinError);
    const unlocked = await unlockWithPin("1234");
    await expect(decryptWithKey(envelope, unlocked)).resolves.toBeTruthy();
  });

  it("throws PinLockedOutError when there is no session wrap", async () => {
    await expect(unlockWithPin("1234")).rejects.toBeInstanceOf(PinLockedOutError);
  });
});
