<script lang="ts">
  import Icon from "./Icon.svelte";
  let { class: className }: { class?: string } = $props();
</script>

<Icon class={className}>
  <path d="M2 4v16" />
  <path d="M2 10h18a2 2 0 0 1 2 2v8" />
  <path d="M2 18h20" />
  <path d="M6 10V8h6v2" />
</Icon>
