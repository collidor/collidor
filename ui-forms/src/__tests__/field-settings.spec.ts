import { describe, expect, it } from "vite-plus/test";
import { s } from "@collidor/struct";
import { f } from "@collidor/struct/form";
import { mount, record } from "./harness.ts";
import "../struct-form.component.ts";
import type { UIStructForm } from "../struct-form.component.ts";

/** Mounts a form over a real struct schema (or a hand-built tree) and waits for the first render. */
async function open(schema: unknown, values: Record<string, unknown> = {}): Promise<UIStructForm> {
  const el = mount(document.createElement("ui-struct-form") as UIStructForm);
  el.values = values;
  el.schema = schema;
  await el.updateComplete;
  return el;
}

/** A schema whose tree is exactly `nodes` (the settings struct resolves are given by hand). */
const tree = (nodes: unknown[]) => ({
  descriptor: { kind: "struct", fields: {} },
  toFormTree: () => ({ nodes, fieldsByKey: {} }),
});

const node = (key: string, extra: Record<string, unknown> = {}) => ({
  kind: "field",
  key,
  path: key,
  id: key,
  label: key,
  widget: "text",
  widgetProps: {},
  required: false,
  ...extra,
});

const el = (form: UIStructForm, key: string) =>
  form.querySelector(`[data-key="${key}"]`) as HTMLElement | null;
const fieldOf = (form: UIStructForm, label: string) =>
  form.querySelector(`ui-field[label="${label}"]`) as HTMLElement | null;

