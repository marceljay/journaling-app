import { describe, it, expect } from "vitest";
import { decryptWithKey, deriveKey, encryptVault, newSalt, WrongPasswordError } from "./envelope";
import { encryptedEnvelope, entryOn, vaultWith } from "../../test/factories";

const diary = () => vaultWith(entryOn("2026-01-01", (e) => { e.body = "Dear diary, today was good."; }));

describe("envelope encryption", () => {
  it("round-trips a vault with the correct password", async () => {
    const env = await encryptedEnvelope(diary(), "hunter2");
    await expect(env).toDecryptWith("hunter2");
  });

  it("rejects the wrong password", async () => {
    const env = await encryptedEnvelope(diary(), "hunter2");
    await expect(env).toRejectPassword("nope");
  });

  it("hides entry text inside the ciphertext", async () => {
    const env = await encryptedEnvelope(diary());
    expect(env).toBeEncrypted();
    expect(env).toHidePlaintext("Dear diary, today was good.");
  });

  it("records the KDF iteration count in the envelope", async () => {
    const env = await encryptedEnvelope(diary(), "pw", 1234);
    expect(env.kdf?.iterations).toBe(1234);
  });

  it("produces a plaintext envelope when no key is given", async () => {
    const env = await encryptVault(diary(), null);
    expect(env).not.toBeEncrypted();
    expect(env.payload).toContain("Dear diary");
  });
});

describe("decryptWithKey (already-derived key path)", () => {
  it("round-trips a vault with the derived key", async () => {
    const salt = newSalt();
    const key = await deriveKey("pw", salt, 1000);
    const env = await encryptVault(diary(), key, { salt, iterations: 1000 });
    const vault = await decryptWithKey(env, key);
    expect(vault.entries[0].body).toBe("Dear diary, today was good.");
  });

  it("throws WrongPasswordError for a key that isn't the one used to encrypt", async () => {
    const env = await encryptVault(diary(), await deriveKey("pw", newSalt(), 1000), {
      salt: newSalt(),
      iterations: 1000,
    });
    const wrongKey = await deriveKey("pw", newSalt(), 1000);
    await expect(decryptWithKey(env, wrongKey)).rejects.toBeInstanceOf(WrongPasswordError);
  });

  it("reads a plaintext envelope without touching the key", async () => {
    const env = await encryptVault(diary(), null);
    const wrongKey = await deriveKey("pw", newSalt(), 1000);
    const vault = await decryptWithKey(env, wrongKey);
    expect(vault.entries[0].body).toBe("Dear diary, today was good.");
  });
});
