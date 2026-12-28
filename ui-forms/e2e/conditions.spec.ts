import {
  expect,
  test,
  addRow,
  control,
  editRow,
  expectDialogs,
  formAt,
  getValues,
  mountScenario,
  rowsOf,
  submitRow,
  tableIn,
  widget,
} from "./helpers.ts";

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
const lowShipment = [{ priority: "low", packages: [] }];

test.describe("4. condition that reads another list", () => {
  test("hazmatCert is present in the shipment dialog only while a bin is hazardous", async ({
    page,
  }) => {
    await mountScenario(page, "logistics", { warehouses: hazardous, shipments: lowShipment });
    await editRow(tableIn(formAt(page), "Shipments"), 0);
    await expect(widget(formAt(page, 1), "priority")).toBeVisible();
    await expect(widget(formAt(page, 1), "hazmatCert")).toBeVisible();

    await mountScenario(page, "logistics", { warehouses: safe, shipments: lowShipment });
    await editRow(tableIn(formAt(page), "Shipments"), 0);
    await expect(widget(formAt(page, 1), "priority")).toBeVisible();
    await expect(widget(formAt(page, 1), "hazmatCert")).toHaveCount(0);
  });

  test("editing a warehouse bin in its dialog flips the shipment dialog (hazardous -> safe)", async ({
    page,
  }) => {
    await mountScenario(page, "logistics", { warehouses: hazardous, shipments: lowShipment });

    // the shipment dialog first: the field applies
    await editRow(tableIn(formAt(page), "Shipments"), 0);
    await expect(widget(formAt(page, 1), "hazmatCert")).toBeVisible();
    await page.keyboard.press("Escape");
    await expectDialogs(page, 0);

    // make the hazardous bin safe: warehouse dialog -> bins table -> bin dialog
    await editRow(tableIn(formAt(page), "Warehouses"), 0);
    const bins = tableIn(formAt(page, 1), "Bins");
    await expect(rowsOf(bins)).toHaveCount(2);
    await editRow(bins, 1);
    await expect(widget(formAt(page, 2), "hazard")).toBeVisible();
    await widget(formAt(page, 2), "hazard").click();
    await submitRow(page, 2);
    await submitRow(page, 1);
    await expectDialogs(page, 0);
    expect((await getValues(page)).warehouses[0].bins[1]).toEqual({ code: "y", hazard: false });

    await editRow(tableIn(formAt(page), "Shipments"), 0);
    await expect(widget(formAt(page, 1), "priority")).toBeVisible();
    await expect(widget(formAt(page, 1), "hazmatCert")).toHaveCount(0);
  });

  test("editing a warehouse bin flips the shipment dialog the other way (safe -> hazardous)", async ({
    page,
  }) => {
    await mountScenario(page, "logistics", { warehouses: safe, shipments: lowShipment });

    await editRow(tableIn(formAt(page), "Warehouses"), 0);
    await editRow(tableIn(formAt(page, 1), "Bins"), 0);
    await widget(formAt(page, 2), "hazard").click();
    await submitRow(page, 2);
    await submitRow(page, 1);
    await expectDialogs(page, 0);
    expect((await getValues(page)).warehouses[0].bins).toEqual([{ code: "x", hazard: true }]);

    await editRow(tableIn(formAt(page), "Shipments"), 0);
    await expect(widget(formAt(page, 1), "hazmatCert")).toBeVisible();
  });

  test("an unsaved bin edit does not change what the shipment dialog shows", async ({ page }) => {
    await mountScenario(page, "logistics", { warehouses: safe, shipments: lowShipment });

    await editRow(tableIn(formAt(page), "Warehouses"), 0);
    await editRow(tableIn(formAt(page, 1), "Bins"), 0);
    await widget(formAt(page, 2), "hazard").click();
    await submitRow(page, 2); // committed into the warehouse dialog only
    await page.keyboard.press("Escape"); // cancel the warehouse dialog
    await expectDialogs(page, 0);

    await editRow(tableIn(formAt(page), "Shipments"), 0);
    await expect(widget(formAt(page, 1), "priority")).toBeVisible();
    await expect(widget(formAt(page, 1), "hazmatCert")).toHaveCount(0);
  });

  test("a shipment with an applicable, empty certificate cannot be saved until it is filled", async ({
    page,
  }) => {
    await mountScenario(page, "logistics", { warehouses: hazardous, shipments: lowShipment });
    await editRow(tableIn(formAt(page), "Shipments"), 0);
    await submitRow(page, 1);
    await expectDialogs(page, 1);
    expect(await getValues(page)).toMatchObject({ shipments: lowShipment });

    await control(formAt(page, 1), "hazmatCert").fill("CERT-1");
    await submitRow(page, 1);
    await expectDialogs(page, 0);
    expect((await getValues(page)).shipments[0]).toMatchObject({
      priority: "low",
      hazmatCert: "CERT-1",
    });
  });
});