describe("field settings on hand-built nodes", () => {
  it("hidden renders nothing for the field but keeps its value", async () => {
    const form = await open(tree([node("a", { hidden: true }), node("b")]), { a: "kept", b: "x" });
    expect(el(form, "a")).toBeNull();
    expect(fieldOf(form, "a")).toBeNull();
    expect(el(form, "b")).not.toBeNull();
    expect(form.values).toMatchObject({ a: "kept" });
  });

  it("hidden also hides tables and nested groups", async () => {
    const form = await open(
      tree([
        node("rows", { widget: "table", hidden: true, widgetProps: { columns: [{ key: "n" }] } }),
        node("group", {
          hidden: true,
          children: [node("inner", { path: "group.inner", id: "group.inner" })],
        }),
      ]),
    );
    expect(form.querySelector(".form-table-wrapper")).toBeNull();
    expect(form.querySelector(".form-group")).toBeNull();
  });

  it("disabled / readonly / required reach each widget", async () => {
    const form = await open(
      tree([
        node("t", { disabled: true, required: true }),
        node("r", { readonly: true }),
        node("area", { widget: "textarea", readonly: true }),
        node("areaOff", { widget: "textarea", disabled: true }),
        node("n", { widget: "number", readonly: true }),
        node("sl", { widget: "slider", disabled: true }),
        node("sw", { widget: "switch", readonly: true }),
        node("se", { widget: "select", readonly: true, options: [{ value: "a", label: "A" }] }),
        node("co", { widget: "combobox", disabled: true, options: [{ value: "a", label: "A" }] }),
      ]),
    );
    // <ui-input> has a real readonly
    expect(el(form, "t")!.hasAttribute("disabled")).toBe(true);
    expect(fieldOf(form, "t")!.hasAttribute("required")).toBe(true);
    expect(el(form, "r")!.hasAttribute("readonly")).toBe(true);
    expect(el(form, "r")!.hasAttribute("disabled")).toBe(false);
    // the textarea is native
    expect((el(form, "area") as HTMLTextAreaElement).readOnly).toBe(true);
    expect((el(form, "areaOff") as HTMLTextAreaElement).disabled).toBe(true);
    // the others only have `disabled`: readonly means disabled + aria-readonly
    for (const key of ["n", "sw", "se"]) {
      expect(el(form, key)!.hasAttribute("disabled"), key).toBe(true);
      expect(el(form, key)!.getAttribute("aria-readonly"), key).toBe("true");
    }
    expect(el(form, "sl")!.hasAttribute("disabled")).toBe(true);
    expect(el(form, "sl")!.hasAttribute("aria-readonly")).toBe(false);
    expect(el(form, "co")!.hasAttribute("disabled")).toBe(true);
  });

  it("shows the description and the help text in the helper line, and the placeholder", async () => {
    const form = await open(
      tree([node("a", { description: "About", helpText: "More help", placeholder: "type" })]),
    );
    const field = fieldOf(form, "a")!;
    expect(field.getAttribute("helper")).toBe("About - More help");
    expect(el(form, "a")!.getAttribute("placeholder")).toBe("type");
    const onlyHelp = await open(tree([node("b", { helpText: "Only help" })]));
    expect(fieldOf(onlyHelp, "b")!.getAttribute("helper")).toBe("Only help");
  });

  it("shows the derived value, not the stored one, in a readonly control", async () => {
    const form = await open(
      tree([node("total", { widget: "number", readonly: true, derivedValue: 42 })]),
      { total: 1 },
    );
    expect(el(form, "total")!.getAttribute("value")).toBe("42");
    expect(el(form, "total")!.hasAttribute("disabled")).toBe(true);
  });

  it("a table that is disabled or readonly keeps its rows but offers no add / edit / delete", async () => {
    const rows = [{ n: "one" }, { n: "two" }];
    const table = (key: string, extra: Record<string, unknown>) =>
      node(key, {
        widget: "table",
        label: key,
        widgetProps: { columns: [{ key: "n", label: "N" }] },
        ...extra,
      });
    const form = await open(
      tree([table("free", {}), table("off", { disabled: true }), table("ro", { readonly: true })]),
      {
        free: rows,
        off: rows,
        ro: rows,
      },
    );
    const wrappers = Array.from(form.querySelectorAll(".form-table-wrapper")) as HTMLElement[];
    expect(wrappers).toHaveLength(3);
    const [free, off, ro] = wrappers.map((w) => ({
      add: w.querySelector(".btn-table-add") !== null,
      table: w.querySelector("ui-table") as any,
    }));
    expect(free.add).toBe(true);
    expect(free.table.columns.some((c: any) => c.key === "__actions")).toBe(true);
    for (const locked of [off, ro]) {
      expect(locked.add).toBe(false);
      expect(locked.table.columns.some((c: any) => c.key === "__actions")).toBe(false);
      expect(locked.table.data).toHaveLength(2); // the rows are still shown
    }
    expect(wrappers[1].getAttribute("aria-disabled")).toBe("true");
    expect(wrappers[2].getAttribute("aria-readonly")).toBe("true");
  });

  it("tags: disabled / readonly drop the remove buttons, readonly drops the input", async () => {
    const tags = (key: string, extra: Record<string, unknown>) =>
      node(key, { widget: "tags", ...extra });
    const form = await open(
      tree([tags("free", {}), tags("off", { disabled: true }), tags("ro", { readonly: true })]),
      {
        free: ["a"],
        off: ["a"],
        ro: ["a"],
      },
    );
    const containers = Array.from(form.querySelectorAll(".tags-container")) as HTMLElement[];
    expect(containers[0].querySelector(".tag-del-btn")).not.toBeNull();
    expect(containers[1].querySelector(".tag-del-btn")).toBeNull();
    expect((containers[1].querySelector(".tag-input") as HTMLInputElement).disabled).toBe(true);
    expect(containers[2].querySelector(".tag-del-btn")).toBeNull();
    expect(containers[2].querySelector(".tag-input")).toBeNull();
    expect(containers[2].textContent).toContain("a");
  });

  it("the select and combobox show the CURRENT node options and leave a stale value alone", async () => {
    const mk = (options: unknown[]) =>
      tree([
        node("city", { widget: "combobox", options }),
        node("size", { widget: "select", options }),
      ]);
    const form = await open(mk([{ value: "a", label: "A" }]), { city: "zzz", size: "zzz" });
    expect((el(form, "city") as any).options.map((o: any) => o.value)).toEqual(["a"]);
    expect(Array.from(el(form, "size")!.querySelectorAll("option")).map((o) => o.value)).toEqual([
      "a",
    ]);
    expect(form.values).toMatchObject({ city: "zzz", size: "zzz" });
    // an empty list is an answer too
    const empty = await open(mk([]), { city: "zzz" });
    expect((el(empty, "city") as any).options).toEqual([]);
  });
});

