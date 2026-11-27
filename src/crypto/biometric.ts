import { base64ToBytes, bytesToBase64 } from "./base64";

/**
 * Biometric quick-unlock (Face ID / Touch ID / platform fingerprint) via a
 * WebAuthn passkey with the PRF extension.
 *
 * The passkey evaluates a pseudo-random function over a stored random salt,
 * but only after the user passes the device's biometric (or device-PIN)
 * check. HKDF over that output yields an AES-GCM key that wraps the raw
 * master key. The wrap is kept in localStorage, so unlike the session PIN it
 * survives the app being closed — and it is useless without the passkey, so
 * nothing on disk can be brute-forced. See
 * _planning/plans/2026-11-22-biometric-unlock.md and SECURITY.md.
 */

const STORE_KEY = "journal.biometric.v1";
const HKDF_INFO = new TextEncoder().encode("journal biometric unlock v1");

// A created passkey still waiting for its first PRF evaluation.
let pending: { masterKey: CryptoKey; credentialId: Uint8Array<ArrayBuffer>; prfSalt: Uint8Array<ArrayBuffer> } | null =
  null;

interface BiometricWrap {
  credentialId: string; // base64
  prfSalt: string; // base64
  iv: string; // base64
  wrapped: string; // base64 of the AES-GCM-encrypted raw master key
}

/** The device or browser can't provide a PRF-capable platform passkey. */
export class BiometricUnsupportedError extends Error {
  constructor() {
    super("This device or browser doesn't support Face ID / Touch ID unlock.");
    this.name = "BiometricUnsupportedError";
  }
}

/** The stored wrap could not be opened with the passkey's secret. */
export class BiometricFailedError extends Error {
  constructor() {
    super("Face ID / Touch ID unlock failed. Use your password.");
    this.name = "BiometricFailedError";
  }
}

/**
 * Setup created the passkey but couldn't read its secret without a fresh tap
 * (iOS refuses a second WebAuthn prompt that no user gesture started). Call
 * finishBiometricSetup() from a click handler to complete it.
 */
export class BiometricConfirmRequiredError extends Error {
  constructor() {
    super("Tap Confirm to finish turning on Face ID / Touch ID unlock.");
    this.name = "BiometricConfirmRequiredError";
  }
}

type PrfResults = { prf?: { enabled?: boolean; results?: { first?: BufferSource } } };

const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));

/** Whether a user-verifying platform authenticator is available at all. */
export async function biometricAvailable(): Promise<boolean> {
  const PKC = (globalThis as { PublicKeyCredential?: typeof PublicKeyCredential }).PublicKeyCredential;
  if (!PKC || !navigator.credentials?.create) return false;
  try {
    return await PKC.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

/** Platform-appropriate name for the button and setting. */
export function biometricLabel(): string {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) return "Face ID";
  if (/Macintosh/.test(ua)) return navigator.maxTouchPoints > 1 ? "Face ID" : "Touch ID";
  return "biometrics";
}

function load(): BiometricWrap | null {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? (JSON.parse(raw) as BiometricWrap) : null;
  } catch {
    return null;
  }
}

export function hasBiometricUnlock(): boolean {
  return load() !== null;
}

export function clearBiometricUnlock(): void {
  pending = null;
  try {
    localStorage.removeItem(STORE_KEY);
  } catch {
    /* storage unavailable — nothing stored either */
  }
}

async function wrapKeyFrom(prfOutput: BufferSource): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", prfOutput, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: HKDF_INFO },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/** Ask the passkey (biometric prompt) to evaluate PRF over `salt`. */
async function evaluatePrf(credentialId: Uint8Array<ArrayBuffer>, salt: Uint8Array<ArrayBuffer>): Promise<BufferSource> {
  const cred = (await navigator.credentials.get({
    publicKey: {
      challenge: random(32),
      allowCredentials: [{ type: "public-key", id: credentialId }],
      userVerification: "required",
      timeout: 60_000,
      extensions: { prf: { eval: { first: salt } } } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null;
  const out = (cred?.getClientExtensionResults() as PrfResults | undefined)?.prf?.results?.first;
  if (!out) throw new BiometricUnsupportedError();
  return out;
}

/**
 * Create a passkey for this journal and store the master key wrapped under
 * its PRF secret. Shows one biometric prompt, or two on platforms that only
 * evaluate PRF on sign-in rather than at creation.
 */
export async function enableBiometricUnlock(masterKey: CryptoKey, label: string): Promise<void> {
  const prfSalt = random(32);
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge: random(32),
      rp: { name: "Journal" },
      user: { id: random(16), name: label, displayName: label },
      pubKeyCredParams: [
        { type: "public-key", alg: -7 }, // ES256
        { type: "public-key", alg: -257 }, // RS256
      ],
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        residentKey: "preferred",
        userVerification: "required",
      },
      timeout: 60_000,
      extensions: { prf: { eval: { first: prfSalt } } } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null;
  if (!cred) throw new BiometricUnsupportedError();
  const ext = cred.getClientExtensionResults() as PrfResults;
  if (ext.prf?.enabled === false) throw new BiometricUnsupportedError();
  const credentialId = new Uint8Array(cred.rawId);
  const fromCreate = ext.prf?.results?.first;
  if (fromCreate) return storeWrap(masterKey, credentialId, prfSalt, fromCreate);
  pending = { masterKey, credentialId, prfSalt };
  let prfOutput: BufferSource;
  try {
    prfOutput = await evaluatePrf(credentialId, prfSalt);
  } catch (e) {
    if (e instanceof DOMException && e.name === "NotAllowedError") throw new BiometricConfirmRequiredError();
    pending = null;
    throw e;
  }
  pending = null;
  await storeWrap(masterKey, credentialId, prfSalt, prfOutput);
}

export function hasPendingBiometricSetup(): boolean {
  return pending !== null;
}

/** Second step of setup; call it directly from a click handler. */
export async function finishBiometricSetup(): Promise<void> {
  if (!pending) throw new BiometricFailedError();
  const { masterKey, credentialId, prfSalt } = pending;
  const prfOutput = await evaluatePrf(credentialId, prfSalt);
  pending = null;
  await storeWrap(masterKey, credentialId, prfSalt, prfOutput);
}

async function storeWrap(
  masterKey: CryptoKey,
  credentialId: Uint8Array<ArrayBuffer>,
  prfSalt: Uint8Array<ArrayBuffer>,
  prfOutput: BufferSource,
): Promise<void> {
  const rawMaster = new Uint8Array(await crypto.subtle.exportKey("raw", masterKey));
  const iv = random(12);
  const wrapped = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await wrapKeyFrom(prfOutput), rawMaster),
  );
  const record: BiometricWrap = {
    credentialId: bytesToBase64(credentialId),
    prfSalt: bytesToBase64(prfSalt),
    iv: bytesToBase64(iv),
    wrapped: bytesToBase64(wrapped),
  };
  localStorage.setItem(STORE_KEY, JSON.stringify(record));
}

/** Biometric prompt, then recover the master key. */
export async function unlockWithBiometric(): Promise<CryptoKey> {
  const rec = load();
  if (!rec) throw new BiometricFailedError();
  const prfOutput = await evaluatePrf(base64ToBytes(rec.credentialId), base64ToBytes(rec.prfSalt));
  let rawMaster: ArrayBuffer;
  try {
    rawMaster = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64ToBytes(rec.iv) },
      await wrapKeyFrom(prfOutput),
      base64ToBytes(rec.wrapped),
    );
  } catch {
    throw new BiometricFailedError();
  }
  return crypto.subtle.importKey("raw", rawMaster, { name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
}
