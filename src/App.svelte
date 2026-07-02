<script lang="ts">
  import Onboarding from "./views/Onboarding.svelte";
  import Lock from "./views/Lock.svelte";
  import Stats from "./views/Stats.svelte";
  import Settings from "./views/Settings.svelte";
  import List from "./views/List.svelte";
  import Editor from "./views/Editor.svelte";
  import { createVault, upsertEntry, getVault } from "./state";
  import { newEntry } from "./models/types";
  import type { Entry } from "./models/types";

  let stage = $state<"onboarding" | "lock" | "stats" | "settings" | "list" | "editor-new" | "editor-existing">(
    "onboarding",
  );
  let editingEntry = $state<Entry | null>(null);

  async function seedAndShow(next: "stats" | "settings" | "list" | "editor-existing") {
    await createVault(null);
    const dates = ["2026-05-02", "2026-05-20", "2026-06-14", "2026-07-01", "2026-07-02"];
    for (const [i, d] of dates.entries()) {
      const e = newEntry(d);
      e.metrics.mood = 5 + i;
      e.tags = i % 2 === 0 ? ["gratitude"] : ["travel", "focus"];
      e.location.name = i === 2 ? "Lisbon" : "";
      upsertEntry(e);
    }
    if (next === "editor-existing") editingEntry = getVault().entries[0];
    stage = next;
  }
  async function newEditor() {
    if (getVault().entries.length === 0) await createVault(null);
    editingEntry = null;
    stage = "editor-new";
  }
</script>

<div id="app">
  <h1>M7 view smoke test</h1>
  <div class="row my-4 flex-wrap">
    <button onclick={() => (stage = "onboarding")}>Onboarding</button>
    <button onclick={() => (stage = "lock")}>Lock</button>
    <button onclick={() => seedAndShow("stats")}>Stats</button>
    <button onclick={() => seedAndShow("settings")}>Settings</button>
    <button onclick={() => seedAndShow("list")}>List</button>
    <button onclick={newEditor}>New entry</button>
    <button onclick={() => seedAndShow("editor-existing")}>Edit existing</button>
  </div>

  {#if stage === "onboarding"}
    <Onboarding onDone={() => (stage = "stats")} />
  {:else if stage === "lock"}
    <Lock onUnlocked={() => (stage = "stats")} />
  {:else if stage === "settings"}
    <Settings />
  {:else if stage === "list"}
    <List onOpen={(e) => { editingEntry = e; stage = "editor-existing"; }} onNew={newEditor} />
  {:else if stage === "editor-new" || stage === "editor-existing"}
    <Editor existing={editingEntry} onLeave={() => (stage = "list")} />
  {:else}
    <Stats />
  {/if}
</div>
