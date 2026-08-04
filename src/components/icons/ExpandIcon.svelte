<script lang="ts">
  import Icon from "./Icon.svelte";
  let { class: className }: { class?: string } = $props();
</script>

<!-- The conventional "open in full" glyph: two arrows pushing to opposite
     corners. Same shape every other app uses, so it needs no explaining. -->
<Icon class={className}>
  <polyline points="15 3 21 3 21 9" />
  <polyline points="9 21 3 21 3 15" />
  <line x1="21" y1="3" x2="14" y2="10" />
  <line x1="3" y1="21" x2="10" y2="14" />
</Icon>
