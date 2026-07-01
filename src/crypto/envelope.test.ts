import { describe, it, expect } from "vitest";
import { encryptVault } from "./envelope";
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
