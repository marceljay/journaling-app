<script lang="ts">
  import Icon from "./Icon.svelte";
  let { class: className }: { class?: string } = $props();
</script>

<Icon class={className}>
  <path d="M13 2 3 14h7l-1 8 11-13h-7l0-7z" />
</Icon>
