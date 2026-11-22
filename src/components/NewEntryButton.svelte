<script lang="ts">
  import { Popover } from "bits-ui";
  import { getDateLocale, getDayCutoff, getTimezone } from "../state";
  import { formatDate, journalDayOf, nowParts, shiftDate } from "../lib/datetime";

  /**
   * "+ New entry" button. A tap creates an entry now; holding it for
   * HOLD_MS (or right-click / the context-menu key) opens a small menu to
   * create the entry on a past journal day instead.
   */
  interface Props {
    onNew: () => void;
    onNewOnDay: (day: string) => void;
  }
  let { onNew, onNewOnDay }: Props = $props();

  const HOLD_MS = 1000;
  const MOVE_TOLERANCE = 10; // px a held finger may drift before the hold is cancelled

  let button = $state<HTMLButtonElement | null>(null);
  let open = $state(false);
  let holdTimer: ReturnType<typeof setTimeout> | null = null;
  let holdStart: { x: number; y: number } | null = null;
  // Set when a hold opened the menu, so the click that follows the release
  // doesn't also create an entry for today.
  let suppressClick = false;

  // Journal days are computed on open so the menu is right after midnight.
  let today = $state("");
  let otherDay = $state("");

  function openMenu(): void {
    today = journalDayOf(nowParts(getTimezone()), getDayCutoff());
    otherDay = shiftDate(today, -3);
    open = true;
  }

  function cancelHold(): void {
    if (holdTimer) clearTimeout(holdTimer);
    holdTimer = null;
    holdStart = null;
  }

  function onPointerDown(e: PointerEvent): void {
    suppressClick = false;
    if (e.button !== 0) return;
    cancelHold();
    holdStart = { x: e.clientX, y: e.clientY };
    holdTimer = setTimeout(() => {
      holdTimer = null;
      suppressClick = true;
      navigator.vibrate?.(10);
      openMenu();
    }, HOLD_MS);
  }
  function onPointerMove(e: PointerEvent): void {
    if (!holdStart) return;
    if (Math.hypot(e.clientX - holdStart.x, e.clientY - holdStart.y) > MOVE_TOLERANCE) cancelHold();
  }
  function onClick(e: MouseEvent): void {
    if (suppressClick) {
      suppressClick = false;
      e.preventDefault();
      return;
    }
    onNew();
  }
  function onContextMenu(e: MouseEvent): void {
    // Right-click, the context-menu key, and Android's own long-press.
    e.preventDefault();
    if (holdTimer) suppressClick = true; // a touch hold in progress (Android)
    cancelHold();
    openMenu();
  }

  function pick(day: string): void {
    open = false;
    onNewOnDay(day);
  }

  const locale = getDateLocale();
  const label = (day: string) => formatDate(day, locale, { weekday: "short", day: "numeric", month: "short" });
  const itemCls =
    "flex w-full items-baseline justify-between gap-4 rounded-sm border-none bg-transparent px-2.5 py-2 text-left text-[0.92rem] text-ivory hover:bg-dusk focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember";
</script>

<button
  bind:this={button}
  type="button"
  class="new-entry primary shrink-0 whitespace-nowrap !py-2"
  title="Hold for a past date"
  aria-haspopup="dialog"
  aria-expanded={open}
  onpointerdown={onPointerDown}
  onpointermove={onPointerMove}
  onpointerup={cancelHold}
  onpointercancel={cancelHold}
  onpointerleave={cancelHold}
  onclick={onClick}
  oncontextmenu={onContextMenu}
>
  + New entry
</button>

<Popover.Root bind:open>
  <Popover.Portal>
    <Popover.Content
      customAnchor={button}
      side="bottom"
      align="start"
      sideOffset={6}
      collisionPadding={12}
      aria-label="New entry on a past date"
      class="z-50 w-[240px] rounded-md border border-haze bg-dusk-2 p-1.5 shadow-(--shadow-pop)"
    >
      <p class="m-0 px-2.5 pb-1 pt-1.5 font-mono text-[0.7rem] uppercase tracking-[0.1em] text-muted">
        New entry for…
      </p>
      <button type="button" class={itemCls} onclick={() => pick(shiftDate(today, -1))}>
        Yesterday <span class="font-mono text-[0.78rem] text-muted">{label(shiftDate(today, -1))}</span>
      </button>
      <button type="button" class={itemCls} onclick={() => pick(shiftDate(today, -2))}>
        2 days ago <span class="font-mono text-[0.78rem] text-muted">{label(shiftDate(today, -2))}</span>
      </button>
      <form
        class="mt-1 flex items-center gap-1.5 border-t border-haze-soft px-1 pt-2"
        onsubmit={(e) => {
          e.preventDefault();
          if (otherDay && otherDay <= today) pick(otherDay);
        }}
      >
        <input type="date" aria-label="Other date" class="min-w-0 flex-1" max={today} bind:value={otherDay} />
        <button type="submit" class="secondary shrink-0 !px-3 !py-1.5" disabled={!otherDay || otherDay > today}>
          Go
        </button>
      </form>
    </Popover.Content>
  </Popover.Portal>
</Popover.Root>

<style>
  /* A held finger must not start iOS text selection or the link callout. */
  .new-entry {
    -webkit-touch-callout: none;
    -webkit-user-select: none;
    user-select: none;
  }
</style>