describe("field settings from a real struct form", () => {
  const schema = f.struct({
    mode: f.field(s.string().optional(), { label: "Mode" }),
    note: f.field(s.string().optional(), { label: "Note", disabledWhen: 'mode == "locked"' }),
    memo: f.field(s.string().optional(), {
      label: "Memo",
      widget: f.textarea(),
      readonlyWhen: 'mode == "review"',
    }),
    secret: f.field(s.string().optional(), { label: "Secret", hiddenWhen: 'mode == "hide"' }),
    vat: f.field(s.string().optional(), {
      label: "VAT id",
      requiredWhen: 'mode == "business"',
      helpText: "Needed for business",
    }),
    country: f.field(s.string().optional(), { label: "Country" }),
    city: f.field(s.string().optional(), {
      label: "City",
      widget: f.combobox(),
      options: {
        by: "country",
        map: { DE: ["Berlin", "Munich"], FR: [{ value: "PAR", label: "Paris" }] },
      },
    }),
    qty: f.field(s.number().optional(), { label: "Qty" }),
    price: f.field(s.number().optional(), { label: "Price" }),
    total: f.field(s.number().optional(), { label: "Total", derive: "qty * price" }),
  });

  it("follows the other fields live", async () => {
    const form = await open(schema);
    expect(el(form, "note")!.hasAttribute("disabled")).toBe(false);
    expect(el(form, "secret")).not.toBeNull();
    expect(fieldOf(form, "VAT id")!.hasAttribute("required")).toBe(false);

    form.setFieldValue("mode", "locked");
    await form.updateComplete;
    expect(el(form, "note")!.hasAttribute("disabled")).toBe(true);

    form.setFieldValue("mode", "review");
    await form.updateComplete;
    expect(el(form, "note")!.hasAttribute("disabled")).toBe(false);
    expect((el(form, "memo") as HTMLTextAreaElement).readOnly).toBe(true);

    form.setFieldValue("secret", "xyz");
    form.setFieldValue("mode", "hide");
    await form.updateComplete;
    expect(el(form, "secret")).toBeNull();
    expect(form.values).toMatchObject({ secret: "xyz" });

    form.setFieldValue("mode", "business");
    await form.updateComplete;
    expect(el(form, "secret")).not.toBeNull();
    expect(fieldOf(form, "VAT id")!.hasAttribute("required")).toBe(true);
    expect(fieldOf(form, "VAT id")!.getAttribute("helper")).toBe("Needed for business");
  });

  it("refuses to submit a requiredWhen field that is empty, with its error", async () => {
    const form = await open(schema, { mode: "business" });
    const invalid = record(form, "ui-form-invalid");
    const submitted = record(form, "ui-form-submit");
    expect(form.submit()).toBe(false);
    await form.updateComplete;
    expect(invalid).toHaveLength(1);
    expect(submitted).toHaveLength(0);
    expect(fieldOf(form, "VAT id")!.getAttribute("error")).toBeTruthy();
    form.setFieldValue("vat", "DE123");
    expect(form.submit()).toBe(true);
  });

  it("offers the options of the current country and keeps a stale city, which then fails submit", async () => {
    const form = await open(schema, { country: "DE", city: "Berlin" });
    expect((el(form, "city") as any).options.map((o: any) => o.label)).toEqual([
      "Berlin",
      "Munich",
    ]);

    form.setFieldValue("country", "FR");
    await form.updateComplete;
    expect((el(form, "city") as any).options.map((o: any) => o.label)).toEqual(["Paris"]);
    expect(form.values).toMatchObject({ city: "Berlin" }); // not silently cleared

    expect(form.submit()).toBe(false);
    await form.updateComplete;
    expect(fieldOf(form, "City")!.getAttribute("error")).toBeTruthy();

    form.setFieldValue("city", "PAR");
    expect(form.submit()).toBe(true);
  });

  it("shows the derived total as qty and price change and submits it", async () => {
    const form = await open(schema, { qty: 2, price: 5 });
    const submitted = record<{ values: Record<string, unknown> }>(form, "ui-form-submit");
    expect(el(form, "total")!.getAttribute("value")).toBe("10");
    expect(el(form, "total")!.hasAttribute("disabled")).toBe(true);
    form.setFieldValue("price", 7);
    await form.updateComplete;
    expect(el(form, "total")!.getAttribute("value")).toBe("14");
    expect(form.submit()).toBe(true);
    expect(submitted[0].detail.values.total).toBe(14);
  });
});

