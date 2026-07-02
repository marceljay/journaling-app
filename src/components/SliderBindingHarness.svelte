<script lang="ts">
  // Mirrors how Editor.svelte uses the Slider: a parent that owns the value and
  // two-way binds it. The test reads `data-bound` to see the value the parent
  // actually received back through bind:value.
  import Slider from "./Slider.svelte";
  let value = $state(5);
</script>

<div data-bound={value}>
  <Slider label="Mood" bind:value />
</div>
