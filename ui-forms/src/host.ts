import type { FormSession, PathScope } from "@collidor/struct/form";
import type { StructFormField } from "./sources.ts";
import type { UIStructForm } from "./struct-form.component.ts";

/**
 * What the controllers and renderers composed into <ui-struct-form> may use of the form. The
 * element builds one and hands it to each of them, so they never reach into its private state.
 */
export interface StructFormHost {
  /** The element: custom components receive it as `ctx.form`; settings such as `components` live on it. */
  readonly element: UIStructForm<any>;
  /** The controller the form renders, or null before there is one. */
  readonly session: FormSession<any> | null;
  /** The fields in the current tree. */
  readonly fields: StructFormField[];
  valueOf(path: string): unknown;
  errorOf(path: string): string | undefined;
  setFieldValue(key: string, value: unknown): void;
  /** Scope of the object that holds `field`, so sibling and `$root` / `$parent` references resolve. */
  scopeFor(field?: { key: string; path?: string }): PathScope;
  /** Path from the outermost form of a path inside this one. */
  absolute(path: string): string;
  /** Re-reads the field list after a change that may add or drop fields. */
  syncFields(): void;
  requestUpdate(): void;
  /** Dispatches one of the form's own events (`FORM_EVENTS`). */
  emit(name: string, detail: unknown): void;
  /** Runs `fn` with controller writes treated as bookkeeping: no change event, no dependency handling. */
  quietly(fn: () => void): void;
}
