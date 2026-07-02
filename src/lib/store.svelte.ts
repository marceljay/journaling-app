import { subscribe } from "../state";

/**
 * state.ts is a plain mutable singleton with manual pub/sub (subscribe/emit) --
 * not a Svelte store. This bumps a reactive counter on every emit so
 * components can derive off `stateVersion()` to re-read state.ts's getters
 * (getVault, isEncrypted, isAutosave, ...) whenever anything changes.
 */
let version = $state(0);

subscribe(() => {
  version++;
});

export function stateVersion(): number {
  return version;
}
