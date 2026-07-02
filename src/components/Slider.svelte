<script lang="ts">
  /**
   * Labeled 0–10 slider with an editable numeric readout. Decimals allowed: drag
   * for a coarse value or type an exact one (e.g. 7.5).
   */
  interface Props {
    label: string;
    value: number;
    class?: string;
  }
  let { label, value = $bindable(), class: className = "mb-3.5 block" }: Props = $props();

  const clamp = (n: number) => Math.min(10, Math.max(0, n));
  const fill = $derived(`${(value / 10) * 100}%`);

  function onRange(e: Event) {
    value = Number((e.target as HTMLInputElement).value);
  }
  function onNumInput(e: Event) {
    const raw = (e.target as HTMLInputElement).value;
    if (raw === "") return;
    value = clamp(Number(raw));
  }
  function onNumBlur(e: Event) {
    value = clamp(Number((e.target as HTMLInputElement).value) || 0);
  }
</script>

<label class={className}>
  <span
    class="mb-2 flex items-baseline justify-between text-[0.72rem] uppercase tracking-[0.1em] text-muted"
  >
    <span>{label}</span>
    <input
      type="number"
      class="w-[58px] rounded-sm border border-haze-soft bg-night px-[7px] py-[3px] text-right font-mono text-[0.95rem] text-ember [appearance:textfield] [&::-webkit-inner-spin-button]:m-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:m-0 [&::-webkit-outer-spin-button]:appearance-none"
      min="0"
      max="10"
      step="0.1"
      value={value}
      oninput={onNumInput}
      onblur={onNumBlur}
    />
  </span>
  <input
    type="range"
    class="range h-[22px] w-full appearance-none border-none bg-transparent p-0"
    min="0"
    max="10"
    step="0.1"
    value={value}
    style:--fill={fill}
    oninput={onRange}
  />
</label>

<style>
  /* Custom ember-filled range track (the "reading") — vendor pseudo-elements
     have no Tailwind utility equivalent, so this stays as plain CSS. */
  .range::-webkit-slider-runnable-track {
    height: 6px;
    border-radius: 999px;
    background: linear-gradient(
      to right,
      var(--color-ember) 0 var(--fill, 50%),
      var(--color-haze) var(--fill, 50%) 100%
    );
  }
  .range::-moz-range-track {
    height: 6px;
    border-radius: 999px;
    background: var(--color-haze);
  }
  .range::-moz-range-progress {
    height: 6px;
    border-radius: 999px;
    background: var(--color-ember);
  }
  .range::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    margin-top: -7px;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: var(--color-ivory);
    border: 3px solid var(--color-ember);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
    cursor: grab;
  }
  .range::-moz-range-thumb {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: var(--color-ivory);
    border: 3px solid var(--color-ember);
    cursor: grab;
  }
  .range:focus-visible::-webkit-slider-thumb {
    box-shadow: 0 0 0 4px var(--color-ember-dim);
  }
</style>
