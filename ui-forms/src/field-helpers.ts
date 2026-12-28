import { nothing } from "lit";
import { descriptorFieldNodes } from "@collidor/struct/form";
import { TEXT_INPUT_TYPES } from "./form-helpers.ts";
import type { StructFormField } from "./sources.ts";

// Pure rules about one field: what its node says about editing, which control it gets, how a
// control's raw value maps to the form's value. Nothing here reads the form.

/** Fields for a row of a list whose field carries no row template (hand-written trees). */
export function fallbackItemNodes(field: StructFormField): any[] {
  const desc = (field as any).descriptor;
  const itemFields = desc?.items?.fields ?? desc?.items?.descriptor?.fields;
  if (itemFields) {
    return descriptorFieldNodes(itemFields as Record<string, any>);
  }
  const props = (field.widgetProps || {}) as Record<string, any>;
  const columns: any[] = Array.isArray(props.columns) ? props.columns : [];
  return columns
    .filter((col) => col.key !== "__actions")
    .map((col) => ({
      kind: "field",
      key: col.key,
      path: col.key,
      id: col.key,
      label: col.label || col.key,
      widget: col.widget || (col.type === "number" ? "number" : "text"),
      widgetProps: {},
      required: false,
      type: col.type,
    }));
}

/**
 * What the node says about editing a field. `disabled` and `readonly` come from the form tree
 * (already resolved against the current values); `widgetProps.disabled` stays honoured.
 *
 * @collidor/ui supports `readonly` on <ui-input> only (the textarea is native). Every other
 * component has `disabled` and nothing else, so a readonly field there is rendered disabled AND
 * `aria-readonly="true"`: the user can read it but cannot change it. Lists, tables and tags have
 * no such state at all, so a locked one simply offers no add / edit / delete.
 */
export function editState(field: StructFormField): {
  disabled: boolean;
  readonly: boolean;
  locked: boolean;
} {
  const disabled = Boolean(
    field.disabled || (field.widgetProps as Record<string, unknown> | undefined)?.disabled,
  );
  const readonly = Boolean(field.readonly);
  return { disabled, readonly, locked: disabled || readonly };
}

export function widgetKind(field: StructFormField): string {
  return field.collectionView?.mode === "combobox" ? "combobox" : field.widget || "text";
}

/** What an `<input type=date|datetime-local>` shows for a form value (a Date, or a string). */
export function toDateInput(value: unknown, withTime: boolean): string {
  if (value === undefined || value === null || value === "") return "";
  const date = value instanceof Date ? value : new Date(String(value));
  const text = String(value);
  if (!(value instanceof Date)) {
    if (!withTime && /^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
    if (
      withTime &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(text) &&
      !/(Z|[+-]\d{2}:?\d{2})$/.test(text)
    )
      return text.slice(0, 16);
  }
  if (Number.isNaN(date.getTime())) return "";
  if (!withTime) return date.toISOString().slice(0, 10); // date-only values round-trip through UTC
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * What the form should hold for what a widget reported: numbers stay numbers, `s.date()` fields
 * get a Date back (a string would fail validation), date-like strings stay strings.
 */
export function toModel(field: StructFormField | undefined, raw: unknown): unknown {
  if (!field || typeof raw !== "string") return raw;
  const widget = widgetKind(field);
  if (widget === "number" || widget === "stepper" || widget === "slider" || widget === "range") {
    if (raw.trim() === "") return undefined;
    const n = Number(raw);
    return Number.isNaN(n) ? raw : n;
  }
  if (widget === "date" || widget === "datetime") {
    if (field.type === "date") {
      if (raw === "") return undefined;
      const d = new Date(raw);
      return Number.isNaN(d.getTime()) ? raw : d;
    }
  }
  return raw;
}

/** The real `<input type>` for a text-like widget; anything unknown is plain text. */
export function inputType(field: StructFormField, widget: string): string {
  if (widget === "password") return "password";
  if (widget === "date") return "date";
  if (widget === "datetime") return "datetime-local";
  if (widget === "color") return "color";
  const props = field.widgetProps ?? {};
  const wanted = props.inputType ?? props.type;
  return typeof wanted === "string" && TEXT_INPUT_TYPES.includes(wanted) ? wanted : "text";
}

/** `minItems` / `maxItems` of a list: the widget config first, else the schema's own bounds. */
export function itemBounds(
  field: StructFormField,
  props: Record<string, unknown>,
): { min: number; max: number | undefined } {
  const descriptor = (field as any).descriptor as
    | { minItems?: number; maxItems?: number }
    | undefined;
  const min = typeof props.minItems === "number" ? props.minItems : descriptor?.minItems;
  const max = typeof props.maxItems === "number" ? props.maxItems : descriptor?.maxItems;
  return { min: min ?? 0, max };
}

/**
 * The virtual-scroll setting for a table, list or combobox, as the UI components take it: `false`,
 * `true`, or a config object. It has to be set as a property: as an attribute these components
 * parse it as JSON, get nothing, and fail.
 */
export function virtualOf(
  field: StructFormField,
  props: Record<string, unknown>,
): boolean | Record<string, unknown> {
  const config = field.virtual ?? props.virtual;
  if (config === undefined || config === null || config === false) return false;
  if (typeof config === "object")
    return (config as { enabled?: boolean }).enabled === false
      ? false
      : (config as Record<string, unknown>);
  return Boolean(config);
}

/** Title of an item in an editable list: `{key}` template, a property name, else the first text. */
export function itemTitle(spec: unknown, item: unknown, index: number): string {
  const record = (item && typeof item === "object" ? item : { value: item }) as Record<
    string,
    unknown
  >;
  const text = (v: unknown) => (v === undefined || v === null ? "" : String(v));
  if (typeof spec === "string" && spec.includes("{")) {
    return spec.replace(/\{([^}]+)\}/g, (_, k: string) => text(record[k.trim()]));
  }
  if (typeof spec === "string" && spec in record) return text(record[spec]);
  const first = Object.values(record).find((v) => typeof v === "string" || typeof v === "number");
  return first !== undefined ? String(first) : `Item ${index + 1}`;
}

export function attrIfDefined(value: unknown): unknown {
  return typeof value === "number" || typeof value === "string" ? value : nothing;
}

export type FieldOption = {
  value: string | number;
  label: string;
  description?: string;
};

/**
 * The options a field offers: what its data source fetched (`fetched`), else the node's own
 * options, `widgetProps.options`, or the values of an enum.
 */
export function resolveFieldOptions(
  field: StructFormField,
  props: Record<string, unknown>,
  fetched?: unknown[],
): FieldOption[] {
  if (Array.isArray(fetched) && fetched.length > 0) {
    return fetched as FieldOption[];
  }
  // The node's own options follow the other fields (cascading choices). An empty list is an
  // answer too ("no cities for this country"), so it must not fall back to static props.
  if (Array.isArray(field.options)) {
    return field.options;
  }
  if (Array.isArray(props.options) && props.options.length > 0) {
    return props.options as any[];
  }
  const descriptor = (field as any).descriptor;
  if (descriptor?.kind === "enum" && Array.isArray(descriptor.values)) {
    return descriptor.values.map((v: any) => ({
      value: String(v),
      label: descriptor.labels?.[String(v)] || String(v),
    }));
  }
  return [];
}
