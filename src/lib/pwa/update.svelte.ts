/**
 * App-update state for the installed PWA. main.ts wires the service worker in
 * (it alone imports the build-only `virtual:pwa-register` module, so tests and
 * the packed offline copy never touch it); App.svelte reads `pwaUpdate` to
 * show the "new version" bar and calls applyUpdate() from its button.
 */
export const pwaUpdate = $state({ available: false });

let apply: (() => Promise<void>) | null = null;

export function setUpdater(fn: () => Promise<void>): void {
  apply = fn;
}

export async function applyUpdate(): Promise<void> {
  await apply?.();
}
