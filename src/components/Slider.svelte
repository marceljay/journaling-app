<script lang="ts">
  /**
   * Labeled 0–10 "cell" slider with an editable numeric readout. A row of
   * discrete cells lights up with the ember accent as the value rises; click or
   * drag anywhere across the track to set it, or type an exact value (e.g. 7.5)
   * in the readout. Pointer-driven (not a native <input type=range>) so it
   * behaves consistently on touch and isn't affected by the global input reset.
   */
  interface Props {
    label: string;
    value: number;
    class?: string;
  }
  let { label, value = $bindable(), class: className = "mb-3.5 block" }: Props = $props();

  const MIN = 0;
  const MAX = 10;
  const CELLS = 20; // one cell per 0.5
  const STEP = (MAX - MIN) / CELLS;

  const clamp = (n: number) => Math.min(MAX, Math.max(MIN, n));
  const round1 = (n: number) => Math.round(n * 10) / 10;

  let track: HTMLDivElement;
  let dragging = $state(false);

  function valueFromEvent(e: PointerEvent) {
    const rect = track.getBoundingClientRect();
    const ratio = rect.width ? (e.clientX - rect.left) / rect.width : 0;
    return round1(clamp(MIN + ratio * (MAX - MIN)));
  }

  function onPointerDown(e: PointerEvent) {
    // Set the value first: pointer capture is a nice-to-have for dragging past
    // the track edge, but setPointerCapture can throw (NotFoundError /
    // InvalidStateError) in some browsers — if it did before this line, a plain
    // click would silently do nothing.
    value = valueFromEvent(e);
    dragging = true;
    try {
      track.setPointerCapture(e.pointerId);
    } catch {
      /* capture unavailable — drag still works while the pointer is over the track */
    }
  }
  function onPointerMove(e: PointerEvent) {
    if (dragging) value = valueFromEvent(e);
  }
  function onPointerUp(e: PointerEvent) {
    dragging = false;
    try {
      track.releasePointerCapture(e.pointerId);
    } catch {
      /* pointer already released */
    }
  }

  function onKey(e: KeyboardEvent) {
    let next = value;
    switch (e.key) {
      case "ArrowRight":
      case "ArrowUp":
        next = value + STEP;
        break;
      case "ArrowLeft":
      case "ArrowDown":
        next = value - STEP;
        break;
      case "PageUp":
        next = value + 1;
        break;
      case "PageDown":
        next = value - 1;
        break;
      case "Home":
        next = MIN;
        break;
      case "End":
        next = MAX;
        break;
      default:
        return;
    }
    e.preventDefault();
    value = round1(clamp(next));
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

<div class={className}>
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
  <div
    bind:this={track}
    class="cells"
    class:dragging
    role="slider"
    aria-label={label}
    aria-valuemin={MIN}
    aria-valuemax={MAX}
    aria-valuenow={value}
    tabindex="0"
    onpointerdown={onPointerDown}
    onpointermove={onPointerMove}
    onpointerup={onPointerUp}
    onpointercancel={onPointerUp}
    onkeydown={onKey}
  >
    {#each { length: CELLS } as _, i}
      {@const fill = Math.max(0, Math.min(1, (value - i * STEP) / STEP))}
      <span class="cell" style:--cell-fill={fill}></span>
    {/each}
  </div>
</div>

<style>
  /* Custom pointer-driven cell track. Cells are plain spans so the global
     input reset in app.css never touches them. touch-action:none lets drags
     work on touch without the page scrolling underneath. */
  .cells {
    display: flex;
    gap: 3px;
    height: 22px;
    cursor: pointer;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
  }
  .cells:focus-visible {
    outline: 2px solid var(--color-ember);
    outline-offset: 3px;
    border-radius: 6px;
  }
  .cell {
    position: relative;
    flex: 1 1 0;
    border-radius: 3px;
    background: var(--color-haze);
    overflow: hidden;
  }
  .cell::after {
    content: "";
    position: absolute;
    inset: 0;
    background: var(--color-ember);
    opacity: var(--cell-fill, 0);
    transition: opacity 0.09s ease;
  }
  /* Kill the fill transition while dragging so it tracks the finger tightly. */
  .dragging .cell::after {
    transition: none;
  }
</style>
