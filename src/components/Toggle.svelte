<script lang="ts">
  // Accessible on/off switch. Controlled: the parent owns the value and reacts
  // to `onchange`. Styled as a pill track with a sliding knob, ember when on.
  interface Props {
    checked: boolean;
    onchange: () => void;
    /** Accessible name — required since the switch shows no text of its own. */
    label: string;
    disabled?: boolean;
  }
  let { checked, onchange, label, disabled = false }: Props = $props();
</script>

<button
  type="button"
  role="switch"
  aria-checked={checked}
  aria-label={label}
  {disabled}
  onclick={onchange}
  class="relative inline-flex h-[26px] w-[46px] shrink-0 items-center rounded-full border-none p-0 transition-colors disabled:opacity-50 disabled:cursor-not-allowed {checked
    ? 'bg-ember'
    : 'bg-dusk-2'}"
>
  <span
    class="pointer-events-none absolute top-1/2 h-[20px] w-[20px] -translate-y-1/2 rounded-full bg-ivory shadow-sm transition-[left] motion-reduce:transition-none {checked
      ? 'left-[23px]'
      : 'left-[3px]'}"
  ></span>
</button>
