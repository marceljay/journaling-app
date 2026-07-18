import { deriveKey, encryptVault, newKdf, newSalt, type Argon2idParams } from "../src/crypto/envelope";
import { emptyVault, newEntry, type Entry, type Vault } from "../src/models/types";

/** Tiny Argon2id cost so crypto tests stay fast; round-trips read it from the envelope. */
export const FAST_ARGON2ID: Argon2idParams = { memoryKiB: 1024, passes: 1, parallelism: 1 };

export async function encryptedEnvelope(
  vault: Vault,
  password = "correct horse battery",
  params = FAST_ARGON2ID,
) {
  const salt = newSalt();
  const key = await deriveKey(password, salt, params);
  return encryptVault(vault, key, newKdf(salt, params));
}

export function vaultWith(...entries: Entry[]): Vault {
  const v = emptyVault();
  v.entries = entries;
  return v;
}

export function entryOn(date: string, patch?: (e: Entry) => void): Entry {
  const e = newEntry(date);
  patch?.(e);
  return e;
}