test.describe("5. condition that reads the row being edited", () => {
  test("rushNote appears and disappears live as priority changes", async ({ page }) => {
    await mountScenario(page, "logistics", { warehouses: safe, shipments: lowShipment });
    await editRow(tableIn(formAt(page), "Shipments"), 0);
    const row = formAt(page, 1);
    await expect(widget(row, "priority")).toBeVisible();
    await expect(widget(row, "rushNote")).toHaveCount(0);

    await control(row, "priority").fill("high");
    await expect(widget(row, "rushNote")).toBeVisible();

    await control(row, "priority").fill("low");
    await expect(widget(row, "rushNote")).toHaveCount(0);

    // typed one key at a time, it only appears once the condition holds
    await control(row, "priority").clear();
    await control(row, "priority").pressSequentially("hig");
    await expect(widget(row, "rushNote")).toHaveCount(0);
    await control(row, "priority").pressSequentially("h");
    await expect(widget(row, "rushNote")).toBeVisible();
  });

  test("a conditional value that was typed is saved with the row", async ({ page }) => {
    await mountScenario(page, "logistics", { warehouses: safe, shipments: lowShipment });
    await editRow(tableIn(formAt(page), "Shipments"), 0);
    const row = formAt(page, 1);
    await control(row, "priority").fill("high");
    await control(row, "rushNote").fill("by noon");
    await submitRow(page, 1);
    await expectDialogs(page, 0);
    expect((await getValues(page)).shipments[0]).toMatchObject({
      priority: "high",
      rushNote: "by noon",
    });
  });

  test("a new shipment shows rushNote once priority is high", async ({ page }) => {
    await mountScenario(page, "logistics", { warehouses: safe });
    await addRow(tableIn(formAt(page), "Shipments"));
    const row = formAt(page, 1);
    await expect(widget(row, "rushNote")).toHaveCount(0);
    await control(row, "priority").fill("high");
    await expect(widget(row, "rushNote")).toBeVisible();
  });

  test("a package courier needs the parent row priority AND a hazardous bin elsewhere", async ({
    page,
  }) => {
    const courierShown = async (warehouses: unknown, priority: string) => {
      await mountScenario(page, "logistics", {
        warehouses,
        shipments: [{ priority, hazmatCert: "c", rushNote: "n", packages: [] }],
      });
      await editRow(tableIn(formAt(page), "Shipments"), 0);
      await addRow(tableIn(formAt(page, 1), "Packages"));
      await expect(widget(formAt(page, 2), "label")).toBeVisible();
      return (await widget(formAt(page, 2), "courier").count()) > 0;
    };

    expect(await courierShown(hazardous, "high")).toBe(true);
    expect(await courierShown(hazardous, "low")).toBe(false); // the parent priority decides
    expect(await courierShown(safe, "high")).toBe(false); // the other list decides
  });

  test("a package sees the shipment priority as edited so far, before that row is saved", async ({
    page,
  }) => {
    await mountScenario(page, "logistics", {
      warehouses: hazardous,
      shipments: [{ priority: "low", hazmatCert: "c", packages: [] }],
    });
    await editRow(tableIn(formAt(page), "Shipments"), 0);
    await control(formAt(page, 1), "priority").fill("high"); // not saved to the outer form yet
    expect((await getValues(page)).shipments[0].priority).toBe("low");

    await addRow(tableIn(formAt(page, 1), "Packages"));
    await expect(widget(formAt(page, 2), "courier")).toBeVisible();
  });

  test("a package row is saved into its shipment and on to the form", async ({ page }) => {
    await mountScenario(page, "logistics", {
      warehouses: hazardous,
      shipments: [{ priority: "high", hazmatCert: "c", rushNote: "n", packages: [] }],
    });
    await editRow(tableIn(formAt(page), "Shipments"), 0);
    await addRow(tableIn(formAt(page, 1), "Packages"));
    await control(formAt(page, 2), "label").fill("box");
    await control(formAt(page, 2), "courier").fill("DHL");
    await submitRow(page, 2);
    await submitRow(page, 1);
    await expectDialogs(page, 0);
    expect((await getValues(page)).shipments).toEqual([
      {
        priority: "high",
        hazmatCert: "c",
        rushNote: "n",
        packages: [{ label: "box", courier: "DHL" }],
      },
    ]);
  });
});
