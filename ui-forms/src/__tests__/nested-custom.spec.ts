import { describe, it, expect } from "vite-plus/test";
import { s } from "@collidor/struct";
import * as structForm from "@collidor/struct/form";
import { f } from "@collidor/struct/form";
import { mount } from "./harness.ts";
import "../struct-form.component.ts";
import type { UIStructForm, StructFormComponent } from "../struct-form.component.ts";

const badge: StructFormComponent = (container, ctx) => {
  container.innerHTML = "";
  const el = document.createElement("span");
  el.className = "custom-badge";
  el.dataset.badge = ctx.key;
  el.textContent = String(ctx.value ?? "");
  container.appendChild(el);
};

// `custom()` is not on `f`. It is exported by struct 3, but tsconfig's path alias can point at an
// older sibling checkout whose types lack it, so it is read off the module namespace.
const customWidget = (structForm as unknown as { custom: (props: { name: string }) => never })
  .custom;

async function open(schema: unknown, values: Record<string, unknown> = {}) {
  const el = mount(document.createElement("ui-struct-form") as UIStructForm);
  el.components = { badge };
  el.values = values;
  el.schema = schema;
  await el.updateComplete;
  return el;
}

const custom = () =>
  f.field(s.string().optional(), { label: "Badge", widget: customWidget({ name: "badge" }) });

describe("custom components, nested", () => {
  it("top level", async () => {
    const form = await open(f.struct({ tag: custom() }), { tag: "x" });
    expect(form.querySelector('[data-badge="tag"]')?.textContent).toBe("x");
  });
  it("inside a nested struct", async () => {
    const form = await open(f.struct({ a: f.struct({ tag: custom() }) }), { a: { tag: "x" } });
    expect(form.querySelector('[data-badge="a.tag"]')?.textContent).toBe("x");
  });
  it("two levels deep", async () => {
    const form = await open(f.struct({ a: f.struct({ b: f.struct({ tag: custom() }) }) }), {
      a: { b: { tag: "x" } },
    });
    expect(form.querySelector('[data-badge="a.b.tag"]')?.textContent).toBe("x");
  });
  it("inside a section, row and grid", async () => {
    const form = await open(
      f.struct({
        sec: f.section({ title: "S" }, { a: custom() }),
        r: f.row({ b: custom() }),
        g: f.grid({ c: custom() }, { columns: 2 }),
      }),
      { a: "x", b: "y", c: "z" },
    );
    expect(form.querySelector('[data-badge="a"]')?.textContent).toBe("x");
    expect(form.querySelector('[data-badge="b"]')?.textContent).toBe("y");
    expect(form.querySelector('[data-badge="c"]')?.textContent).toBe("z");
  });
  it("inside tabs, an accordion and steps, below a nested struct", async () => {
    const form = await open(
      f.struct({
        outer: f.struct({
          t: f.tabs({ one: f.section("One", { a: custom() }) }),
          acc: f.accordion({ p: f.section("P", { b: custom() }) }),
          st: f.steps({ s1: f.section("S1", { c: custom() }) }),
        }),
      }),
      { outer: { a: "x", b: "y", c: "z" } },
    );
    expect(form.querySelector('[data-badge="outer.a"]')?.textContent).toBe("x");
    expect(form.querySelector('[data-badge="outer.b"]')?.textContent).toBe("y");
    expect(form.querySelector('[data-badge="outer.c"]')?.textContent).toBe("z");
  });
  it("inside a row dialog", async () => {
    const form = await open(
      f.struct({ rows: f.field(s.array(f.struct({ tag: custom() })), { widget: f.table() }) }),
      { rows: [{ tag: "x" }] },
    );
    (form.querySelector(".btn-table-add") as HTMLElement).click();
    await form.updateComplete;
    const sub = form.querySelector(".subform-instance") as UIStructForm;
    expect(sub.querySelector(".custom-badge")).toBeTruthy();
  });
  it("inside a nested struct inside a row dialog", async () => {
    const form = await open(
      f.struct({
        rows: f.field(s.array(f.struct({ a: f.struct({ tag: custom() }) })), { widget: f.table() }),
      }),
    );
    (form.querySelector(".btn-table-add") as HTMLElement).click();
    await form.updateComplete;
    const sub = form.querySelector(".subform-instance") as UIStructForm;
    expect(sub.querySelector(".custom-badge")).toBeTruthy();
  });
  it("a custom component that has children", async () => {
    const tree = {
      descriptor: { kind: "struct", fields: {} },
      toFormTree: () => ({
        nodes: [
          {
            kind: "field",
            key: "addr",
            path: "addr",
            label: "Addr",
            widget: "custom",
            widgetProps: { name: "badge" },
            children: [
              {
                kind: "field",
                key: "city",
                path: "addr.city",
                label: "City",
                widget: "text",
                widgetProps: {},
              },
            ],
          },
        ],
        fieldsByKey: {},
      }),
    };
    const form = await open(tree);
    expect(form.querySelector(".custom-badge")).toBeTruthy();
  });
});
