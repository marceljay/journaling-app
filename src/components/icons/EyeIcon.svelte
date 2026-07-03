<script lang="ts">
  import Icon from "./Icon.svelte";
  let { class: className }: { class?: string } = $props();
</script>

<Icon class={className}>
  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
  <circle cx="12" cy="12" r="3" />
</Icon>
