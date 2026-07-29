/**
 * The offline copy: the whole app inlined into a single HTML file (built by
 * `vite build --mode packed`, carried into dist by the normal build). Saving it
 * gives you a journal that runs from a USB stick or a Downloads folder with no
 * server and no network — open the file and it is the app.
 *
 * It contains the app only, never entries: a copy starts empty because browser
 * storage is per-origin, and a file:// copy is a different origin from the
 * hosted app. Moving journal data between the two is what export/import is for.
 */

// Substituted by Vite (see vite.config.ts). Empty when this build has no packed
// file to hand out — either it wasn't built, or *this* is the packed copy.
declare const __PACKED_HTML__: string;
declare const __IS_PACKED__: boolean;

const packedName = typeof __PACKED_HTML__ === "string" ? __PACKED_HTML__ : "";

/** True when the app is itself running as the packed single-file copy. */
export const isPackedCopy = typeof __IS_PACKED__ === "boolean" ? __IS_PACKED__ : false;

/** Whether this build can hand out an offline copy of itself. */
export const canDownloadPacked = packedName !== "" && !isPackedCopy;

function packedFilename(): string {
  return "journal-offline.html";
}

/**
 * Fetch the packed HTML and save it. Served from the service worker's precache
 * when there's no network, which is the point — you may well be offline when
 * you decide you want an offline copy.
 */
export async function downloadPackedApp(): Promise<void> {
  if (!canDownloadPacked) throw new Error("This build has no offline copy to download.");

  // Relative to the document, so it resolves under any hosting subpath.
  const res = await fetch(new URL(packedName, document.baseURI));
  if (!res.ok) throw new Error(`Couldn't read the offline copy (${res.status}).`);
  const blob = await res.blob();
  const name = packedFilename();
  const file = new File([blob], name, { type: "text/html" });

  // Same route as the vault export: the share sheet is how a file gets off an
  // iPhone into Files/iCloud, with the anchor download as the desktop path.
  const navAny = navigator as Navigator & { canShare?: (data: { files: File[] }) => boolean };
  if (navAny.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Journal offline copy" });
      return;
    } catch (e) {
      if ((e as DOMException).name === "AbortError") return;
      // fall through to download
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoke late: revoking synchronously races the browser's read of the blob
  // and can truncate the saved file (see exportVault).
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
