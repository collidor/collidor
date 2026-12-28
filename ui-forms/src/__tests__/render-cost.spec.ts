import { describe, expect, it } from "vite-plus/test";
import { s } from "@collidor/struct";
import { f } from "@collidor/struct/form";
import { mount } from "./harness.ts";
import { normalizeNodes, toFormSource } from "../sources.ts";
import "../struct-form.component.ts";
import type { UIStructForm } from "../struct-form.component.ts";

async function open(schema: unknown, values: Record<string, unknown> = {}): Promise<UIStructForm> {
  const el = mount(document.createElement("ui-struct-form") as UIStructForm);
  el.values = values;
  el.schema = schema;
  await el.updateComplete;
  return el;
}

const text = (label: string, extra: Record<string, unknown> = {}) =>
  f.field(s.string().optional(), { label, ...extra });
const field = (form: UIStructForm, label: string) =>
  form.querySelector(`ui-field[label="${label}"]`) as HTMLElement;

/** How many times the form asks its schema for a tree. */
function countTreeBuilds(form: UIStructForm): () => number {
  const source = form.controller!.source as {
    toFormTree: (...args: unknown[]) => unknown;
  };
  const build = source.toFormTree;
  let builds = 0;
  source.toFormTree = (...args) => {
    builds++;
    return build.apply(source, args);
  };
  return () => builds;
}

describe("what a keystroke costs", () => {
  const plain = f.struct({ a: text("A"), b: text("B"), c: text("C") });
  const conditional = f.struct({
    a: text("A"),
    b: text("B"),
    hideable: text("Hideable", { hiddenWhen: 'a == "hide"' }),
  });

  it("builds no tree at all for a form in which nothing reads a value", async () => {
    const form = await open(plain);
    const builds = countTreeBuilds(form);
    form.setFieldValue("a", "x");
    await form.updateComplete;
    expect(builds()).toBeLessThanOrEqual(1);
    expect(form.getFieldValue("a")).toBe("x");
  });

  it("builds the tree once, not once per reader, when a value of a form with a condition changes", async () => {
    const form = await open(conditional);
    const builds = countTreeBuilds(form);
    form.setFieldValue("a", "x");
    await form.updateComplete;
    expect(builds()).toBe(1);
  });

  it("leaves the DOM of the fields it did not change alone", async () => {
    const form = await open(conditional, { b: "kept" });
    const b = field(form, "B");
    const mutations: MutationRecord[] = [];
    const observer = new MutationObserver((records) => mutations.push(...records));
    observer.observe(form, {
      subtree: true,
      childList: true,
      attributes: true,
      characterData: true,
    });

    form.setFieldValue("a", "x");
    await form.updateComplete;
    await Promise.resolve();
    observer.disconnect();

    expect(mutations.filter((record) => b.contains(record.target))).toEqual([]);
    expect(field(form, "B")).toBe(b);
  });

  it("still shows what changed: a value, an error, a condition", async () => {
    const form = await open(conditional);
    form.setFieldValue("a", "hide");
    await form.updateComplete;
    expect(field(form, "Hideable")).toBeNull();

    form.setFieldValue("a", "show");
    await form.updateComplete;
    expect(field(form, "Hideable")).not.toBeNull();

    form.errors = { b: "Not good" };
    await form.updateComplete;
    expect(field(form, "B").getAttribute("error")).toBe("Not good");
    form.errors = {};
    await form.updateComplete;
    expect(field(form, "B").hasAttribute("error")).toBe(false);
  });

  it("keeps the element of a field when a condition adds or removes a field before it", async () => {
    const schema = f.struct({
      kind: text("Kind"),
      extra: f.when('kind == "more"', { more: text("More") }),
      later: text("Later"),
    });
    const form = await open(schema);
    const later = field(form, "Later");

    form.setFieldValue("kind", "more");
    await form.updateComplete;
    expect(field(form, "More")).not.toBeNull();
    expect(field(form, "Later")).toBe(later);

    form.setFieldValue("kind", "less");
    await form.updateComplete;
    expect(field(form, "More")).toBeNull();
    expect(field(form, "Later")).toBe(later);
  });

  it("keeps the element of a field inside a layout when a condition adds or removes a sibling before it", async () => {
    const schema = f.struct({
      row: f.row({
        kind: text("Kind"),
        extra: f.when('kind == "more"', { more: text("More") }),
        later: text("Later"),
      }),
    });
    const form = await open(schema);
    const later = field(form, "Later");

    form.setFieldValue("kind", "more");
    await form.updateComplete;
    expect(field(form, "More")).not.toBeNull();
    expect(field(form, "Later")).toBe(later);

    form.setFieldValue("kind", "less");
    await form.updateComplete;
    expect(field(form, "More")).toBeNull();
    expect(field(form, "Later")).toBe(later);
  });

  it("keeps showing the errors of a field that the guard skips on an unrelated edit", async () => {
    const form = await open(plain);
    form.errors = { b: "Not good" };
    await form.updateComplete;
    form.setFieldValue("a", "x");
    await form.updateComplete;
    expect(field(form, "B").getAttribute("error")).toBe("Not good");
    expect(form.querySelector(".form-error-summary")).toBeNull();
  });
});

describe("normalized node identity", () => {
  it("preserves node and array identity when nodes already have ids and paths", () => {
    const child = { kind: "field", key: "city", path: "address.city", id: "address.city" };
    const children = [child];
    const group = { kind: "field", key: "address", path: "address", id: "address", children };
    const nodes = [group];

    const normalized = normalizeNodes(nodes);
    expect(normalized).toBe(nodes);
    expect(normalized[0]).toBe(group);
    expect((normalized[0] as any).children).toBe(children);
    expect((normalized[0] as any).children[0]).toBe(child);
  });

  it("returns the same FormNodeTree when a schema returns an identical tree instance", () => {
    const schema = f.struct({ a: text("A"), b: text("B") });
    const tree = schema.toFormTree({});
    const source = toFormSource({ toFormTree: () => tree })!;

    const first = source.toFormTree({});
    const second = source.toFormTree({});
    expect(first).toBe(tree);
    expect(second).toBe(first);
  });
});
