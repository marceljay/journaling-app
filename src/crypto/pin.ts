import { base64ToBytes, bytesToBase64 } from "./base64";

/**
 * Session PIN quick-unlock.
 *
 * The master key is wrapped with a PIN-derived key and stored ONLY in
 * sessionStorage — never IndexedDB/localStorage. sessionStorage dies with the
 * tab/PWA session, so a true cold start always falls back to the password.
 *
 * Known weakness (documented in SECURITY.md): reading sessionStorage is a
 * lower bar than reading page memory — e.g. any extension content script on
 * this origin can do it. The attempt counter below is client-side only, so an
 * exfiltrated wrap containing a short numeric PIN falls to offline brute force
 * despite the PBKDF2 work factor. The PIN is a convenience trade-off for
 * low-risk environments, not a second password.
 */

const SESSION_KEY = "journal.pinWrap.v1";
const PIN_ITERATIONS = 200_000;

interface PinWrap {
  salt: string; // base64
  iv: string; // base64
  wrapped: string; // base64 of exported raw master key, AES-GCM encrypted
  iterations: number;
  attemptsLeft: number;
}

export const MAX_PIN_ATTEMPTS = 5;

async function pinKey(
  pin: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function setSessionPin(masterKey: CryptoKey, pin: string): Promise<void> {
  const rawMaster = new Uint8Array(await crypto.subtle.exportKey("raw", masterKey));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const wrapKey = await pinKey(pin, salt, PIN_ITERATIONS);
  const wrapped = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, wrapKey, rawMaster),
  );
  const record: PinWrap = {
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    wrapped: bytesToBase64(wrapped),
    iterations: PIN_ITERATIONS,
    attemptsLeft: MAX_PIN_ATTEMPTS,
  };
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(record));
}

export function hasSessionPin(): boolean {
  return sessionStorage.getItem(SESSION_KEY) !== null;
}

export function clearSessionPin(): void {
  sessionStorage.removeItem(SESSION_KEY);
}

export function pinAttemptsLeft(): number {
  const raw = sessionStorage.getItem(SESSION_KEY);
  if (!raw) return 0;
  return (JSON.parse(raw) as PinWrap).attemptsLeft;
}

export class PinLockedOutError extends Error {
  constructor() {
    super("Too many PIN attempts. Enter your password.");
    this.name = "PinLockedOutError";
  }
}

export class WrongPinError extends Error {
  constructor(public attemptsLeft: number) {
    super("Incorrect PIN.");
    this.name = "WrongPinError";
  }
}

export async function unlockWithPin(pin: string): Promise<CryptoKey> {
  const raw = sessionStorage.getItem(SESSION_KEY);
  if (!raw) throw new PinLockedOutError();
  const record = JSON.parse(raw) as PinWrap;
  const wrapKey = await pinKey(pin, base64ToBytes(record.salt), record.iterations);
  try {
    const rawMaster = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64ToBytes(record.iv) },
      wrapKey,
      base64ToBytes(record.wrapped),
    );
    return crypto.subtle.importKey("raw", rawMaster, { name: "AES-GCM", length: 256 }, true, [
      "encrypt",
      "decrypt",
    ]);
  } catch {
    record.attemptsLeft -= 1;
    if (record.attemptsLeft <= 0) {
      clearSessionPin();
      throw new PinLockedOutError();
    }
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(record));
    throw new WrongPinError(record.attemptsLeft);
  }
}
