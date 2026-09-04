<script lang="ts">
  import { setContext, type Snippet } from "svelte";
  import { FIELD, type FieldContext } from "./field";

  /**
   * Label + optional hint + optional error around one control. Generates the
   * id, wires `<label for>`, and hands `{ id, describedBy, invalid }` to the
   * control — through context (`TextInput` reads it) and as snippet params
   * (for a plain `<input>`/`<textarea>` or a component that takes `id`).
   *
   * Renders no wrapper element: the label keeps the `.field-label` top margin
   * that spaces every field in the app today, so converting a call site
   * changes nothing visually. A margin-free variant was rejected for now —
   * it would have meant re-spacing every form in the same commit.
   */
  interface Props {
    label: string;
    /** Override the generated id (e.g. to keep an existing anchor). */
    id?: string;
    hint?: string;
    error?: string;
    /** Extra classes for the label element. */
    class?: string;
    children: Snippet<[FieldContext]>;
  }
  let { label, id: idProp, hint, error, class: className = "", children }: Props = $props();

  const uid = $props.id();
  const id = $derived(idProp ?? `${uid}-control`);
  const hintId = `${uid}-hint`;
  const errorId = `${uid}-error`;

  const ctx: FieldContext = {
    get id() {
      return id;
    },
    get describedBy() {
      const ids = [hint ? hintId : "", error ? errorId : ""].filter(Boolean);
      return ids.length ? ids.join(" ") : undefined;
    },
    get invalid() {
      return Boolean(error);
    },
  };
  setContext(FIELD, ctx);
</script>

<label class="field-label {className}" for={id} data-slot="field-label">{label}</label>
{@render children(ctx)}
{#if hint}
  <p id={hintId} class="muted small mt-1" data-slot="field-hint">{hint}</p>
{/if}
{#if error}
  <p id={errorId} class="error mt-1" role="alert" data-slot="field-error">{error}</p>
{/if}
