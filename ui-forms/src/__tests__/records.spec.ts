import { describe, expect, it } from "vite-plus/test";
import { s } from "@collidor/struct";
import { f } from "@collidor/struct/form";
import { mount, record } from "./harness.ts";
import "../struct-form.component.ts";
import type { UIStructForm } from "../struct-form.component.ts";

async function open(schema: unknown, values: Record<string, unknown> = {}): Promise<UIStructForm> {
  const el = mount(document.createElement("ui-struct-form") as UIStructForm);
  el.values = values;
  el.schema = schema;
  await el.updateComplete;
  return el;
}

const editor = (form: UIStructForm, base: string) =>
  form.querySelector(`[data-kv="${base}"]`) as HTMLElement;
const rows = (ed: HTMLElement) => Array.from(ed.querySelectorAll(".kv-row")) as HTMLElement[];
const keyOf = (row: HTMLElement) => row.querySelector(".kv-key") as HTMLElement & { value: string };
const valueOf = (row: HTMLElement) =>
  row.querySelector(".kv-value") as HTMLElement & { value: unknown };
const type = (el: HTMLElement, value: unknown) =>
  el.dispatchEvent(
    new CustomEvent("ui-input", { detail: { value }, bubbles: true, composed: true }),
  );
const add = (ed: HTMLElement) => (ed.querySelector(".kv-add") as HTMLElement).click();

