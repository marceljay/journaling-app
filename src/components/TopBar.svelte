<script lang="ts">
  import BackIcon from "./icons/BackIcon.svelte";
  import ChartIcon from "./icons/ChartIcon.svelte";
  import GearIcon from "./icons/GearIcon.svelte";
  import LockIcon from "./icons/LockIcon.svelte";

  interface Props {
    title: string;
    /** Small line rendered directly under the wordmark (e.g. today's date). */
    subtitle?: string;
    /** When set, the left slot is a Back button instead of the wordmark. */
    onBack?: () => void;
    onStats: () => void;
    onSettings: () => void;
    /** Lock the journal now. The button only shows when this is set
     *  (an unencrypted journal has nothing to lock). */
    onLock?: () => void;
    /** Which nav destination is currently active (for highlighting). */
    active?: "stats" | "settings";
  }
  let { title, subtitle, onBack, onStats, onSettings, onLock, active }: Props = $props();

  const iconBtn =
    "inline-flex h-[38px] w-[38px] items-center justify-center rounded-[10px] p-0 text-muted transition-colors hover:bg-dusk-2 hover:text-ivory";
  const activeCls = "bg-ember-dim text-ember hover:bg-ember-dim hover:text-ember";
</script>

<!-- Persistent app bar: contextual back/title on the left, Stats + Settings
     (+ Lock, when encrypted) always reachable on the right. Rendered once by the root, above the view. -->
<nav
  class="sticky top-0 z-20 -mx-5 mb-5 flex items-center justify-between gap-3 border-b border-haze bg-night/82 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+10px)] backdrop-blur-md"
>
  {#if onBack}
    <div class="flex min-w-0 items-center gap-1.5">
      <button type="button" class={iconBtn} onclick={onBack} aria-label="Back" title="Back">
        <BackIcon />
      </button>
      <span class="truncate font-serif text-[1.15rem] text-ivory" tabindex="-1" data-focus-target>{title}</span>
    </div>
  {:else}
    <div class="flex min-w-0 flex-col gap-0.5">
      <span class="font-serif text-[1.4rem] font-medium leading-none text-ivory" tabindex="-1" data-focus-target>{title}</span>
      {#if subtitle}
        <span class="font-mono text-[0.68rem] uppercase leading-none tracking-[0.16em] text-ember">{subtitle}</span>
      {/if}
    </div>
  {/if}

  <div class="flex shrink-0 gap-0.5">
    <button
      type="button"
      class="{iconBtn} {active === 'stats' ? activeCls : ''}"
      onclick={onStats}
      aria-label="Statistics"
      title="Statistics"
    >
      <ChartIcon />
    </button>
    <button
      type="button"
      class="{iconBtn} {active === 'settings' ? activeCls : ''}"
      onclick={onSettings}
      aria-label="Settings"
      title="Settings"
    >
      <GearIcon />
    </button>
    {#if onLock}
      <button type="button" class={iconBtn} onclick={onLock} aria-label="Lock journal" title="Lock journal">
        <LockIcon />
      </button>
    {/if}
  </div>
</nav>
