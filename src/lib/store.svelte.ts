import { subscribe } from "../state";
import { untrack } from "svelte";

/**
 * state.ts is a plain mutable singleton with manual pub/sub (subscribe/emit) --
 * not a Svelte store. This bumps a reactive counter on every emit so
 * components can derive off `stateVersion()` to re-read state.ts's getters
 * (getVault, isEncrypted, isAutosave, ...) whenever anything changes.
 */
let version = $state(0);

subscribe(() => {
  // Increment WITHOUT a tracked read of `version`. emit() frequently fires
  // from inside an $effect (e.g. the Editor autosave effect calling
  // upsertEntry). A plain `version++` reads `version` in that effect's
  // tracking scope and then writes it, so the effect ends up depending on the
  // very state it mutates -> effect_update_depth_exceeded. untrack() keeps the
  // read out of the caller's scope while still notifying real subscribers.
  version = untrack(() => version) + 1;
});

export function stateVersion(): number {
  return version;
}