describe("writing a value that is already there is a no-op", () => {
  const schema = f.struct({
    country: f.field(s.string().optional(), { label: "Country" }),
    tags: f.field(s.array(s.string()).optional(), { label: "Tags" }),
    when: f.field(s.date().optional(), { label: "When" }),
  });

  it("does not emit ui-form-change for an equal primitive, array, or date", async () => {
    const form = await open(schema, { country: "DE", tags: ["a", "b"], when: new Date(5) });
    const changes = record(form, "ui-form-change");
    form.setFieldValue("country", "DE");
    form.setFieldValue("tags", ["a", "b"]);
    form.setFieldValue("when", new Date(5));
    expect(changes).toHaveLength(0);

    form.setFieldValue("country", "FR");
    form.setFieldValue("country", "FR"); // the second report of the same value
    form.setFieldValue("tags", ["a", "c"]);
    form.setFieldValue("when", new Date(6));
    expect(changes.map((c) => (c.detail as any).fieldKey)).toEqual(["country", "tags", "when"]);
  });

  it("writing undefined to a field that has no value is a no-op too", async () => {
    const form = await open(schema);
    const changes = record(form, "ui-form-change");
    form.setFieldValue("country", undefined);
    expect(changes).toHaveLength(0);
  });

  it("compares plain objects structurally and does not confuse null, empty and missing", async () => {
    const form = await open(f.struct({ box: f.field(s.any(), { label: "Box" }) }), {
      box: { a: [1, { b: 2 }] },
    });
    const changes = record(form, "ui-form-change");
    form.setFieldValue("box", { a: [1, { b: 2 }] });
    expect(changes).toHaveLength(0);
    form.setFieldValue("box", { a: [1, { b: 3 }] });
    form.setFieldValue("box", null);
    form.setFieldValue("box", undefined);
    expect(changes).toHaveLength(3);
  });

  it("does not refetch a dependent data source for a repeated value", async () => {
    const calls: unknown[] = [];
    const dependent = f.struct({
      country: f.field(s.string().optional(), { label: "Country" }),
      city: f.field(s.string().optional(), {
        label: "City",
        widget: f.combobox(),
        dataSource: {
          type: "provider",
          key: "cities",
          params: { country: "$values.country" },
          dependsOn: ["country"],
        },
      }),
    });
    const el = mount(document.createElement("ui-struct-form") as UIStructForm);
    el.dataProviders = {
      cities: async (params) => {
        calls.push(params.country);
        return { items: [] };
      },
    };
    el.schema = dependent;
    await el.updateComplete;
    el.setFieldValue("country", "FR");
    el.setFieldValue("country", "FR");
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls).toEqual(["FR"]);
  });
});
