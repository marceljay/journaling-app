/**
 * App-update state for the installed PWA. main.ts wires the service worker in
 * (it alone imports the build-only `virtual:pwa-register` module, so tests and
 * the packed offline copy never touch it); the app bar reads `pwaUpdate` to
 * show the "new version" bar, and Settings → About shows the last check and
 * offers a manual one.
 */
export type UpdateCheck = "idle" | "checking" | "current" | "ready" | "offline" | "unsupported" | "failed";

export const pwaUpdate = $state<{ available: boolean; check: UpdateCheck; lastChecked: number | null }>({
  available: false,
  check: "idle",
  lastChecked: null,
});

let apply: (() => Promise<void>) | null = null;
let registration: ServiceWorkerRegistration | null = null;

export function setUpdater(fn: () => Promise<void>): void {
  apply = fn;
}

/** The service worker registration, once main.ts has it. A version that
 *  finished installing in an earlier session is already waiting: offer it. */
export function setRegistration(reg: ServiceWorkerRegistration): void {
  registration = reg;
  if (reg.waiting) markReady();
}

export function markReady(): void {
  pwaUpdate.available = true;
  pwaUpdate.check = "ready";
}

export async function applyUpdate(): Promise<void> {
  await apply?.();
}

/** Resolve once a worker has finished installing (or failed), or after `ms`. */
function settled(sw: ServiceWorker, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      sw.removeEventListener("statechange", onChange);
      clearTimeout(timer);
      resolve();
    };
    const onChange = () => {
      if (sw.state !== "installing") done();
    };
    const timer = setTimeout(done, ms);
    sw.addEventListener("statechange", onChange);
  });
}

/**
 * Ask the server for a newer version now. `update()` resolves once the new
 * script is fetched, so wait for a resulting install to finish before saying
 * whether a version is ready.
 */
export async function checkForUpdate(): Promise<void> {
  if (!registration) {
    pwaUpdate.check = "unsupported";
    return;
  }
  if (!navigator.onLine) {
    pwaUpdate.check = "offline";
    return;
  }
  pwaUpdate.check = "checking";
  try {
    await registration.update();
    if (registration.installing) await settled(registration.installing, 20_000);
    if (registration.waiting) markReady();
    else pwaUpdate.check = pwaUpdate.available ? "ready" : "current";
  } catch {
    pwaUpdate.check = navigator.onLine ? "failed" : "offline";
  }
  pwaUpdate.lastChecked = Date.now();
}
