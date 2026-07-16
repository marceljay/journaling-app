<script lang="ts">
  import Icon from "./Icon.svelte";
  let { class: className }: { class?: string } = $props();
</script>

<Icon class={className}>
  <circle cx="12" cy="12" r="9" />
  <line x1="12" y1="11" x2="12" y2="16" />
  <line x1="12" y1="8" x2="12" y2="8" />
</Icon>
