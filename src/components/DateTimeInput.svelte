<script lang="ts">
  import { DatePicker, TimeField } from "bits-ui";
  import { type DateValue, Time, parseDate } from "@internationalized/date";
  import CalendarIcon from "./icons/CalendarIcon.svelte";
  import BackIcon from "./icons/BackIcon.svelte";

  /**
   * Segmented date + time picker (day/month/year/hour/minute are each
   * independently focusable/clickable/typeable, per Bits UI's DatePicker +
   * TimeField), plus a calendar popover for picking the date visually --
   * click the year or month via the selects in the popover header, or click
   * straight into any segment and type/arrow-key it.
   */
  interface Props {
    label: string;
    date: string; // "YYYY-MM-DD"
    time: string; // "HH:MM"
    use24Hour?: boolean;
    locale?: string; // BCP-47; drives day/month/year segment order
  }
  let { label, date = $bindable(), time = $bindable(), use24Hour = true, locale = "en-GB" }: Props = $props();

  function timeFromString(t: string): Time {
    const [h, m] = (t || "00:00").split(":").map(Number);
    return new Time(h || 0, m || 0);
  }
  const pad2 = (n: number) => String(n).padStart(2, "0");

  let dateValue = $state<DateValue | undefined>(parseDate(date));
  let timeValue = $state<Time | undefined>(timeFromString(time));

  // Follow external writes to the bound props (e.g. the editor's "count it
  // for today instead" link). Guarded so edits coming *from* the segments
  // (which already match) don't churn the internal value mid-typing.
  $effect(() => {
    if (date !== (dateValue?.toString() ?? "")) dateValue = parseDate(date);
  });
  $effect(() => {
    const current = timeValue ? `${pad2(timeValue.hour)}:${pad2(timeValue.minute)}` : "";
    if (time !== current) timeValue = timeFromString(time);
  });

  function onDateChange(v: DateValue | undefined): void {
    dateValue = v;
    if (v) date = v.toString();
  }
  function onTimeChange(v: Time | undefined): void {
    timeValue = v;
    if (v) time = `${pad2(v.hour)}:${pad2(v.minute)}`;
  }

  const segmentCls =
    "rounded-sm px-0.5 tabular-nums outline-none focus:bg-ember focus:text-ember-ink data-[invalid]:text-danger";
  // Ghost icon button. The `p-0` + `bg-transparent` reset the global filled-button base
  // (`px-4 py-2.5 bg-dusk-2` in app.css) — a class selector outranks the base `button`
  // element rule, so no `!important` needed. Without the reset the base padding collapses
  // the content box and clips the icon to nothing. Shared by the trigger and both nav
  // arrows so all three read as one consistent control; size is set per use — the
  // in-field trigger must stay under the text line height (~25px) so the field box
  // matches a plain input's height exactly.
  const iconBtnCls =
    "flex shrink-0 items-center justify-center rounded-sm border-none bg-transparent p-0 text-muted transition-colors hover:bg-dusk-2 hover:text-ivory";
  const selectCls = "rounded-sm border border-haze-soft bg-night px-1.5 py-1 text-base text-ivory";
</script>

<DatePicker.Root value={dateValue} onValueChange={onDateChange} weekStartsOn={1} {locale}>
  <DatePicker.Label class="field-label">{label}</DatePicker.Label>
  <div
    class="mt-1.5 flex items-center gap-1 rounded-sm border border-haze bg-night-2 px-[13px] py-[11px] focus-within:border-ember-line focus-within:shadow-[0_0_0_3px_var(--color-ember-dim)]"
  >
    <DatePicker.Input>
      {#snippet children({ segments })}
        {#each segments as { part, value }, i (i)}
          {#if part === "literal"}
            <span class="text-muted">{value}</span>
          {:else}
            <DatePicker.Segment {part} class={segmentCls}>{value}</DatePicker.Segment>
          {/if}
        {/each}
      {/snippet}
    </DatePicker.Input>

    <span class="mx-1.5 text-haze">·</span>

    <TimeField.Root
      value={timeValue}
      onValueChange={onTimeChange}
      hourCycle={use24Hour ? 24 : 12}
      granularity="minute"
      {locale}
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
    </TimeField.Root>

    <DatePicker.Trigger class="{iconBtnCls} ml-auto h-6 w-6" aria-label="Open calendar">
      <CalendarIcon class="h-[18px] w-[18px]" />
    </DatePicker.Trigger>
  </div>

  <DatePicker.Portal>
    <DatePicker.Content class="z-50">
      <DatePicker.Calendar
        class="rounded-md border border-haze bg-dusk p-3 shadow-(--shadow-pop)"
      >
        {#snippet children({ months, weekdays })}
          <div class="mb-2 flex items-center justify-between gap-2">
            <DatePicker.PrevButton class="{iconBtnCls} h-7 w-7" aria-label="Previous month">
              <BackIcon class="h-[18px] w-[18px]" />
            </DatePicker.PrevButton>
            <div class="flex gap-1.5">
              <DatePicker.MonthSelect class={selectCls} />
              <DatePicker.YearSelect class={selectCls} />
            </div>
            <DatePicker.NextButton class="{iconBtnCls} h-7 w-7" aria-label="Next month">
              <BackIcon class="h-[18px] w-[18px] rotate-180" />
            </DatePicker.NextButton>
          </div>
          {#each months as month (month.value.toString())}
            <DatePicker.Grid class="w-full border-collapse select-none">
              <DatePicker.GridHead>
                <DatePicker.GridRow class="flex">
                  {#each weekdays as day, i (i)}
                    <DatePicker.HeadCell class="w-9 text-center text-xs font-normal text-muted">
                      {day.slice(0, 2)}
                    </DatePicker.HeadCell>
                  {/each}
                </DatePicker.GridRow>
              </DatePicker.GridHead>
              <DatePicker.GridBody>
                {#each month.weeks as weekDates, wi (wi)}
                  <DatePicker.GridRow class="flex w-full">
                    {#each weekDates as weekDate (weekDate.toString())}
                      <DatePicker.Cell date={weekDate} month={month.value} class="p-0 text-center">
                        <DatePicker.Day
                          class="flex h-9 w-9 items-center justify-center rounded-sm text-sm text-ivory hover:bg-dusk-2 data-[disabled]:pointer-events-none data-[disabled]:opacity-30 data-[outside-month]:text-faint data-[selected]:bg-ember data-[selected]:font-semibold data-[selected]:text-ember-ink data-[today]:underline data-[today]:decoration-ember data-[today]:decoration-2 data-[today]:underline-offset-2"
                        />
                      </DatePicker.Cell>
                    {/each}
                  </DatePicker.GridRow>
                {/each}
              </DatePicker.GridBody>
            </DatePicker.Grid>
          {/each}
        {/snippet}
      </DatePicker.Calendar>
    </DatePicker.Content>
  </DatePicker.Portal>
</DatePicker.Root>
