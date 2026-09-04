/**
 * Context shared by `Field` with the control it labels. `TextInput` reads it;
 * a plain `<input>` gets the same values as snippet params from `Field`.
 */
export const FIELD = Symbol("field");

export interface FieldContext {
  /** id the label points at; put it on the focusable element. */
  readonly id: string;
  /** Space-separated ids of the hint and error, or undefined when neither is shown. */
  readonly describedBy: string | undefined;
  readonly invalid: boolean;
}
