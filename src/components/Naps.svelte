<script lang="ts">
  import TimeInput from "./TimeInput.svelte";
  import { newNap, type Nap, type NapSleepState } from "../models/types";
  import { formatClockTime, shiftDate } from "../lib/datetime";

  /**
   * Naps under the Sleep block. Each nap records which day it was taken (the
   * entry's own day or the day before — the sleep block describes last night,
   * so yesterday's naps are the ones that affected it), a start time, a
   * duration, and whether sleep actually happened. Naps already logged in the
   * previous day's entry are linked read-only, so opening today's entry shows
   * yesterday's naps without re-entering them.
   */
  interface Props {
    naps: Nap[];
    /** The entry's date; "Yesterday" is one day before it. */
    entryDate: string;
    /** Naps found in the previous day's entries — shown as a read-only link. */
    previous?: Nap[];
    use24Hour?: boolean;
    locale?: string;
  }
  let { naps = $bindable(), entryDate, previous = [], use24Hour = true, locale = "en-GB" }: Props = $props();

  const yesterday = $derived(shiftDate(entryDate, -1));

  const SLEEP_STATES: { value: NapSleepState; label: string }[] = [
    { value: "yes", label: "Yes" },
    { value: "almost", label: "Almost" },
    { value: "no", label: "No" },
  ];
  const stateText: Record<NapSleepState, string> = {
    yes: "fell asleep",
    almost: "almost fell asleep",
    no: "didn't fall asleep",
  };

  function add(): void {
    naps.push(newNap(entryDate));
  }
  function remove(i: number): void {
    naps.splice(i, 1);
  }
  function onMinutes(nap: Nap, e: Event): void {
    const v = (e.currentTarget as HTMLInputElement).value;
    nap.minutes = v === "" ? null : Math.max(0, Math.round(Number(v)));
  }

  function summary(n: Nap): string {
    const parts = [n.time ? formatClockTime(n.time, use24Hour) : null, n.minutes !== null ? `${n.minutes} min` : null];
    return [...parts.filter(Boolean), stateText[n.fellAsleep]].join(" · ");
  }

  const segItem = "seg-item aria-pressed:bg-ember-dim aria-pressed:font-semibold aria-pressed:text-ember-2";
</script>

<div class="field-label">Naps</div>
{#if previous.length > 0}
  <p class="muted small mb-0 mt-1">
    Yesterday (from that day's entry): {previous.map(summary).join("; ")}
  </p>
{/if}

{#each naps as nap, i (nap.id)}
  <div class="mt-2 rounded-sm border border-haze-soft p-3">
    <div class="flex flex-wrap items-end gap-x-5 gap-y-2">
      <div>
        <div class="field-label mt-0">Day</div>
        <div class="seg mt-1.5" role="group" aria-label="Nap day">
          <button type="button" class={segItem} aria-pressed={nap.date === entryDate} onclick={() => (nap.date = entryDate)}>
            Today
          </button>
          <button type="button" class={segItem} aria-pressed={nap.date === yesterday} onclick={() => (nap.date = yesterday)}>
            Yesterday
          </button>
        </div>
      </div>
      <div class="w-[150px] [&_.field-label]:mt-0">
        <TimeInput label="Start" bind:time={nap.time} {use24Hour} {locale} />
      </div>
      <div>
        <label class="field-label mt-0" for="nap-min-{nap.id}">Duration</label>
        <div class="row mt-1.5">
          <input
            id="nap-min-{nap.id}"
            type="number"
            inputmode="numeric"
            min="0"
            step="5"
            placeholder="20"
            class="m-0 w-[72px]"
            value={nap.minutes ?? ""}
            oninput={(e) => onMinutes(nap, e)}
          />
          <span class="muted small">min</span>
        </div>
      </div>
      <div>
        <div class="field-label mt-0">Fell asleep?</div>
        <div class="seg mt-1.5" role="group" aria-label="Fell asleep">
          {#each SLEEP_STATES as s (s.value)}
            <button
              type="button"
              class={segItem}
              aria-pressed={nap.fellAsleep === s.value}
              onclick={() => (nap.fellAsleep = s.value)}
            >
              {s.label}
            </button>
          {/each}
        </div>
      </div>
      <button type="button" class="link ml-auto" aria-label="Remove nap" onclick={() => remove(i)}>Remove</button>
    </div>
  </div>
{/each}

<button type="button" class="secondary mt-2" onclick={add}>Add nap</button>
