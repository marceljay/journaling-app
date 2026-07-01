import { deriveKey, encryptVault, newSalt } from "../src/crypto/envelope";
import { emptyVault, newEntry, type Entry, type Vault } from "../src/models/types";

/** Low PBKDF2 count so crypto tests stay fast; round-trips read it from the envelope. */
export const FAST_ITERATIONS = 1000;

export async function encryptedEnvelope(
  vault: Vault,
  password = "correct horse battery",
  iterations = FAST_ITERATIONS,
) {
  const salt = newSalt();
  const key = await deriveKey(password, salt, iterations);
  return encryptVault(vault, key, { salt, iterations });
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
