import { buildEnvelope, getJournalName } from "../state";
import { decryptVault, type WrongPasswordError } from "../crypto/envelope";
import { slugify, VAULT_SCHEMA_VERSION, type Envelope, type Vault } from "../models/types";

/** The file's plaintext schemaVersion is newer than this app understands. */
export class SchemaTooNewError extends Error {
  constructor(found: number) {
    super(
      `This backup uses data schema v${found}, but this app only knows v${VAULT_SCHEMA_VERSION} — update the app, then import.`,
    );
    this.name = "SchemaTooNewError";
  }
}

function exportFilename(): string {
  const d = new Date().toISOString().slice(0, 10);
  const slug = slugify(getJournalName()) || "journal";
  return `${slug}-${d}.journal`;
}

/** Export the current vault as a file: native share sheet on mobile, else download. */
export async function exportVault(): Promise<void> {
  const env = await buildEnvelope();
  const blob = new Blob([JSON.stringify(env, null, 2)], { type: "application/json" });
  const file = new File([blob], exportFilename(), { type: "application/json" });

  // Prefer the Web Share API so iOS can hand the file to Files/iCloud/Dropbox.
  const navAny = navigator as Navigator & {
    canShare?: (data: { files: File[] }) => boolean;
  };
  if (navAny.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Journal export" });
      return;
    } catch (e) {
      if ((e as DOMException).name === "AbortError") return;
      // fall through to download
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = exportFilename();
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoke only after the download has surely started: revoking synchronously
  // races the browser's read of the blob and can truncate the exported file
  // to 0 bytes (Safari, headless Chromium).
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Prompt for a file and parse it as an envelope. */
export function pickImportFile(): Promise<Envelope | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    // No `accept` filter: iOS maps it to UTIs and greys out files whose
    // extension it doesn't recognize (like .journal), making our own exports
    // unselectable there. Wrong files are rejected after parsing instead.
    //
    // The input must be attached (hidden) to the document: iOS Safari can
    // garbage-collect a detached input while the picker is open, so the
    // change event never fires and picking a file silently does nothing.
    input.hidden = true;
    document.body.appendChild(input);
    input.onchange = async () => {
      const file = input.files?.[0];
      input.remove();
      if (!file) return resolve(null);
      try {
        const env = JSON.parse(await file.text()) as Envelope;
        if (env.format !== "journal-vault") {
          throw new Error("Not a Journal export file.");
        }
        // Plaintext mirror of the payload's schemaVersion — reject a
        // newer-schema file up front instead of failing mid-merge (absent on
        // files from before the mirror existed, which are all v1).
        if (typeof env.schemaVersion === "number" && env.schemaVersion > VAULT_SCHEMA_VERSION) {
          throw new SchemaTooNewError(env.schemaVersion);
        }
        resolve(env);
      } catch (e) {
        reject(e);
      }
    };
    // Settle instead of hanging forever when the picker is dismissed
    // (Safari/iOS 16.4+ and current Chrome/Firefox fire "cancel").
    input.oncancel = () => {
      input.remove();
      resolve(null);
    };
    input.click();
  });
}

/** Decrypt an imported envelope. Plaintext envelopes ignore the password. */
export async function decryptImport(
  env: Envelope,
  password: string,
): Promise<Vault> {
  if (!env.encrypted) return JSON.parse(env.payload) as Vault;
  const { vault } = await decryptVault(env, password);
  return vault;
}

export type { WrongPasswordError };
