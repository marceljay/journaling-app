<script lang="ts">
  import Onboarding from "./views/Onboarding.svelte";
  import Lock from "./views/Lock.svelte";
  import Stats from "./views/Stats.svelte";
  import { createVault, upsertEntry } from "./state";
  import { newEntry } from "./models/types";

  let stage = $state<"onboarding" | "lock" | "stats">("onboarding");

  async function seedAndShowStats() {
    await createVault(null);
    const e = newEntry(new Date().toISOString().slice(0, 10));
    e.metrics.mood = 8;
    e.tags = ["gratitude"];
    upsertEntry(e);
    stage = "stats";
  }
</script>

<div id="app">
  <h1>M4 view smoke test</h1>
  <div class="row my-4">
    <button onclick={() => (stage = "onboarding")}>Onboarding</button>
    <button onclick={() => (stage = "lock")}>Lock</button>
    <button onclick={seedAndShowStats}>Stats (seeds a vault)</button>
  </div>

  {#if stage === "onboarding"}
    <Onboarding onDone={() => (stage = "stats")} />
  {:else if stage === "lock"}
    <Lock onUnlocked={() => (stage = "stats")} />
  {:else}
    <Stats />
  {/if}
</div>
