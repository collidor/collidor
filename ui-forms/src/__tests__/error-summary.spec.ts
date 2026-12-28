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

const summaryOf = (form: Element) =>
  form.querySelector(":scope > form > .form-error-summary") as HTMLElement | null;
const messages = (form: Element) =>
  Array.from(summaryOf(form)?.querySelectorAll("li") ?? []).map((li) => li.textContent!.trim());

const schema = f
  .struct({
    a: f.field(s.string().optional(), { label: "A" }),
    b: f.field(s.string().optional(), { label: "B" }),
    needed: f.field(s.string().nonempty("Needed is required"), { label: "Needed" }),
  })
  .refine((v: any) => v.a === v.b || "A and B must match");

describe("errors that have no place on the form", () => {
  it("a form-level refinement shows in a summary, and the summary goes once it is fixed", async () => {
    const form = await open(schema, { a: "x", b: "y", needed: "n" });
    expect(summaryOf(form)).toBeNull();
    const invalid = record(form, "ui-form-invalid");

    expect(form.submit()).toBe(false);
    await form.updateComplete;
    expect(invalid).toHaveLength(1);
    const alert = summaryOf(form)!;
    expect(alert.getAttribute("variant")).toBe("danger");
    expect(alert.getAttribute("role")).toBe("alert");
    expect(alert.getAttribute("tabindex")).toBe("-1");
    expect(messages(form)).toEqual(["A and B must match"]);

    form.setFieldValue("b", "x");
    expect(form.submit()).toBe(true);
    await form.updateComplete;
    expect(summaryOf(form)).toBeNull();
  });

  it("an error that has a field shows there only, never in the summary too", async () => {
    const form = await open(schema, { a: "x", b: "x" });
    expect(form.submit()).toBe(false);
    await form.updateComplete;
    expect(form.querySelector('ui-field[label="Needed"]')!.getAttribute("error")).toContain(
      "required",
    );
    expect(summaryOf(form)).toBeNull();
  });

  it("focus goes to the summary when no control is invalid", async () => {
    const form = await open(schema, { a: "x", b: "y", needed: "n" });
    form.submit();
    await form.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(document.activeElement).toBe(summaryOf(form));
  });

  it("an error set from outside on a field that is hidden names the field", async () => {
    const form = await open(
      f.struct({
        coupon: f.field(s.string().optional(), { label: "Coupon", hidden: true }),
        name: f.field(s.string().optional(), { label: "Name" }),
      }),
    );
    form.errors = {
      coupon: "Coupon is not valid",
      name: "Name is taken",
      "nowhere.at.all": "Mystery",
    };
    await form.updateComplete;
    expect(messages(form)).toEqual(["Coupon: Coupon is not valid", "Mystery"]);
    expect(form.querySelector('ui-field[label="Name"]')!.getAttribute("error")).toBe(
      "Name is taken",
    );
  });

  it("an error in a tab that is not showing is listed with its field label", async () => {
    const form = await open(
      f.struct({
        pages: f.tabs({
          one: f.section("One", { x: f.field(s.string().optional(), { label: "X" }) }),
          two: f.section("Two", {
            y: f.field(s.string().nonempty("Y is required"), { label: "Y" }),
          }),
        }),
      }),
    );
    form.submit();
    await form.updateComplete;
    expect(messages(form)).toEqual(['Y: Field "y" is required']);
  });

  it("a table shows the errors of its rows itself", async () => {
    const form = await open(
      f.struct({
        rows: f.field(s.array(f.struct({ n: s.string().nonempty("N is required") })), {
          widget: f.table(),
          label: "Rows",
        }),
      }),
      { rows: [{}] },
    );
    form.submit();
    await form.updateComplete;
    expect(form.querySelector(".table-errors")!.textContent).toContain("required");
    expect(summaryOf(form)).toBeNull();
  });

  it("a row dialog shows its own unplaced errors", async () => {
    const form = await open(
      f.struct({
        rows: f.field(
          s.array(
            f
              .struct({ low: s.number(), high: s.number() })
              .refine((r: any) => r.low <= r.high || "Low must not exceed high"),
          ),
          { widget: f.table(), label: "Ranges" },
        ),
      }),
    );
    (form.querySelector(".btn-table-add") as HTMLElement).click();
    await form.updateComplete;
    const sub = form.querySelector(".subform-instance") as UIStructForm;
    sub.setFieldValue("low", 5);
    sub.setFieldValue("high", 1);
    expect(sub.submit()).toBe(false);
    await sub.updateComplete;
    expect(messages(sub)).toEqual(["Low must not exceed high"]);
    expect(summaryOf(form)).toBeNull(); // the outer form has nothing to say yet

    sub.setFieldValue("high", 9);
    expect(sub.submit()).toBe(true);
    await sub.updateComplete;
    await form.updateComplete;
    expect(form.getFieldValue("rows")).toEqual([{ low: 5, high: 9 }]);
  });
});
