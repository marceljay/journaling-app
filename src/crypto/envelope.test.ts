import { describe, it, expect } from "vitest";
import { decryptWithKey, decryptVault, deriveKey, encryptVault, newKdf, newSalt, WrongPasswordError } from "./envelope";
import { encryptedEnvelope, entryOn, FAST_ARGON2ID, vaultWith } from "../../test/factories";
import { bytesToBase64, utf8ToBytes } from "./base64";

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

  it("records the Argon2id params in the envelope", async () => {
    const env = await encryptedEnvelope(diary(), "pw", { memoryKiB: 2048, passes: 2, parallelism: 1 });
    expect(env.kdf).toMatchObject({ name: "Argon2id", memoryKiB: 2048, passes: 2, parallelism: 1 });
  });

  it("produces a plaintext envelope when no key is given", async () => {
    const env = await encryptVault(diary(), null);
    expect(env).not.toBeEncrypted();
    expect(env.payload).toContain("Dear diary");
  });
});

describe("legacy PBKDF2 envelopes (pre-Argon2id)", () => {
  /** Encrypt the way the old code did: PBKDF2-derived key + PBKDF2 kdf block. */
  async function legacyEnvelope(password: string, iterations = 1000) {
    const salt = newSalt();
    const baseKey = await crypto.subtle.importKey("raw", utf8ToBytes(password), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey(
      { name: "PBKDF2", hash: "SHA-256", salt, iterations },
      baseKey,
      { name: "AES-GCM", length: 256 },
      true,
      ["encrypt", "decrypt"],
    );
    return encryptVault(diary(), key, {
      name: "PBKDF2",
      hash: "SHA-256",
      iterations,
      salt: bytesToBase64(salt),
    });
  }

  it("still decrypts with the declared PBKDF2 params", async () => {
    const env = await legacyEnvelope("old password");
    const { vault, kdf } = await decryptVault(env, "old password");
    expect(vault.entries[0].body).toBe("Dear diary, today was good.");
    expect(kdf.name).toBe("PBKDF2");
  });

  it("rejects the wrong password", async () => {
    const env = await legacyEnvelope("old password");
    await expect(env).toRejectPassword("nope");
  });
});

describe("decryptWithKey (already-derived key path)", () => {
  it("round-trips a vault with the derived key", async () => {
    const salt = newSalt();
    const key = await deriveKey("pw", salt, FAST_ARGON2ID);
    const env = await encryptVault(diary(), key, newKdf(salt, FAST_ARGON2ID));
    const vault = await decryptWithKey(env, key);
    expect(vault.entries[0].body).toBe("Dear diary, today was good.");
  });

  it("throws WrongPasswordError for a key that isn't the one used to encrypt", async () => {
    const env = await encryptVault(diary(), await deriveKey("pw", newSalt(), FAST_ARGON2ID), newKdf(newSalt(), FAST_ARGON2ID));
    const wrongKey = await deriveKey("pw", newSalt(), FAST_ARGON2ID);
    await expect(decryptWithKey(env, wrongKey)).rejects.toBeInstanceOf(WrongPasswordError);
  });

  it("reads a plaintext envelope without touching the key", async () => {
    const env = await encryptVault(diary(), null);
    const wrongKey = await deriveKey("pw", newSalt(), FAST_ARGON2ID);
    const vault = await decryptWithKey(env, wrongKey);
    expect(vault.entries[0].body).toBe("Dear diary, today was good.");
  });
});
