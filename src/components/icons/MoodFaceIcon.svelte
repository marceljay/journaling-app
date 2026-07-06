<script lang="ts">
  import Icon from "./Icon.svelte";

  interface Props {
    /** 0–10; null (not rated) draws the neutral face. */
    score: number | null;
    class?: string;
  }
  let { score, class: className }: Props = $props();

  const s = $derived(Math.max(0, Math.min(10, score ?? 5)));
  const curve = $derived(((s - 5) / 5) * 4);
  const mouthY = $derived((15 + curve).toFixed(1));
</script>

<Icon class={className}>
  <circle cx="12" cy="12" r="9" />
  <circle cx="9" cy="10" r="1.1" fill="currentColor" stroke="none" />
  <circle cx="15" cy="10" r="1.1" fill="currentColor" stroke="none" />
  <path d="M8 15 Q12 {mouthY} 16 15" />
</Icon>
