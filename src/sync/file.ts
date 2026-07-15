import { buildEnvelope, getJournalName } from "../state";
import { decryptVault, type WrongPasswordError } from "../crypto/envelope";
import { slugify, type Envelope, type Vault } from "../models/types";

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
  URL.revokeObjectURL(url);
}

/** Prompt for a file and parse it as an envelope. */
export function pickImportFile(): Promise<Envelope | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".journal,application/json";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      try {
        const env = JSON.parse(await file.text()) as Envelope;
        if (env.format !== "journal-vault") {
          throw new Error("Not a Journal export file.");
        }
        resolve(env);
      } catch (e) {
        reject(e);
      }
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
