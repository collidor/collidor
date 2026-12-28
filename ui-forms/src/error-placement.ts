import type { FormSession } from "@collidor/struct/form";

/**
 * Where one render put error text: the paths of fields that show their own message, the lists
 * (tables) that show the errors of their rows, and the records that show the errors of their
 * entries. An error outside all three has no visible place, and goes in the form-level summary.
 */
export class ErrorPlacement {
  #fields = new Set<string>();
  #lists = new Set<string>();
  /** Records and lists of records: they show the errors of every entry below their path. */
  #records = new Set<string>();

  /** Forget everything: call at the start of a render, before any node reports. */
  reset(): void {
    this.#fields.clear();
    this.#lists.clear();
    this.#records.clear();
  }

  field(...paths: Array<string | undefined>): void {
    for (const path of paths) if (path) this.#fields.add(path);
  }

  list(path: string): void {
    this.#lists.add(path);
  }

  record(path: string): void {
    this.#records.add(path);
  }

  /** Messages that have no field to show them: a form-level refinement, a field nothing renders. */
  unplaced(session: FormSession<any> | null): string[] {
    const out: string[] = [];
    for (const [path, messages] of Object.entries(session?.getErrors() ?? {})) {
      if (this.#fields.has(path)) continue;
      if ([...this.#lists].some((list) => path === list || path.startsWith(`${list}[`))) continue;
      if (
        [...this.#records].some(
          (base) => path.startsWith(`${base}.`) || path.startsWith(`${base}[`),
        )
      )
        continue;
      const label = path === "_root" ? undefined : session?.findField(path)?.label;
      for (const message of messages) out.push(label ? `${label}: ${message}` : message);
    }
    return out;
  }
}
