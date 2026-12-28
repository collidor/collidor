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

const summaryOf = (form: Element) => form.querySelector(".form-error-summary");
const field = (form: Element, label: string) => form.querySelector(`ui-field[label="${label}"]`);

describe("a hidden field never blocks the form", () => {
  const schema = f.struct({
    kind: f.field(s.string().optional(), { label: "Kind" }),
    coupon: f.field(s.string().nonempty("Coupon is required"), {
      label: "Coupon",
      hiddenWhen: 'kind != "promo"',
    }),
    fixed: f.field(s.string().nonempty("Fixed is required"), { label: "Fixed", hidden: true }),
    count: f.field(s.number(), { label: "Count", hidden: true }),
  });

  it("an empty required hidden field (static and hiddenWhen) does not block, and shows nothing", async () => {
    const form = await open(schema, { kind: "plain" });
    const submitted = record(form, "ui-form-submit");
    expect(form.querySelector('[data-key="coupon"]')).toBeNull();
    expect(field(form, "Coupon")).toBeNull();
    expect(form.submit()).toBe(true);
    await form.updateComplete;
    expect(submitted).toHaveLength(1);
    expect(summaryOf(form)).toBeNull();
    expect(form.errors).toEqual({});
  });

  it("a hidden field holding an invalid value does not block either", async () => {
    const form = await open(schema, { kind: "plain", count: "abc" });
    expect(form.submit()).toBe(true);
    await form.updateComplete;
    expect(summaryOf(form)).toBeNull();
  });

  it("when hiddenWhen flips to visible, the same empty value blocks with the error at the field", async () => {
    const form = await open(schema, { kind: "plain" });
    expect(form.submit()).toBe(true);
    form.setFieldValue("kind", "promo");
    await form.updateComplete;
    expect(field(form, "Coupon")).not.toBeNull();
    expect(field(form, "Coupon")!.hasAttribute("required")).toBe(true);
    expect(form.submit()).toBe(false);
    await form.updateComplete;
    expect(field(form, "Coupon")!.getAttribute("error")).toContain("required");
    expect(summaryOf(form)).toBeNull();

    form.setFieldValue("kind", "plain"); // hidden again: fine again, and the old error is gone
    await form.updateComplete;
    expect(form.submit()).toBe(true);
  });

  it("a hidden nested group and a hidden table with a bad row do not block", async () => {
    const form = await open(
      f.struct({
        name: f.field(s.string().optional(), { label: "Name" }),
        ghost: f.field(f.struct({ inner: s.string().nonempty("Inner is required") }), {
          label: "Ghost",
          hidden: true,
        }),
        rows: f.field(
          s.array(f.struct({ sku: s.string().nonempty("SKU is required") })).optional(),
          {
            widget: f.table(),
            hidden: true,
          },
        ),
      }),
      { rows: [{ sku: "" }] },
    );
    expect(form.querySelector(".form-group")).toBeNull();
    expect(form.querySelector(".form-table-wrapper")).toBeNull();
    expect(form.submit()).toBe(true);
    await form.updateComplete;
    expect(summaryOf(form)).toBeNull();
  });

  it("in a row dialog a hidden required field does not block saving the row", async () => {
    const form = await open(
      f.struct({
        items: f.field(
          s.array(
            f.struct({
              sku: s.string().nonempty("SKU is required"),
              secret: f.field(s.string().nonempty("Secret is required"), { hidden: true }),
            }),
          ),
          { widget: f.table(), label: "Items" },
        ),
      }),
    );
    (form.querySelector(".btn-table-add") as HTMLElement).click();
    await form.updateComplete;
    const sub = form.querySelector(".subform-instance") as UIStructForm;
    expect(sub.submit()).toBe(false); // sku is visible and required
    await sub.updateComplete;
    sub.setFieldValue("sku", "A1");
    expect(sub.submit()).toBe(true);
    await form.updateComplete;
    expect((form.getFieldValue("items") as any[])[0]).toMatchObject({ sku: "A1" });
  });

  it("in a wizard a hidden required field in a step does not block Next", async () => {
    const form = await open(
      f.struct({
        flow: f.steps({
          first: f.section("First", {
            a: f.field(s.string().optional(), { label: "A" }),
            h: f.field(s.string().nonempty("H is required"), { label: "H", hidden: true }),
          }),
          second: f.section("Second", { b: f.field(s.string().optional(), { label: "B" }) }),
        }),
      }),
    );
    (form.querySelector(".btn-step-next") as HTMLElement).click();
    await form.updateComplete;
    expect(field(form, "B")).not.toBeNull();
    expect(form.querySelector(".step-alert")).toBeNull();
  });
});
