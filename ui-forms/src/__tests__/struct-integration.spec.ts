import { describe, expect, it } from "vite-plus/test";
import { s } from "@collidor/struct";
import { f } from "@collidor/struct/form";
import { mount } from "./harness.ts";
import "../struct-form.component.ts";
import type { UIStructForm } from "../struct-form.component.ts";

// A real struct form, driven through the real component: nothing here is a hand-built tree.

const hazard = 'some($root.warehouses, "bins[].hazard", true)';

const form = f.struct({
  warehouses: f.field(
    s.array(
      f.struct({
        name: s.string(),
        bins: s.array(s.struct({ code: s.string(), hazard: s.boolean() })),
      }),
    ),
    { widget: f.table() },
  ),
  shipments: f.field(
    s.array(
      f.struct({
        priority: s.string(),
        // depends on ANOTHER list: any bin of any warehouse flagged hazardous
        certificate: f.when(hazard, { hazmatCert: s.string() }),
        // depends on the row itself
        rush: f.when('priority == "high"', { rushNote: s.string() }),
        packages: f.field(
          s.array(
            f.struct({
              label: s.string(),
              // two levels down: its parent's priority AND the other list
              express: f.when(`$parent.priority == "high" && ${hazard}`, { courier: s.string() }),
            }),
          ),
          { widget: f.table() },
        ),
      }),
    ),
    { widget: f.table() },
  ),
});

const safe = [{ name: "a", bins: [{ code: "x", hazard: false }] }];
const hazardous = [
  {
    name: "a",
    bins: [
      { code: "x", hazard: false },
      { code: "y", hazard: true },
    ],
  },
];

async function open(values: Record<string, unknown>) {
  const el = mount(document.createElement("ui-struct-form") as UIStructForm);
  el.values = values;
  el.schema = form;
  await el.updateComplete;
  return el;
}

const has = (el: Element, key: string) => el.querySelector(`[data-key="${key}"]`) !== null;
const tables = (el: Element) => Array.from(el.querySelectorAll(":scope > form ui-table")) as any[];

/** Opens the dialog for an existing row of the nth top-level table. */
async function editRow(el: UIStructForm, table: number, index: number) {
  const host = tables(el)[table];
  host.dispatchEvent(
    new CustomEvent("ui-row-click", { detail: { index, row: host.data[index] }, bubbles: true }),
  );
  await el.updateComplete;
  return el.querySelector(":scope > ui-dialog .subform-instance") as UIStructForm;
}

describe("a row dialog follows the rest of the form", () => {
  it("shows a field only while ANOTHER list has a row with the flag", async () => {
    const shipments = [{ priority: "low", packages: [] }];

    const withHazard = await open({ warehouses: hazardous, shipments });
    const hazardRow = await editRow(withHazard, 1, 0);
    expect(has(hazardRow, "hazmatCert")).toBe(true);

    document.body.replaceChildren();
    const withoutHazard = await open({ warehouses: safe, shipments });
    const safeRow = await editRow(withoutHazard, 1, 0);
    expect(has(safeRow, "hazmatCert")).toBe(false);
  });

  it("shows a row-dependent field as the row is edited", async () => {
    const el = await open({ warehouses: safe, shipments: [{ priority: "low", packages: [] }] });
    const row = await editRow(el, 1, 0);
    expect(has(row, "rushNote")).toBe(false);

    row.setFieldValue("priority", "high");
    await row.updateComplete;
    expect(has(row, "rushNote")).toBe(true);

    row.setFieldValue("priority", "low");
    await row.updateComplete;
    expect(has(row, "rushNote")).toBe(false);
  });

  it("resolves a nested row against its parent row AND the other list", async () => {
    const values = (warehouses: unknown, priority: string) => ({
      warehouses,
      shipments: [{ priority, hazmatCert: "c", rushNote: "n", packages: [] }],
    });
    const courierFor = async (warehouses: unknown, priority: string) => {
      document.body.replaceChildren();
      const el = await open(values(warehouses, priority));
      const row = await editRow(el, 1, 0);
      (row.querySelector(".btn-table-add") as HTMLElement).click();
      await row.updateComplete;
      const pkg = row.querySelector(".subform-instance") as UIStructForm;
      await pkg.updateComplete;
      return has(pkg, "courier");
    };

    expect(await courierFor(hazardous, "high")).toBe(true);
    expect(await courierFor(hazardous, "low")).toBe(false); // parent priority decides
    expect(await courierFor(safe, "high")).toBe(false); // the other list decides
  });

  it("uses the priority as edited so far when a nested row is opened", async () => {
    const el = await open({
      warehouses: hazardous,
      shipments: [{ priority: "low", hazmatCert: "c", packages: [] }],
    });
    const row = await editRow(el, 1, 0);

    row.setFieldValue("priority", "high"); // not saved to the outer form yet
    await row.updateComplete;
    (row.querySelector(".btn-table-add") as HTMLElement).click();
    await row.updateComplete;
    const pkg = row.querySelector(".subform-instance") as UIStructForm;
    await pkg.updateComplete;
    expect(has(pkg, "courier")).toBe(true);
  });

  it("refuses to save a row while a field that applies to it is empty", async () => {
    const el = await open({
      warehouses: hazardous,
      shipments: [{ priority: "low", packages: [] }],
    });
    const row = await editRow(el, 1, 0);

    expect(row.submit()).toBe(false); // hazmatCert applies and is empty
    row.setFieldValue("hazmatCert", "CERT-1");
    expect(row.submit()).toBe(true);
    await el.updateComplete;
    expect((el.values.shipments as any[])[0]).toMatchObject({
      priority: "low",
      hazmatCert: "CERT-1",
    });
  });
});
