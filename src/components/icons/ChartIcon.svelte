<script lang="ts">
  import Icon from "./Icon.svelte";
  let { class: className }: { class?: string } = $props();
</script>

<Icon class={className}>
  <line x1="6" y1="20" x2="6" y2="13" />
  <line x1="12" y1="20" x2="12" y2="4" />
  <line x1="18" y1="20" x2="18" y2="9" />
</Icon>
