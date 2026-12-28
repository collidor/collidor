// oxlint-disable typescript/no-explicit-any
import {
  descriptorToFormTree,
  flattenFieldNodes,
  getAt,
  indexFieldNodes,
  parsePath,
  type FormIssue,
  type FormNode,
  type FormNodeTree,
  type FormSource,
} from "@collidor/struct/form";

export type StructFormWidgetType =
  | "text"
  | "number"
  | "stepper"
  | "slider"
  | "range"
  | "switch"
  | "select"
  | "combobox"
  | "textarea"
  | "table"
  | "list"
  | "tags"
  | (string & {});

export interface StructFormField {
  key: string;
  path?: string;
  label?: string;
  description?: string;
  placeholder?: string;
  widget?: StructFormWidgetType;
  widgetProps?: Record<string, unknown>;
  required?: boolean;
  /** Resolved against the current values by the form tree (`disabledWhen`, `readonlyWhen`, `hiddenWhen`). */
  disabled?: boolean;
  readonly?: boolean;
  hidden?: boolean;
  helpText?: string;
  /** Grid columns this field takes when it sits in a `grid` layout. */
  colSpan?: number;
  /** For a field with `derive`: its value right now (shown instead of the stored one). */
  derivedValue?: unknown;
  defaultValue?: unknown;
  type?: string;
  options?: Array<{ value: string | number; label: string; description?: string }>;
  dataSource?: any;
  virtual?: any;
  pagination?: any;
  collectionView?: any;
  descriptor?: unknown;
  /** Nested object fields. Their `path` is relative to the form root. */
  children?: any[];
  /** Template for one array item; `[]` in its paths stands for the item index. */
  item?: StructFormField;
}

/** Identity of a field in its form's values: its path, or its key for flat fields. */
export function fieldId(field: { key: string; path?: string }): string {
  return field.path ?? field.key;
}

// ---------------------------------------------------------------------------
// Form sources: anything that can describe a form, adapted to what a controller needs
// ---------------------------------------------------------------------------

/**
 * Gives every node an id and every field a path, so hand-written trees work like the ones
 * struct builds: layout containers need an id to hold step and tab state.
 *
 * A node that has them already, and children that need nothing, is returned as it is: a tree from
 * struct keeps the identity of its nodes, so a renderer can tell which of them did not change.
 */
export function normalizeNodes(nodes: any[] | undefined, prefix = ""): FormNode[] {
  if (!nodes) return [];
  const normalized = nodes.map((node) => normalizeNode(node, prefix));
  return normalized.every((node, index) => node === nodes[index])
    ? (nodes as FormNode[])
    : normalized;
}

function normalizeNode(node: any, prefix: string): FormNode {
  if (!node || typeof node !== "object") return node;
  const key = node.key ?? "";
  const path = node.path ?? key;
  const id = node.id ?? (node.kind === "field" ? path : `${prefix}/${key}`);
  const children = Array.isArray(node.children) ? normalizeNodes(node.children, id) : node.children;
  if (path === node.path && id === node.id && children === node.children) return node;

  const copy: any = { ...node, path, id };
  if (Array.isArray(node.children)) copy.children = children;
  // not enumerable on the original, so the spread dropped it
  if (typeof node.resolveItem === "function") {
    Object.defineProperty(copy, "resolveItem", { value: node.resolveItem, enumerable: false });
  }
  return copy as FormNode;
}

function treeOf(nodes: FormNode[]): FormNodeTree {
  return { nodes, fieldsByKey: indexFieldNodes(nodes) };
}

const isEmpty = (value: unknown) =>
  value === undefined ||
  value === null ||
  value === "" ||
  (Array.isArray(value) && value.length === 0);

/** The fallback check for sources that cannot validate: required fields must not be empty. */
function requiredIssues(tree: FormNodeTree, values: unknown): FormIssue[] {
  const issues: FormIssue[] = [];
  for (const field of flattenFieldNodes(tree.nodes)) {
    if (!field.required || field.children?.length) continue;
    if (field.path.includes("[]")) continue;
    if (isEmpty(getAt(values, field.path))) {
      issues.push({
        path: parsePath(field.path) as Array<string | number>,
        message: `${field.label || field.key} is required`,
      });
    }
  }
  return issues;
}

function validatorOf(
  schema: any,
  treeOf_: (values: Record<string, unknown>) => FormNodeTree,
): FormSource["safeParse"] {
  if (typeof schema.safeParse === "function") {
    return (value) => schema.safeParse(value);
  }
  const run =
    typeof schema?.["~standard"]?.validate === "function"
      ? (value: unknown) => schema["~standard"].validate(value)
      : typeof schema.validate === "function"
        ? (value: unknown) => schema.validate(value)
        : undefined;
  return (value) => {
    if (run) {
      try {
        const result = run(value);
        if (result && typeof (result as any).then === "function") {
          console.warn(
            "[ui-struct-form] Asynchronous schema validation is not supported; treating the value as valid.",
          );
          return { success: true, data: value };
        }
        const issues = (result as any)?.issues;
        if (Array.isArray(issues) && issues.length > 0) {
          return {
            success: false,
            issues: issues.map((i: any) => ({ message: i.message, path: i.path })),
          };
        }
        return { success: true, data: value };
      } catch (err) {
        console.error("Error in schema validation:", err);
      }
    }
    const issues = requiredIssues(treeOf_((value ?? {}) as Record<string, unknown>), value);
    return issues.length > 0 ? { success: false, issues } : { success: true, data: value };
  };
}

/**
 * Adapts what a consumer assigns to `.schema` to a FormSource: a struct form schema, any
 * object with `toFormTree`, or a plain `{ descriptor: { fields } }`. Validation uses the schema's
 * own `safeParse`, else Standard Schema `~standard.validate`, else `validate`, else a required check.
 */
export function toFormSource(schema: unknown): FormSource | null {
  if (!schema || typeof schema !== "object") return null;
  const s = schema as any;
  if (typeof s.toFormTree === "function") {
    let last: { tree: FormNodeTree | undefined; result: FormNodeTree } | undefined;
    const toFormTree = (values: Record<string, unknown>, context?: any): FormNodeTree => {
      const tree = s.toFormTree(values, context);
      if (last && last.tree === tree) return last.result;
      const nodes = normalizeNodes(tree?.nodes);
      const result = tree && nodes === tree.nodes && tree.fieldsByKey ? tree : treeOf(nodes);
      last = { tree, result };
      return result;
    };
    return { toFormTree, safeParse: validatorOf(s, (v) => toFormTree(v)) };
  }
  if (s.descriptor?.fields) {
    const tree = descriptorToFormTree(s.descriptor);
    const toFormTree = () => tree;
    return { toFormTree, safeParse: validatorOf(s, toFormTree) };
  }
  return null;
}

/** A source for a bare list of field descriptors (the `.fields` property). */
export function fieldsToSource(fields: StructFormField[]): FormSource {
  const nodes = normalizeNodes(fields.map((field) => ({ ...field, kind: "field" })));
  const toFormTree = () => treeOf(nodes);
  return { toFormTree, safeParse: validatorOf({}, toFormTree) };
}
