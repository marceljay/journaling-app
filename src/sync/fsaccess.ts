import { get, set, del } from "idb-keyval";
import type { Envelope } from "../models/types";

/**
 * Optional auto-sync to a user-chosen local folder (e.g. an iCloud/Dropbox
 * synced directory) via the File System Access API. Progressive enhancement:
 * unsupported on iOS Safari / Firefox, where this whole module no-ops and the
 * user relies on manual file export instead.
 */

const HANDLE_KEY = "folderHandle";
const FILE_NAME = "journal.journal";

export function isFolderSyncSupported(): boolean {
  return typeof window !== "undefined" && typeof window.showDirectoryPicker === "function";
}

export async function getBoundFolderHandle(): Promise<FileSystemDirectoryHandle | undefined> {
  return get<FileSystemDirectoryHandle>(HANDLE_KEY);
}

export async function isFolderBound(): Promise<boolean> {
  return (await getBoundFolderHandle()) !== undefined;
}

async function ensurePermission(
  handle: FileSystemDirectoryHandle,
): Promise<boolean> {
  const opts = { mode: "readwrite" as const };
  if ((await handle.queryPermission?.(opts)) === "granted") return true;
  return (await handle.requestPermission?.(opts)) === "granted";
}

/** Prompt the user to pick a folder and remember it for future syncs. */
export async function bindFolder(): Promise<boolean> {
  if (!isFolderSyncSupported()) return false;
  const handle = await window.showDirectoryPicker!({ mode: "readwrite" });
  if (!(await ensurePermission(handle))) return false;
  await set(HANDLE_KEY, handle);
  return true;
}

export async function unbindFolder(): Promise<void> {
  await del(HANDLE_KEY);
}

/** Write the current envelope to the bound folder, if any. */
export async function syncToFolder(envelope: Envelope): Promise<void> {
  const handle = await getBoundFolderHandle();
  if (!handle) return;
  if (!(await ensurePermission(handle))) return;
  const fileHandle = await handle.getFileHandle(FILE_NAME, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(JSON.stringify(envelope));
  await writable.close();
}
