import type { Envelope, EnvelopeKdf, Vault } from "../models/types";
import {
  base64ToBytes,
  bytesToBase64,
  bytesToUtf8,
  utf8ToBytes,
} from "./base64";

export interface Argon2idParams {
  memoryKiB: number;
  passes: number;
  parallelism: number;
}

/**
 * Memory-hard enough to blunt GPU cracking of a leaked export, while staying
 * well under a second on a modern phone (WASM). RFC 9106's second recommended
 * profile (64 MiB, t=3, p=1).
 */
export const ARGON2ID_PARAMS: Argon2idParams = {
  memoryKiB: 64 * 1024,
  passes: 3,
  parallelism: 1,
};

export class WrongPasswordError extends Error {
  constructor() {
    super("Incorrect password.");
    this.name = "WrongPasswordError";
  }
}

function randomBytes(len: number): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(len));
}

/** Wrap raw key bytes as an AES-GCM CryptoKey.
 *  Extractable: the master key gets PIN-wrapped for the session. */
function importAesKey(raw: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", raw, "AES-GCM", true, ["encrypt", "decrypt"]);
}

/** Derive an AES-GCM key from a password via Argon2id (the current KDF). */
export async function deriveKey(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  params: Argon2idParams = ARGON2ID_PARAMS,
): Promise<CryptoKey> {
  // Loaded on first use: the WASM build is only needed at password unlock
  // and password set/change, so it stays out of the initial bundle.
  const { argon2id } = await import("hash-wasm");
  const raw = await argon2id({
    password,
    salt,
    memorySize: params.memoryKiB,
    iterations: params.passes,
    parallelism: params.parallelism,
    hashLength: 32,
    outputType: "binary",
  });
  return importAesKey(raw as Uint8Array<ArrayBuffer>);
}

/** Legacy read path: PBKDF2-HMAC-SHA256, what pre-Argon2id envelopes used. */
async function derivePbkdf2Key(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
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
    true,
    ["encrypt", "decrypt"],
  );
}

/** The kdf block a freshly (re-)encrypted envelope should carry. */
export function newKdf(
  salt: Uint8Array<ArrayBuffer>,
  params: Argon2idParams = ARGON2ID_PARAMS,
): EnvelopeKdf {
  return { name: "Argon2id", ...params, salt: bytesToBase64(salt) };
}

/** Derive with whatever KDF an envelope declares. */
export function deriveKeyForKdf(password: string, kdf: EnvelopeKdf): Promise<CryptoKey> {
  const salt = base64ToBytes(kdf.salt);
  return kdf.name === "Argon2id"
    ? deriveKey(password, salt, kdf)
    : derivePbkdf2Key(password, salt, kdf.iterations);
}

/** Encrypt a vault into an envelope. Pass key=null to produce a plaintext envelope. */
export async function encryptVault(
  vault: Vault,
  key: CryptoKey | null,
  kdf?: EnvelopeKdf,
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
  if (!kdf) throw new Error("encryptVault: kdf params required when encrypting");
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
    kdf,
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
): Promise<{ vault: Vault; key: CryptoKey; kdf: EnvelopeKdf }> {
  if (!envelope.encrypted) {
    throw new Error("decryptVault called on a plaintext envelope");
  }
  if (!envelope.kdf) throw new Error("Encrypted envelope missing KDF metadata");
  const key = await deriveKeyForKdf(password, envelope.kdf);
  const vault = await decryptWithKey(envelope, key);
  return { vault, key, kdf: envelope.kdf };
}

export function newSalt(): Uint8Array<ArrayBuffer> {
  return randomBytes(16);
}
