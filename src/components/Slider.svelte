<script lang="ts">
  /**
   * Labeled 0–10 "cell" slider with an editable numeric readout. A row of
   * discrete cells lights up with the ember accent as the value rises; click or
   * drag anywhere across the track to set it (on touch: tap, or drag sideways —
   * a vertical swipe scrolls the page and leaves the value alone), or type an exact value (e.g. 7.5)
   * in the readout. Pointer-driven (not a native <input type=range>) so it
   * behaves consistently on touch and isn't affected by the global input reset.
   *
   * `value` may be null = not rated: the track shows a gentle shimmer and a
   * "tap to rate" hint until the user first touches it, and clearing the
   * numeric readout returns the slider to that state.
   */
  interface Props {
    label: string;
    value: number | null;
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

  // Touch gesture handling. A finger that lands on the track may be the start
  // of a page scroll, so touch (and pen) input never changes the value on
  // pointerdown. Instead, as on native sliders:
  //   - a tap (lift with little movement) sets the value;
  //   - a mostly-horizontal move past SLOP starts a drag;
  //   - a mostly-vertical move is left to the browser to scroll
  //     (touch-action: pan-y), which then cancels the pointer.
  // A touch that lands while the page is still scrolling (stopping a
  // momentum scroll) is ignored entirely. Mouse input stays immediate.
  const SLOP = 8; // px of movement before a touch counts as a gesture
  const SCROLL_QUIET_MS = 150; // a touch this soon after a scroll stops it, not rates
  let pending: { id: number; x: number; y: number } | null = null;
  let lastScrollAt = -Infinity;

  $effect(() => {
    const onScroll = () => (lastScrollAt = performance.now());
    // Capture phase: scroll doesn't bubble, and the scroller may be any ancestor.
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", onScroll, { capture: true });
  });

  function valueFromEvent(e: PointerEvent) {
    const rect = track.getBoundingClientRect();
    const ratio = rect.width ? (e.clientX - rect.left) / rect.width : 0;
    return round1(clamp(MIN + ratio * (MAX - MIN)));
  }

  function startDrag(e: PointerEvent) {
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

  const isTouchLike = (e: PointerEvent) => e.pointerType === "touch" || e.pointerType === "pen";

  function onPointerDown(e: PointerEvent) {
    if (!isTouchLike(e)) {
      startDrag(e);
      return;
    }
    if (performance.now() - lastScrollAt < SCROLL_QUIET_MS) return;
    pending = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }
  function onPointerMove(e: PointerEvent) {
    if (dragging) {
      value = valueFromEvent(e);
      return;
    }
    if (!pending || e.pointerId !== pending.id) return;
    const dx = Math.abs(e.clientX - pending.x);
    const dy = Math.abs(e.clientY - pending.y);
    if (dx < SLOP && dy < SLOP) return;
    const horizontal = dx > dy;
    pending = null;
    if (horizontal) startDrag(e);
    // Vertical: a scroll. Leave the value alone; the browser takes over.
  }
  function onPointerUp(e: PointerEvent) {
    if (pending && e.pointerId === pending.id) {
      pending = null;
      // A tap. Skip it if the page scrolled under the finger meanwhile.
      if (performance.now() - lastScrollAt >= SCROLL_QUIET_MS) value = valueFromEvent(e);
      return;
    }
    endDrag(e);
  }
  function onPointerCancel(e: PointerEvent) {
    pending = null;
    endDrag(e);
  }
  function endDrag(e: PointerEvent) {
    dragging = false;
    try {
      track.releasePointerCapture(e.pointerId);
    } catch {
      /* pointer already released */
    }
  }

  function onKey(e: KeyboardEvent) {
    // First key press on an unrated slider starts from the midpoint.
    const cur = value ?? 5;
    let next = cur;
    switch (e.key) {
      case "ArrowRight":
      case "ArrowUp":
        next = cur + STEP;
        break;
      case "ArrowLeft":
      case "ArrowDown":
        next = cur - STEP;
        break;
      case "PageUp":
        next = cur + 1;
        break;
      case "PageDown":
        next = cur - 1;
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
    const raw = (e.target as HTMLInputElement).value.trim();
    // Leaving the readout empty clears the rating back to "not rated".
    if (raw === "") value = null;
    else value = clamp(Number(raw) || 0);
  }
</script>

<div class={className}>
  <span
    class="mb-2 flex items-baseline justify-between text-[0.72rem] uppercase tracking-[0.1em] text-muted"
  >
    <span>{label}</span>
    <input
      type="number"
      aria-label="{label} value"
      class="w-[58px] rounded-sm border border-haze-soft bg-night px-[7px] py-[3px] text-right font-mono text-base text-ember [appearance:textfield] [&::-webkit-inner-spin-button]:m-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:m-0 [&::-webkit-outer-spin-button]:appearance-none"
      min="0"
      max="10"
      step="0.1"
      placeholder="–"
      value={value ?? ""}
      oninput={onNumInput}
      onblur={onNumBlur}
    />
  </span>
  <div
    bind:this={track}
    class="cells"
    class:dragging
    class:unrated={value === null}
    role="slider"
    aria-label={label}
    aria-valuemin={MIN}
    aria-valuemax={MAX}
    aria-valuenow={value ?? undefined}
    aria-valuetext={value === null ? "not rated" : undefined}
    tabindex="0"
    onpointerdown={onPointerDown}
    onpointermove={onPointerMove}
    onpointerup={onPointerUp}
    onpointercancel={onPointerCancel}
    onkeydown={onKey}
  >
    {#each { length: CELLS } as _, i}
      {@const fill = value === null ? 0 : Math.max(0, Math.min(1, (value - i * STEP) / STEP))}
      <span class="cell" style:--cell-fill={fill} style:--cell-i={i}></span>
    {/each}
    {#if value === null}
      <span class="hint" aria-hidden="true">tap to rate</span>
    {/if}
  </div>
</div>

<style>
  /* Custom pointer-driven cell track. Cells are plain spans so the global
     input reset in app.css never touches them. touch-action:pan-y keeps
     vertical page scrolling working when a swipe starts on the track; the
     script only claims horizontal moves (see the gesture notes above). */
  .cells {
    position: relative;
    display: flex;
    gap: 3px;
    height: 24px; /* WCAG 2.5.8 minimum target; was 22 */
    cursor: pointer;
    touch-action: pan-y;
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

  /* Not-rated state: cells sit dimmer with a slow ember shimmer sweeping
     across the track, plus a centered hint — an invitation, not an alarm. */
  .unrated .cell {
    background: var(--color-haze-soft);
  }
  .unrated .cell::after {
    opacity: 0;
    animation: cell-beckon 3.2s ease-in-out infinite;
    animation-delay: calc(var(--cell-i) * 90ms);
  }
  .hint {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
    font-family: var(--font-mono, monospace);
    font-size: 0.62rem;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--color-muted);
    text-shadow: 0 0 6px var(--color-night-2);
  }
  @keyframes cell-beckon {
    0%,
    28%,
    100% {
      opacity: 0;
    }
    10% {
      opacity: 0.28;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .unrated .cell::after {
      animation: none;
    }
  }
</style>
