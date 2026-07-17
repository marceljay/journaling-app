<script lang="ts">
  import { TimeField } from "bits-ui";
  import { Time } from "@internationalized/date";

  /**
   * Single segmented time field (hour/minute each focusable/typeable/arrowable),
   * built on Bits UI's TimeField -- the same primitive the date+time "When"
   * picker uses, so every time entry in the app reads as one control. The bound
   * value stays a plain "HH:MM" string, and an unset time is preserved as ""
   * (the segments show their placeholder rather than snapping to 00:00).
   */
  interface Props {
    /** Field label above the input; omit to render just the segmented input (e.g. inline in a row). */
    label?: string;
    time: string; // "HH:MM", or "" when unset
    use24Hour?: boolean;
    locale?: string; // BCP-47; drives hour cycle / segment format
    /** Denser padding/type, to sit inline in a compact settings row. */
    compact?: boolean;
  }
  let { label, time = $bindable(), use24Hour = true, locale = "en-GB", compact = false }: Props = $props();

  const pad2 = (n: number) => String(n).padStart(2, "0");
  function timeFromString(t: string): Time | undefined {
    if (!t) return undefined;
    const [h, m] = t.split(":").map(Number);
    return new Time(h || 0, m || 0);
  }

  let timeValue = $state<Time | undefined>(timeFromString(time));

  // Follow external writes to the bound prop (e.g. the editor adopting a
  // day's sleep block when the date lands on an existing day) — same guarded
  // sync as DateTimeInput, so edits from the segments don't churn mid-typing.
  $effect(() => {
    const current = timeValue ? `${pad2(timeValue.hour)}:${pad2(timeValue.minute)}` : "";
    if (time !== current) timeValue = timeFromString(time);
  });

  function onTimeChange(v: Time | undefined): void {
    timeValue = v;
    time = v ? `${pad2(v.hour)}:${pad2(v.minute)}` : "";
  }

  const segmentCls =
    "rounded-sm px-0.5 tabular-nums outline-none focus:bg-ember focus:text-ember-ink data-[invalid]:text-danger data-[placeholder]:text-faint";
</script>

<TimeField.Root
  value={timeValue}
  onValueChange={onTimeChange}
  hourCycle={use24Hour ? 24 : 12}
  granularity="minute"
  {locale}
>
  {#if label}
    <TimeField.Label class="field-label">{label}</TimeField.Label>
  {/if}
  <div
    class="flex items-center rounded-sm border border-haze bg-night-2 focus-within:border-ember-line focus-within:shadow-[0_0_0_3px_var(--color-ember-dim)] {compact
      ? 'px-2.5 py-1.5 text-[0.9rem]'
      : 'px-[13px] py-[11px]'} {label ? 'mt-1.5' : ''}"
  >
    <TimeField.Input>
      {#snippet children({ segments })}
        {#each segments as { part, value }, i (i)}
          {#if part === "literal"}
            <span class="text-muted">{value}</span>
          {:else}
            <TimeField.Segment {part} class={segmentCls}>{value}</TimeField.Segment>
          {/if}
        {/each}
      {/snippet}
    </TimeField.Input>
  </div>
</TimeField.Root>
