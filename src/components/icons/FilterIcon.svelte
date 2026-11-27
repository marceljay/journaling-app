<script lang="ts">
  import Icon from "./Icon.svelte";
  let { class: className }: { class?: string } = $props();
</script>

<Icon class={className}>
  <path d="M3 5h18l-7 8.5V19l-4 2v-7.5z" />
</Icon>
