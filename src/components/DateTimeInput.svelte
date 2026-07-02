<script lang="ts">
  import { formatTypedDateTime, parseTypedDateTime, toTypedDigits } from "../lib/datetime";

  /**
   * Single date+time field, typed as 12 continuous digits (DDMMYYYYHHMM) with
   * no need to tab between segments — separators are inserted as you go and
   * the value commits as soon as the 12th digit lands. Managed imperatively
   * (not via bind:value) since the masked-input caret handling is inherently
   * DOM-driven, same as the original.
   */
  interface Props {
    id?: string;
    date: string;
    time: string;
  }
  let { id, date = $bindable(), time = $bindable() }: Props = $props();

  let lastDigits = toTypedDigits(date, time);

  function setInitialValue(node: HTMLInputElement) {
    node.value = formatTypedDateTime(lastDigits);
  }

  function onInput(e: Event) {
    const input = e.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, "").slice(0, 12);
    input.value = formatTypedDateTime(digits);
    input.setSelectionRange(input.value.length, input.value.length);
    const parsed = parseTypedDateTime(digits);
    if (parsed) {
      date = parsed.date;
      time = parsed.time;
      lastDigits = digits;
    }
  }
  function onBlur(e: Event) {
    const input = e.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, "").slice(0, 12);
    if (!parseTypedDateTime(digits)) input.value = formatTypedDateTime(lastDigits); // revert incomplete/invalid
  }
</script>

<input
  {id}
  use:setInitialValue
  type="text"
  inputmode="numeric"
  placeholder="DD.MM.YYYY HH:MM"
  oninput={onInput}
  onblur={onBlur}
/>
