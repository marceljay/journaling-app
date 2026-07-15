import type { Envelope, Vault } from "../models/types";
import {
  base64ToBytes,
  bytesToBase64,
  bytesToUtf8,
  utf8ToBytes,
} from "./base64";

export const PBKDF2_ITERATIONS = 600_000;

export class WrongPasswordError extends Error {
  constructor() {
    super("Incorrect password.");
    this.name = "WrongPasswordError";
  }
}

function randomBytes(len: number): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(len));
}

/** Derive an AES-GCM key from a password via PBKDF2-HMAC-SHA256. */
export async function deriveKey(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations = PBKDF2_ITERATIONS,
): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    "raw",
    utf8ToBytes(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    baseKey,
    { name: "AES-GCM", length: 256 },
    true, // extractable: needed so the master key can be PIN-wrapped for the session
    ["encrypt", "decrypt"],
  );
}

/** Encrypt a vault into an envelope. Pass key=null to produce a plaintext envelope. */
export async function encryptVault(
  vault: Vault,
  key: CryptoKey | null,
  meta?: { salt: Uint8Array<ArrayBuffer>; iterations: number },
): Promise<Envelope> {
  const json = JSON.stringify(vault);
  // The name and schemaVersion ride in plaintext (even on encrypted envelopes):
  // the lock screen and import prompts can say which journal this is, and a
  // schema conflict is diagnosable, before/without decrypting.
  const name = vault.settings.name?.trim();
  const schemaVersion = vault.schemaVersion;
  if (!key) {
    return {
      format: "journal-vault",
      version: 1,
      schemaVersion,
      ...(name ? { name } : {}),
      encrypted: false,
      payload: json,
    };
  }
  if (!meta) throw new Error("encryptVault: meta (salt, iterations) required when encrypting");
  const iv = randomBytes(12);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, utf8ToBytes(json)),
  );
  return {
    format: "journal-vault",
    version: 1,
    schemaVersion,
    ...(name ? { name } : {}),
    encrypted: true,
    kdf: {
      name: "PBKDF2",
      hash: "SHA-256",
      iterations: meta.iterations,
      salt: bytesToBase64(meta.salt),
    },
    cipher: { name: "AES-GCM", iv: bytesToBase64(iv) },
    payload: bytesToBase64(ciphertext),
  };
}

/** Decrypt an envelope's payload into a Vault using an already-derived key. */
export async function decryptWithKey(
  envelope: Envelope,
  key: CryptoKey,
): Promise<Vault> {
  if (!envelope.encrypted) return JSON.parse(envelope.payload) as Vault;
  if (!envelope.cipher) throw new Error("Encrypted envelope missing cipher metadata");
  const iv = base64ToBytes(envelope.cipher.iv);
  let plaintext: ArrayBuffer;
  try {
    plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      base64ToBytes(envelope.payload),
    );
  } catch {
    // AES-GCM auth-tag failure == wrong key/password (or tampering).
    throw new WrongPasswordError();
  }
  return JSON.parse(bytesToUtf8(new Uint8Array(plaintext))) as Vault;
}

/** Derive a key from the envelope's stored KDF params + password, then decrypt. */
export async function decryptVault(
  envelope: Envelope,
  password: string,
): Promise<{ vault: Vault; key: CryptoKey; salt: Uint8Array<ArrayBuffer>; iterations: number }> {
  if (!envelope.encrypted) {
    throw new Error("decryptVault called on a plaintext envelope");
  }
  if (!envelope.kdf) throw new Error("Encrypted envelope missing KDF metadata");
  const salt = base64ToBytes(envelope.kdf.salt);
  const iterations = envelope.kdf.iterations;
  const key = await deriveKey(password, salt, iterations);
  const vault = await decryptWithKey(envelope, key);
  return { vault, key, salt, iterations };
}

export function newSalt(): Uint8Array<ArrayBuffer> {
  return randomBytes(16);
}
