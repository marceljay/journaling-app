<script lang="ts">
  import { getContext } from "svelte";
  import type { HTMLInputAttributes } from "svelte/elements";
  import { FIELD, type FieldContext } from "./field";

  /**
   * A bare text input for use inside `ControlShell`: no border, fill or
   * padding of its own (the shell has them), and it reads the enclosing
   * `Field` for its id, description and invalid state. `text-base` is
   * deliberate — anything under 16px makes iOS zoom the page on focus.
   *
   * `value` is bound by hand rather than with `bind:value` because Svelte
   * refuses `bind:value` on an input whose `type` is dynamic.
   */
  interface Props extends Omit<HTMLInputAttributes, "value"> {
    value?: string;
    ref?: HTMLInputElement | null;
    type?: "text" | "search" | "number" | "password";
  }
  let {
    value = $bindable(""),
    ref = $bindable(null),
    type = "text",
    id,
    class: className = "",
    ...rest
  }: Props = $props();

  const field = getContext<FieldContext | undefined>(FIELD);
</script>

<input
  {...rest}
  bind:this={ref}
  {type}
  id={id ?? field?.id}
  aria-describedby={rest["aria-describedby"] ?? field?.describedBy}
  aria-invalid={rest["aria-invalid"] ?? (field?.invalid || undefined)}
  data-slot="input"
  class="m-0 w-auto min-w-0 flex-1 border-none bg-transparent p-0.5 text-base shadow-none outline-none focus-visible:border-none focus-visible:shadow-none {className}"
  {value}
  oninput={(e) => {
    value = e.currentTarget.value;
    rest.oninput?.(e);
  }}
/>