describe("record widget", () => {
  it("struct infers the keyvalue widget for a record, and the editor lists its entries in order", async () => {
    const form = await open(
      f.struct({ headers: f.field(s.record(s.string()).optional(), { label: "Headers" }) }),
      {
        headers: { b: "2", a: "1" },
      },
    );
    const ed = editor(form, "headers");
    expect(rows(ed).map((r) => keyOf(r).value)).toEqual(["b", "a"]);
    expect(valueOf(rows(ed)[1]).value).toBe("1");
    expect(ed.querySelector(".kv-add")!.textContent!.trim()).toBe("Add entry");
  });

  it("add, edit, rename in place and remove write the whole record", async () => {
    const form = await open(
      f.struct({ h: f.field(s.record(s.string()).optional(), { label: "H" }) }),
      { h: { a: "1", b: "2" } },
    );
    const changes = record(form, "ui-form-change");
    let ed = editor(form, "h");

    add(ed);
    await form.updateComplete;
    ed = editor(form, "h");
    expect(rows(ed)).toHaveLength(3);
    expect(form.getFieldValue("h")).toEqual({ a: "1", b: "2" }); // the empty-key row is not written
    type(keyOf(rows(ed)[2]), "c");
    type(valueOf(rows(ed)[2]), "3");
    expect(form.getFieldValue("h")).toEqual({ a: "1", b: "2", c: "3" });

    type(keyOf(rows(ed)[0]), "z"); // rename keeps the position
    expect(Object.entries(form.getFieldValue("h") as object)).toEqual([
      ["z", "1"],
      ["b", "2"],
      ["c", "3"],
    ]);
    expect(changes.every((c) => (c.detail as any).fieldKey === "h")).toBe(true);

    await form.updateComplete;
    (rows(editor(form, "h"))[1].querySelector(".kv-remove") as HTMLElement).click();
    expect(form.getFieldValue("h")).toEqual({ z: "1", c: "3" });
  });

  it("duplicate and empty keys are marked and not written", async () => {
    const form = await open(
      f.struct({ h: f.field(s.record(s.string()).optional(), { label: "H" }) }),
      { h: { a: "1", b: "2" } },
    );
    const changes = record(form, "ui-form-change");
    type(keyOf(rows(editor(form, "h"))[1]), "a");
    await form.updateComplete;
    expect(rows(editor(form, "h"))[1].querySelector(".kv-row-message")!.textContent).toBe(
      "Duplicate key",
    );
    type(keyOf(rows(editor(form, "h"))[1]), "");
    await form.updateComplete;
    expect(rows(editor(form, "h"))[1].querySelector(".kv-row-message")!.textContent).toBe(
      "Key is required",
    );
    expect(form.getFieldValue("h")).toEqual({ a: "1", b: "2" });
    expect(changes).toHaveLength(0);
    type(keyOf(rows(editor(form, "h"))[1]), "c");
    await form.updateComplete;
    expect(form.getFieldValue("h")).toEqual({ a: "1", c: "2" });
    expect(editor(form, "h").querySelector(".kv-row-message")).toBeNull();
  });

  it('keys that look like paths are safe, and "__proto__" is just a key', async () => {
    const form = await open(
      f.struct({ h: f.field(s.record(s.string()).optional(), { label: "H" }) }),
    );
    for (const k of ["a.b", "x[0]", "__proto__"]) {
      add(editor(form, "h"));
      await form.updateComplete;
      const row = rows(editor(form, "h")).at(-1)!;
      type(keyOf(row), k);
      type(valueOf(row), `v:${k}`);
    }
    const value = form.getFieldValue("h") as Record<string, string>;
    expect(Object.keys(value)).toEqual(["a.b", "x[0]", "__proto__"]);
    expect(Object.getPrototypeOf(value)).toBe(Object.prototype);
    expect(form.submit()).toBe(true);
  });

  it("numbers, booleans and JSON keep their type", async () => {
    const form = await open(
      f.struct({
        n: f.field(s.record(s.number()).optional(), { label: "N" }),
        b: f.field(s.record(s.boolean()).optional(), { label: "B" }),
        j: f.field(s.record(s.unknown()).optional(), { label: "J" }),
      }),
      { n: { x: 1 }, b: { y: false }, j: { z: { a: 1 } } },
    );
    expect(editor(form, "n").querySelector("ui-number-input")).not.toBeNull();
    expect(editor(form, "b").querySelector("ui-switch")).not.toBeNull();
    type(valueOf(rows(editor(form, "n"))[0]), 5);
    expect(form.getFieldValue("n")).toEqual({ x: 5 });
    valueOf(rows(editor(form, "b"))[0]).dispatchEvent(
      new CustomEvent("ui-change", { detail: { checked: true }, bubbles: true }),
    );
    expect(form.getFieldValue("b")).toEqual({ y: true });
    expect(valueOf(rows(editor(form, "j"))[0]).value).toBe('{"a":1}');
    type(valueOf(rows(editor(form, "j"))[0]), '[1,"two",null]');
    expect(form.getFieldValue("j")).toEqual({ z: [1, "two", null] });
    type(valueOf(rows(editor(form, "j"))[0]), "[1,");
    await form.updateComplete;
    expect(form.getFieldValue("j")).toEqual({ z: [1, "two", null] }); // last good record stays
    expect(rows(editor(form, "j"))[0].querySelector(".kv-row-message")!.textContent).toBe(
      "Not valid JSON",
    );
    expect(valueOf(rows(editor(form, "j"))[0]).value).toBe("[1,"); // the text is kept
  });

  it("shows a validation issue next to its entry, and an issue of the field above the rows", async () => {
    const form = await open(
      f.struct({ h: f.field(s.record(s.string().min(2, "Too short")).optional(), { label: "H" }) }),
      { h: { ok: "fine", bad: "x" } },
    );
    expect(form.submit()).toBe(false);
    await form.updateComplete;
    const [first, second] = rows(editor(form, "h"));
    expect(first.querySelector(".kv-row-message")).toBeNull();
    expect(second.querySelector(".kv-row-message")!.textContent).toBe("Too short");
    expect(form.querySelector(".form-error-summary")).toBeNull();

    form.errors = { h: "The record is wrong" };
    await form.updateComplete;
    const above = form.querySelector(".kv-field-error")!;
    expect(above.textContent).toBe("The record is wrong");
    expect(
      above.compareDocumentPosition(editor(form, "h")) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("disabled, readonly, helpText, placeholders and addLabel", async () => {
    const form = await open(
      f.struct({
        a: f.field(s.record(s.string()).optional(), {
          label: "A",
          helpText: "Help",
          widget: f
            .keyValue()
            .addLabel("Add header")
            .keyPlaceholder("Name")
            .valuePlaceholder("Text"),
        }),
        b: f.field(s.record(s.string()).optional(), { label: "B", readonly: true }),
        c: f.field(s.record(s.string()).optional(), { label: "C", disabled: true }),
        d: f.field(s.record(s.string()).optional(), { label: "D", hidden: true }),
      }),
      { a: { x: "1" }, b: { x: "1" }, c: { x: "1" }, d: { x: "1" } },
    );
    const a = editor(form, "a");
    expect(a.querySelector(".kv-add")!.textContent!.trim()).toBe("Add header");
    expect(keyOf(rows(a)[0]).getAttribute("placeholder")).toBe("Name");
    expect(valueOf(rows(a)[0]).getAttribute("placeholder")).toBe("Text");
    expect(form.querySelector('ui-field[label="A"]')!.getAttribute("helper")).toBe("Help");

    const b = editor(form, "b");
    expect(keyOf(rows(b)[0]).hasAttribute("readonly")).toBe(true);
    expect(valueOf(rows(b)[0]).hasAttribute("readonly")).toBe(true);
    expect(b.querySelector(".kv-add, .kv-remove")).toBeNull();
    const c = editor(form, "c");
    expect(keyOf(rows(c)[0]).hasAttribute("disabled")).toBe(true);
    expect(c.querySelector(".kv-add, .kv-remove")).toBeNull();
    expect(editor(form, "d")).toBeNull();
    expect(form.getFieldValue("d")).toEqual({ x: "1" });
  });

  it("an outside write replaces the drafts", async () => {
    const form = await open(
      f.struct({ h: f.field(s.record(s.string()).optional(), { label: "H" }) }),
      { h: { a: "1" } },
    );
    add(editor(form, "h"));
    await form.updateComplete;
    expect(rows(editor(form, "h"))).toHaveLength(2);
    form.setFieldValue("h", { q: "x", r: "y", t: "z" });
    await form.updateComplete;
    expect(rows(editor(form, "h")).map((r) => keyOf(r).value)).toEqual(["q", "r", "t"]);
  });
});

describe("list of records", () => {
  const schema = f.struct({
    rows: f.field(
      s
        .array(s.record(s.string().min(2, "Too short")))
        .min(1)
        .max(2)
        .optional(),
      { label: "Rows" },
    ),
  });

  it("renders each row as an inline card, and does not open the row dialog", async () => {
    const form = await open(schema, { rows: [{ a: "one" }, { b: "two" }] });
    const cards = Array.from(form.querySelectorAll(".form-record-card"));
    expect(cards).toHaveLength(2);
    expect(editor(form, "rows[1]")).not.toBeNull();
    expect(form.querySelector(".btn-list-add, .btn-action-edit")).toBeNull();
    expect(form.querySelector(".btn-record-add")).toBeNull(); // maxItems 2 reached
  });

  it("add writes {}, remove respects min, rows are edited in place", async () => {
    const form = await open(schema, { rows: [{ a: "one" }] });
    expect(form.querySelector(".btn-record-remove")).toBeNull(); // min 1
    (form.querySelector(".btn-record-add") as HTMLElement).click();
    await form.updateComplete;
    expect(form.getFieldValue("rows")).toEqual([{ a: "one" }, {}]);
    expect(form.querySelectorAll(".btn-record-remove")).toHaveLength(2);

    const second = editor(form, "rows[1]");
    add(second);
    await form.updateComplete;
    const row = rows(editor(form, "rows[1]"))[0];
    type(keyOf(row), "k");
    type(valueOf(row), "val");
    expect(form.getFieldValue("rows")).toEqual([{ a: "one" }, { k: "val" }]);

    (form.querySelector(".btn-record-remove") as HTMLElement).click();
    await form.updateComplete;
    expect(form.getFieldValue("rows")).toEqual([{ k: "val" }]);
    expect(keyOf(rows(editor(form, "rows[0]"))[0]).value).toBe("k");
  });

  it("shows a validation issue of a row entry at that entry", async () => {
    const form = await open(schema, { rows: [{ a: "one" }, { b: "x" }] });
    expect(form.submit()).toBe(false);
    await form.updateComplete;
    expect(rows(editor(form, "rows[1]"))[0].querySelector(".kv-row-message")!.textContent).toBe(
      "Too short",
    );
    expect(editor(form, "rows[0]").querySelector(".kv-row-message")).toBeNull();
  });

  it("disabled and readonly lists show their cards without Add or Remove", async () => {
    const form = await open(
      f.struct({
        rows: f.field(s.array(s.record(s.string())).optional(), { label: "Rows", readonly: true }),
      }),
      { rows: [{ a: "1" }] },
    );
    expect(form.querySelectorAll(".form-record-card")).toHaveLength(1);
    expect(
      form.querySelector(".btn-record-add, .btn-record-remove, .kv-add, .kv-remove"),
    ).toBeNull();
  });
});
