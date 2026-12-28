/** One row of a key / value (record) editor. */
export interface KvRow {
  id: number;
  key: string;
  /** The typed value (for the JSON kind, the parsed text). */
  value: unknown;
  /** The JSON kind keeps what the user typed, valid or not. */
  text: string;
  touched: boolean;
  jsonInvalid: boolean;
  message?: string;
}

/** Structural equality for form values: primitives, dates, arrays and plain objects. */
export function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, i) => sameValue(item, b[i]));
  }
  if (
    a &&
    b &&
    typeof a === "object" &&
    typeof b === "object" &&
    Object.getPrototypeOf(a) === Object.prototype &&
    Object.getPrototypeOf(b) === Object.prototype
  ) {
    const keys = Object.keys(a as object);
    return (
      keys.length === Object.keys(b as object).length &&
      keys.every((k) => k in (b as object) && sameValue((a as any)[k], (b as any)[k]))
    );
  }
  return false;
}

/** True when a node tree holds a `steps` / `wizard` layout anywhere. */
export function containsStepsLayout(nodes: any[]): boolean {
  for (const node of nodes) {
    if (!node || typeof node !== "object") continue;
    if (node.kind === "layout" && (node.layoutKind === "steps" || node.layoutKind === "wizard")) {
      return true;
    }
    if (Array.isArray(node.children) && containsStepsLayout(node.children)) {
      return true;
    }
  }
  return false;
}

export const TEXT_INPUT_TYPES = ["text", "email", "url", "password", "tel", "search"];
