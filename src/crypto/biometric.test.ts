// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  BiometricConfirmRequiredError,
  BiometricUnsupportedError,
  finishBiometricSetup,
  clearBiometricUnlock,
  enableBiometricUnlock,
  hasBiometricUnlock,
  unlockWithBiometric,
} from "./biometric";

// A fake platform passkey: PRF output is SHA-256(secret || salt), so the same
// salt always yields the same secret — as a real authenticator's does.
const SECRET = new TextEncoder().encode("authenticator-secret");
async function prf(salt: BufferSource): Promise<ArrayBuffer> {
  const s = new Uint8Array(salt as ArrayBuffer);
  return crypto.subtle.digest("SHA-256", new Uint8Array([...SECRET, ...s]));
}
function fakeCredential(ext: unknown) {
  return { rawId: new Uint8Array([1, 2, 3]).buffer, getClientExtensionResults: () => ext };
}
type PrfIn = { publicKey: { extensions: { prf: { eval: { first: BufferSource } } } } };

let prfOnCreate = true;
let prfSupported = true;
beforeEach(() => {
  localStorage.clear();
  prfOnCreate = true;
  prfSupported = true;
  Object.defineProperty(navigator, "credentials", {
    configurable: true,
    value: {
      create: vi.fn(async (opts: PrfIn) => {
        if (!prfSupported) return fakeCredential({ prf: { enabled: false } });
        const first = opts.publicKey.extensions.prf.eval.first;
        return fakeCredential({ prf: prfOnCreate ? { enabled: true, results: { first: await prf(first) } } : { enabled: true } });
      }),
      get: vi.fn(async (opts: PrfIn) =>
        fakeCredential({ prf: { results: { first: await prf(opts.publicKey.extensions.prf.eval.first) } } }),
      ),
    },
  });
});

async function masterKey() {
  return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
}
const raw = async (k: CryptoKey) => new Uint8Array(await crypto.subtle.exportKey("raw", k));

describe("biometric unlock", () => {
  it("round-trips the master key through the passkey's PRF secret", async () => {
    const key = await masterKey();
    await enableBiometricUnlock(key, "Journal");
    expect(hasBiometricUnlock()).toBe(true);
    expect(await raw(await unlockWithBiometric())).toEqual(await raw(key));
  });

  it("stores nothing that contains the raw key", async () => {
    const key = await masterKey();
    await enableBiometricUnlock(key, "Journal");
    const stored = Object.values(localStorage).join("");
    const b64 = btoa(String.fromCharCode(...(await raw(key))));
    expect(stored).not.toContain(b64);
  });

  it("falls back to a sign-in prompt when creation returns no PRF result", async () => {
    prfOnCreate = false;
    const key = await masterKey();
    await enableBiometricUnlock(key, "Journal");
    expect(navigator.credentials.get).toHaveBeenCalledOnce();
    expect(await raw(await unlockWithBiometric())).toEqual(await raw(key));
  });

  it("asks for a confirming tap when the follow-up prompt needs a user gesture", async () => {
    prfOnCreate = false;
    const get = vi.mocked(navigator.credentials.get);
    get.mockRejectedValueOnce(new DOMException("needs a gesture", "NotAllowedError"));
    const key = await masterKey();
    await expect(enableBiometricUnlock(key, "Journal")).rejects.toBeInstanceOf(BiometricConfirmRequiredError);
    expect(hasBiometricUnlock()).toBe(false);
    await finishBiometricSetup();
    expect(hasBiometricUnlock()).toBe(true);
    expect(await raw(await unlockWithBiometric())).toEqual(await raw(key));
  });

  it("refuses when the authenticator has no PRF support", async () => {
    prfSupported = false;
    await expect(enableBiometricUnlock(await masterKey(), "Journal")).rejects.toBeInstanceOf(BiometricUnsupportedError);
    expect(hasBiometricUnlock()).toBe(false);
  });

  it("is gone after clearing", async () => {
    await enableBiometricUnlock(await masterKey(), "Journal");
    clearBiometricUnlock();
    expect(hasBiometricUnlock()).toBe(false);
  });
});
