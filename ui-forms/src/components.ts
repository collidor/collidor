import { AsyncDirective, directive } from "lit/async-directive.js";
import type { StructFormField } from "./sources.ts";
import type { UIStructForm } from "./struct-form.component.ts";

export interface StructFormComponentContext<TValue = unknown> {
  /** Field path/key (e.g. `address.zip` or `items[0].name`). */
  key: string;
  /** Normalized field node from the form tree. */
  field: StructFormField;
  /** Current field value. */
  value: TValue;
  /** Raw widget props from the schema/widget builder. */
  props: Record<string, unknown>;
  /** Custom widget config (`props.config` when using `custom({ name, config })`). */
  config: Record<string, unknown> | undefined;
  /** Resolved options (from dataSource, field.options, props.options, or enum). */
  options: Array<{
    value: string | number;
    label: string;
    description?: string;
  }>;
  /** Current validation error message, if any. */
  error: string | undefined;
  invalid: boolean;
  disabled: boolean;
  readonly: boolean;
  required: boolean;
  loading: boolean;
  /** Updates this field's value in the form controller. */
  onChange: (value: TValue) => void;
  /** Reference to the host form element. */
  form: UIStructForm<any>;
}

export type StructFormComponent<TValue = any> =
  | string
  | ((container: HTMLElement, ctx: StructFormComponentContext<TValue>) => void | (() => void));

class MountComponentDirective extends AsyncDirective {
  #host?: HTMLDivElement;
  #cleanup?: () => void;
  #lastFn?: (container: HTMLElement, ctx: StructFormComponentContext) => void | (() => void);
  #lastCtx?: StructFormComponentContext;

  render(
    fn: (container: HTMLElement, ctx: StructFormComponentContext) => void | (() => void),
    ctx: StructFormComponentContext,
  ) {
    if (!this.#host) {
      this.#host = document.createElement("div");
      this.#host.style.display = "contents";
    }
    if (this.#lastFn && this.#lastFn !== fn) {
      this.#cleanup?.();
      this.#cleanup = undefined;
    }
    this.#lastFn = fn;
    this.#lastCtx = ctx;
    const teardown = fn(this.#host, ctx);
    if (typeof teardown === "function") this.#cleanup = teardown;
    return this.#host;
  }

  override reconnected() {
    if (this.#host && this.#lastFn && this.#lastCtx) {
      const teardown = this.#lastFn(this.#host, this.#lastCtx);
      if (typeof teardown === "function") this.#cleanup = teardown;
    }
  }

  override disconnected() {
    this.#cleanup?.();
    this.#cleanup = undefined;
  }
}

/** Mounts a function component into a host element that survives re-renders. */
export const mountComponent = directive(MountComponentDirective);

export type StructFormComponents = Record<string, StructFormComponent>;
