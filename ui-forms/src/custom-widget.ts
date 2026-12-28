import { html, nothing, type TemplateResult } from "lit";
import { html as staticHtml, unsafeStatic } from "lit/static-html.js";
import {
  mountComponent,
  type StructFormComponent,
  type StructFormComponentContext,
} from "./components.ts";
import type { DataSourceController } from "./data-sources.ts";
import { editState, resolveFieldOptions, widgetKind } from "./field-helpers.ts";
import type { StructFormHost } from "./host.ts";
import { fieldId, type StructFormField } from "./sources.ts";

/** A custom element tag a component may name: lowercase, with at least one dash. */
const VALID_TAG = /^[a-z][a-z0-9._-]*-[a-z0-9._-]*$/;

/**
 * Fields rendered by a registered component (`form.components`): a function that mounts into a
 * container, or the tag of a custom element. A component is picked by `widgetProps.as`, by
 * `widgetProps.name` of a `custom` widget, or by the widget name.
 */
export class CustomWidgets {
  #host: StructFormHost;
  #ds: DataSourceController;

  constructor(host: StructFormHost, ds: DataSourceController) {
    this.#host = host;
    this.#ds = ds;
  }

  #hasComponent(name: unknown): name is string {
    return (
      typeof name === "string" &&
      Boolean(this.#host.element.components) &&
      Object.prototype.hasOwnProperty.call(this.#host.element.components, name)
    );
  }

  resolve(field: StructFormField): StructFormComponent | undefined {
    const components = this.#host.element.components;
    if (!components) return undefined;
    const widget = widgetKind(field);
    const props = (field.widgetProps || {}) as Record<string, unknown>;
    if (this.#hasComponent(props.as)) return components[props.as];
    if (widget === "custom" && this.#hasComponent(props.name)) {
      return components[props.name];
    }
    if (this.#hasComponent(widget)) return components[widget];
    return undefined;
  }

  render(
    component: StructFormComponent,
    field: StructFormField,
    value: unknown,
    props: Record<string, unknown>,
  ): TemplateResult | typeof nothing {
    const key = fieldId(field);
    const { disabled, readonly } = editState(field);
    const error =
      this.#host.errorOf(key) || (field.path ? this.#host.errorOf(field.path) : undefined);
    const cached = this.#ds.get(key);

    const ctx: StructFormComponentContext = {
      key,
      field,
      value,
      props,
      config:
        props.config && typeof props.config === "object"
          ? (props.config as Record<string, unknown>)
          : undefined,
      options: resolveFieldOptions(field, props, this.#ds.get(fieldId(field))?.items),
      error,
      invalid: Boolean(error),
      disabled,
      readonly,
      required: Boolean(field.required),
      loading: Boolean(cached?.loading || (field as any).loading),
      onChange: (next) => this.#host.setFieldValue(key, next),
      form: this.#host.element,
    };

    if (typeof component === "function") {
      return html`${mountComponent(component, ctx)}`;
    }

    if (!VALID_TAG.test(component)) {
      console.warn(`[UIStructForm] Invalid custom component tag "${component}" for field "${key}"`);
      return nothing;
    }

    const tag = unsafeStatic(component);
    return staticHtml`<${tag}
        data-key=${key}
        label=${field.label || field.key}
        placeholder=${field.placeholder || (props.placeholder as string) || ""}
        .value=${ctx.value}
        .field=${field}
        .props=${props}
        .config=${ctx.config}
        .options=${ctx.options}
        .error=${ctx.error}
        ?invalid=${ctx.invalid}
        ?disabled=${ctx.disabled}
        ?readonly=${ctx.readonly}
        ?required=${ctx.required}
        ?loading=${ctx.loading}
        @change=${(e: Event) => {
          const detail = (e as CustomEvent<{ value?: unknown }>).detail;
          if (detail && typeof detail === "object" && "value" in detail) {
            ctx.onChange(detail.value);
            return;
          }
          const target = e.currentTarget as HTMLElement & { value?: unknown };
          if ("value" in target) ctx.onChange(target.value);
        }}
      ></${tag}>`;
  }
}
