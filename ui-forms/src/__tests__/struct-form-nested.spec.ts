import { describe, it, expect } from "vite-plus/test";
import { mount, record } from "./harness.ts";
import "../struct-form.component.ts";
import type { UIStructForm, StructFormChangeEventDetail } from "../struct-form.component.ts";

// Trees below have the shape Struct's `toFormTree` emits: nested object fields carry
// `children`, array fields carry an `item` template, and paths are full paths from the
// form root, with `[]` standing for an array index.

const field = (key: string, path: string, extra: Record<string, unknown> = {}) => ({
  kind: "field",
  key,
  path,
  label: key,
  widget: "text",
  widgetProps: {},
  required: false,
  ...extra,
});

function schemaOf(nodes: unknown[], fieldsByKey: Record<string, unknown> = {}) {
  return {
    descriptor: { kind: "struct", fields: {} },
    toFormTree: () => ({ nodes, fieldsByKey }),
  };
}

describe("UIStructForm nested entities", () => {
  it("renders a nested object as a group and writes values below its path", async () => {
    const form = mount(document.createElement("ui-struct-form") as UIStructForm);
    const changes = record<StructFormChangeEventDetail>(form, "ui-form-change");

    const street = field("street", "address.street", { defaultValue: "Main St" });
    const city = field("city", "address.city");
    form.schema = schemaOf(
      [
        field("name", "name"),
        field("address", "address", { widget: "custom", children: [street, city] }),
      ],
      // fieldsByKey also lists nested fields; they must not become top-level values
      { name: field("name", "name"), "address.street": street, "address.city": city },
    );
    await form.updateComplete;

    expect(form.querySelector(".form-group")).toBeTruthy();
    expect(form.querySelector('[data-key="address.street"]')).toBeTruthy();
    expect(form.querySelector('[data-key="address.city"]')).toBeTruthy();
    expect(Object.keys(form.values)).not.toContain("street");
    expect(form.getFieldValue("address.street")).toBe("Main St");

    form.setFieldValue("address.city", "Berlin");
    expect(form.values).toEqual({ address: { street: "Main St", city: "Berlin" } });
    expect(changes.at(-1)?.detail.fieldKey).toBe("address.city");
  });

  it("edits a row with a nested object in the dialog", async () => {
    const form = mount(document.createElement("ui-struct-form") as UIStructForm);
    form.schema = schemaOf([
      field("orders", "orders", {
        widget: "table",
        widgetProps: { columns: [{ key: "ref", label: "Ref" }] },
        item: {
          key: "$item",
          path: "orders[]",
          kind: "field",
          widget: "custom",
          children: [
            field("ref", "orders[].ref"),
            field("address", "orders[].address", {
              widget: "custom",
              children: [field("city", "orders[].address.city")],
            }),
          ],
        },
      }),
    ]);
    await form.updateComplete;

    (form.querySelector(".btn-table-add") as HTMLElement).click();
    await form.updateComplete;

    const subform = form.querySelector(".subform-instance") as UIStructForm;
    expect(subform.querySelector('[data-key="address.city"]')).toBeTruthy();
    // row defaults keep the nested object shape
    expect(subform.values).toEqual({ ref: "", address: { city: "" } });

    subform.setFieldValue("ref", "A-1");
    subform.setFieldValue("address.city", "Oslo");
    subform.submit();
    await form.updateComplete;

    expect(form.values.orders).toEqual([{ ref: "A-1", address: { city: "Oslo" } }]);
  });

  it("edits a sub-table inside the row dialog (table in a table)", async () => {
    const form = mount(document.createElement("ui-struct-form") as UIStructForm);
    form.schema = schemaOf([
      field("orders", "orders", {
        widget: "table",
        item: {
          key: "$item",
          path: "orders[]",
          kind: "field",
          widget: "custom",
          children: [
            field("ref", "orders[].ref"),
            field("lines", "orders[].lines", {
              widget: "table",
              descriptor: { kind: "array" },
              item: {
                key: "$item",
                path: "orders[].lines[]",
                kind: "field",
                widget: "custom",
                children: [
                  field("sku", "orders[].lines[].sku"),
                  field("qty", "orders[].lines[].qty", { widget: "number", type: "number" }),
                ],
              },
            }),
          ],
        },
      }),
    ]);
    await form.updateComplete;

    (form.querySelector(".btn-table-add") as HTMLElement).click();
    await form.updateComplete;

    const orderForm = form.querySelector(".subform-instance") as UIStructForm;
    expect(orderForm).toBeTruthy();
    // the sub-table starts empty, as an array
    expect(orderForm.values.lines).toEqual([]);
    orderForm.setFieldValue("ref", "PO-7");

    (orderForm.querySelector(".btn-table-add") as HTMLElement).click();
    await orderForm.updateComplete;

    const lineForm = orderForm.querySelector(".subform-instance") as UIStructForm;
    expect(lineForm).toBeTruthy();
    expect(lineForm.querySelector('[data-key="sku"]')).toBeTruthy();
    expect(lineForm.querySelector('[data-key="qty"]')).toBeTruthy();
    lineForm.setFieldValue("sku", "SKU-1");
    lineForm.setFieldValue("qty", 3);
    lineForm.submit();
    await orderForm.updateComplete;

    expect(orderForm.values.lines).toEqual([{ sku: "SKU-1", qty: 3 }]);

    orderForm.submit();
    await form.updateComplete;
    expect(form.values.orders).toEqual([{ ref: "PO-7", lines: [{ sku: "SKU-1", qty: 3 }] }]);
  });

  it("summarises nested array columns instead of printing [object Object]", async () => {
    const form = mount(document.createElement("ui-struct-form") as UIStructForm);
    form.values = { orders: [{ ref: "A", lines: [{}, {}] }] };
    form.schema = schemaOf([
      field("orders", "orders", {
        widget: "table",
        widgetProps: {
          columns: [
            { key: "ref", label: "Ref" },
            { key: "lines", label: "Lines", type: "array" },
          ],
        },
      }),
    ]);
    await form.updateComplete;

    const table = form.querySelector("ui-table") as any;
    const linesColumn = table.columns.find((c: any) => c.key === "lines");
    expect(linesColumn.formatter([{}, {}], {}, 0)).toBe("2 items");
    expect(linesColumn.formatter([{}], {}, 0)).toBe("1 item");
  });

  it("reads struct descriptors: nested objects, defaults and optional flags", async () => {
    const form = mount(document.createElement("ui-struct-form") as UIStructForm);
    form.schema = {
      descriptor: {
        kind: "struct",
        fields: {
          nickname: { kind: "string", optional: true },
          level: { kind: "integer", default: 3 },
          address: {
            kind: "struct",
            fields: { city: { kind: "string" } },
          },
        },
      },
    };
    await form.updateComplete;

    expect(form.getFieldValue("level")).toBe(3);
    expect(form.fields.find((f) => f.key === "nickname")?.required).toBe(false);
    expect(form.fields.find((f) => f.key === "level")?.required).toBe(false);
    expect(form.querySelector('[data-key="address.city"]')).toBeTruthy();

    form.setFieldValue("address.city", "Rome");
    expect(form.values.address).toEqual({ city: "Rome" });
  });
});

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("UIStructForm scoped paths", () => {
  it("resolves dependsOn and $values against the object that holds the field", async () => {
    const form = mount(document.createElement("ui-struct-form") as UIStructForm);
    const calls: Array<Record<string, unknown>> = [];
    form.dataProviders = {
      cities: async (params) => {
        calls.push(params);
        return { items: [] };
      },
    };
    form.values = { country: "XX", address: { country: "DE" } };
    form.schema = schemaOf([
      field("country", "country"),
      field("address", "address", {
        widget: "custom",
        children: [
          field("country", "address.country"),
          field("city", "address.city", {
            widget: "combobox",
            dataSource: {
              type: "provider",
              key: "cities",
              params: { country: "$values.country" },
              dependsOn: ["country"],
            },
          }),
        ],
      }),
    ]);
    await form.updateComplete;
    await tick();

    // `country` means address.country here, not the top-level country
    expect(calls.at(-1)?.country).toBe("DE");

    const before = calls.length;
    form.setFieldValue("country", "YY"); // the unrelated top-level field
    await tick();
    expect(calls.length).toBe(before);

    form.setFieldValue("address.country", "FR");
    await tick();
    expect(calls.at(-1)?.country).toBe("FR");
  });

  it("lets a field in a row dialog reach $root and its own $index", async () => {
    const form = mount(document.createElement("ui-struct-form") as UIStructForm);
    const calls: Array<Record<string, unknown>> = [];
    form.dataProviders = {
      options: async (params) => {
        calls.push(params);
        return { items: [] };
      },
    };
    form.values = { region: "eu", orders: [{ ref: "A" }] };
    form.schema = schemaOf([
      field("region", "region"),
      field("orders", "orders", {
        widget: "table",
        item: {
          key: "$item",
          path: "orders[]",
          kind: "field",
          widget: "custom",
          children: [
            field("ref", "orders[].ref", {
              widget: "combobox",
              dataSource: {
                type: "provider",
                key: "options",
                params: { region: "$root.region", row: "row-$index" },
              },
            }),
          ],
        },
      }),
    ]);
    await form.updateComplete;

    (form.querySelector(".btn-table-add") as HTMLElement).click();
    await form.updateComplete;
    await tick();

    // the dialog edits row 1 (a new row after the existing one); region comes from the outer form
    expect(calls.at(-1)).toMatchObject({ region: "eu", row: "row-1" });
  });

  it("keeps layout containers with the same key apart", async () => {
    const form = mount(document.createElement("ui-struct-form") as UIStructForm);
    const tabsNode = (id: string, fieldA: string, fieldB: string) => ({
      kind: "layout",
      id,
      key: "tabs",
      path: "tabs",
      layoutKind: "tabs",
      children: [
        {
          kind: "layout",
          id: `${id}/x`,
          key: "x",
          path: "x",
          layoutKind: "section",
          options: { title: "X" },
          children: [field(fieldA, fieldA)],
        },
        {
          kind: "layout",
          id: `${id}/y`,
          key: "y",
          path: "y",
          layoutKind: "section",
          options: { title: "Y" },
          children: [field(fieldB, fieldB)],
        },
      ],
    });
    form.schema = schemaOf([tabsNode("/one", "a1", "a2"), tabsNode("/two", "b1", "b2")]);
    await form.updateComplete;

    const firstTabs = form.querySelectorAll("ui-tabs")[0];
    firstTabs.dispatchEvent(
      new CustomEvent("ui-change", { detail: { value: "y" }, bubbles: true }),
    );
    await form.updateComplete;

    const bodies = Array.from(form.querySelectorAll(".form-tab-body"));
    expect(bodies[0].querySelector("[data-key]")?.getAttribute("data-key")).toBe("a2");
    // the second container did not follow
    expect(bodies[1].querySelector("[data-key]")?.getAttribute("data-key")).toBe("b1");
  });

  it("only blocks a step for fields below its own paths", async () => {
    const form = mount(document.createElement("ui-struct-form") as UIStructForm);
    form.schema = {
      descriptor: { kind: "struct", fields: {} },
      validate: () => ({
        issues: [{ path: ["name"], message: "top-level name is required" }],
      }),
      toFormTree: () => ({
        nodes: [
          {
            kind: "layout",
            id: "/wizard",
            key: "wizard",
            layoutKind: "steps",
            children: [
              {
                kind: "layout",
                id: "/wizard/one",
                key: "one",
                layoutKind: "section",
                children: [field("name", "profile.name")],
              },
              {
                kind: "layout",
                id: "/wizard/two",
                key: "two",
                layoutKind: "section",
                children: [field("name", "name")],
              },
            ],
          },
        ],
        fieldsByKey: {},
      }),
    };
    await form.updateComplete;

    // step one holds profile.name; the error belongs to the top-level `name` in step two
    expect(form.validateStep(0, "/wizard")).toBe(true);
    expect(form.validateStep(1, "/wizard")).toBe(false);
  });
});
