<script lang="ts">
  import TopBar from "./components/TopBar.svelte";
  import Slider from "./components/Slider.svelte";
  import Checklist from "./components/Checklist.svelte";
  import TagInput from "./components/TagInput.svelte";
  import Sparkline from "./components/Sparkline.svelte";
  import MoodFaceIcon from "./components/icons/MoodFaceIcon.svelte";
  import type { ChecklistItem } from "./models/types";

  let mood = $state(7);
  let tags = $state(["gratitude", "focus"]);
  const checklistItems: ChecklistItem[] = $state([
    { label: "Read a book", state: "yes" },
    { label: "Exercised", state: "unknown" },
    { label: "No screens after 10pm", state: "no" },
  ]);
</script>

<div id="app">
  <TopBar title="Journal" onStats={() => {}} onSettings={() => {}} active="stats" />

  <h1>M3 leaf-primitive smoke test</h1>

  <div class="my-4 flex items-center gap-3">
    <MoodFaceIcon score={mood} class="h-10 w-10 text-ember" />
    <Slider label="Mood" bind:value={mood} />
  </div>

  <Checklist items={checklistItems} collapseAfter={2} />

  <div class="mt-4">
    <TagInput {tags} suggestions={["restless", "nap", "insomnia"]} known={["gratitude", "focus", "travel"]} />
  </div>

  <div class="mt-4 text-ember">
    <Sparkline values={[3, 5, null, 8, 6, 9, 4]} />
  </div>
</div>
