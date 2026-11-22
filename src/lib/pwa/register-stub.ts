// Stand-in for `virtual:pwa-register` in the packed offline copy, which is
// built without the PWA plugin: a file:// page can't register a service worker.
export function registerSW(): (reload?: boolean) => Promise<void> {
  return async () => {};
}
