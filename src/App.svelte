<script lang="ts">
  import Onboarding from "./views/Onboarding.svelte";
  import Lock from "./views/Lock.svelte";
  import Stats from "./views/Stats.svelte";
  import Settings from "./views/Settings.svelte";
  import List from "./views/List.svelte";
  import { createVault, upsertEntry } from "./state";
  import { newEntry } from "./models/types";

  let stage = $state<"onboarding" | "lock" | "stats" | "settings" | "list">("onboarding");

  async function seedAndShow(next: "stats" | "settings" | "list") {
    await createVault(null);
    const dates = ["2026-05-02", "2026-05-20", "2026-06-14", "2026-07-01", "2026-07-02"];
    for (const [i, d] of dates.entries()) {
      const e = newEntry(d);
      e.metrics.mood = 5 + i;
      e.tags = i % 2 === 0 ? ["gratitude"] : ["travel", "focus"];
      e.location.name = i === 2 ? "Lisbon" : "";
      upsertEntry(e);
    }
    stage = next;
  }
</script>

<div id="app">
  <h1>M6 view smoke test</h1>
  <div class="row my-4">
    <button onclick={() => (stage = "onboarding")}>Onboarding</button>
    <button onclick={() => (stage = "lock")}>Lock</button>
    <button onclick={() => seedAndShow("stats")}>Stats</button>
    <button onclick={() => seedAndShow("settings")}>Settings</button>
    <button onclick={() => seedAndShow("list")}>List</button>
  </div>

  {#if stage === "onboarding"}
    <Onboarding onDone={() => (stage = "stats")} />
  {:else if stage === "lock"}
    <Lock onUnlocked={() => (stage = "stats")} />
  {:else if stage === "settings"}
    <Settings />
  {:else if stage === "list"}
    <List onOpen={() => {}} onNew={() => {}} />
  {:else}
    <Stats />
  {/if}
</div>
