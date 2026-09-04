<script lang="ts">
  import type { Snippet } from "svelte";

  /**
   * The bordered box every composite control sits in. Owns border, fill,
   * radius, padding, the focus-within ring and the invalid state, so a tag
   * field, a segmented date field and a search pill all read as one kind of
   * thing. The input inside is a bare `TextInput` (or Bits UI segments); the
   * box is the field.
   *
   * Padding matches the base `input` rule in app.css exactly, so a shell with
   * one line of content is the same height as a plain input beside it. No
   * fixed height: a shell holding two rows of chips grows.
   */
  interface Props {
    class?: string;
    /** Denser padding, for a control sitting inline in a settings row. */
    compact?: boolean;
    /** Let content wrap onto more rows (tag chips). Off for segmented fields,
     *  whose parts must stay on one line. A prop rather than a class override
     *  because `flex-wrap` and `flex-nowrap` set the same property and the
     *  winner would depend on Tailwind's output order, not the call site. */
    wrap?: boolean;
    invalid?: boolean;
    children: Snippet;
  }
  let { class: className = "", compact = false, wrap = false, invalid = false, children }: Props = $props();

  // Clicking the box's own padding focuses whatever is focusable inside it,
  // so the whole field is the hit target — as it is for a plain input. Clicks
  // on a chip, a segment or a button are theirs and are left alone. An action
  // rather than `onclick`: the div is not interactive (keyboard users tab
  // straight to the input), so it should not carry a click handler in markup.
  function focusInsideOnClick(el: HTMLElement) {
    const onClick = (e: MouseEvent) => {
      if (e.target !== el) return;
      el.querySelector<HTMLElement>('input, textarea, [role="spinbutton"], [tabindex="0"]')?.focus();
    };
    el.addEventListener("click", onClick);
    return { destroy: () => el.removeEventListener("click", onClick) };
  }
</script>

<div
  use:focusInsideOnClick
  data-slot="control"
  data-invalid={invalid || undefined}
  class="flex items-center rounded-sm border border-haze bg-night-2 text-base text-ivory transition-[border-color,box-shadow] duration-150 focus-within:border-ember focus-within:shadow-[0_0_0_3px_var(--color-ember-dim)] data-[invalid]:border-danger motion-reduce:transition-none {wrap
    ? 'flex-wrap'
    : 'flex-nowrap'} {compact ? 'px-2.5 py-1.5' : 'px-[13px] py-[11px]'} {className}"
>
  {@render children()}
</div>
