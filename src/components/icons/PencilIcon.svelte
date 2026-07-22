<script lang="ts">
  import Icon from "./Icon.svelte";
  let { class: className }: { class?: string } = $props();
</script>

<Icon class={className}>
  <path d="M12 20h9" />
  <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
</Icon>
