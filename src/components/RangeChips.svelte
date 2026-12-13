<script lang="ts" generics="T extends string">
  /**
   * Time-range picker for trend charts ("Past 7d", "Past 30d", …). Drawn as
   * small outlined chips, deliberately unlike the filled segmented tabs that
   * pick *what* is charted, so "which metric" and "how far back" never read
   * as the same kind of control.
   */
  interface Props {
    options: { value: T; label: string }[];
    value: T;
    label: string;
  }
  let { options, value = $bindable(), label }: Props = $props();
</script>

<div class="flex flex-wrap items-center gap-1" role="group" aria-label={label}>
  {#each options as o (o.value)}
    <button
      type="button"
      class="range-chip"
      class:range-chip-on={o.value === value}
      aria-pressed={o.value === value}
      onclick={() => (value = o.value)}>{o.label}</button
    >
  {/each}
</div>

<style>
  .range-chip {
    height: 30px;
    padding: 0 10px;
    border-radius: 999px;
    border: 1px solid var(--color-haze);
    background: transparent;
    color: var(--color-muted);
    font-family: var(--font-mono);
    font-size: 0.74rem;
    white-space: nowrap;
  }
  .range-chip:hover {
    background: transparent;
    border-color: var(--color-ember-line);
    color: var(--color-ivory);
  }
  .range-chip-on,
  .range-chip-on:hover {
    border-color: var(--color-ember);
    color: var(--color-ember);
  }
</style>
