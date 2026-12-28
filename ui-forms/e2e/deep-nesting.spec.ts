import {
  expect,
  test,
  addRow,
  control,
  dialogAt,
  editRow,
  expectDialogs,
  formAt,
  getValues,
  mountScenario,
  pressEscape,
  rowsOf,
  submitRow,
  tableIn,
} from "./helpers.ts";

// orders[] -> lines[] -> allocations[]: each table's dialog is opened from inside the previous one.
test.describe("3. three levels of tables", () => {
  test.beforeEach(async ({ page }) => {
    await mountScenario(page, "deep");
  });

  test("fills all three dialogs and commits inner-to-outer into the nested structure", async ({
    page,
  }) => {
    await addRow(tableIn(formAt(page, 0), "Orders"));
    await expectDialogs(page, 1);
    await control(formAt(page, 1), "ref").fill("ORD-1");

    await addRow(tableIn(formAt(page, 1), "Lines"));
    await expectDialogs(page, 2);
    await control(formAt(page, 2), "sku").fill("SKU-1");

    await addRow(tableIn(formAt(page, 2), "Allocations"));
    await expectDialogs(page, 3);
    await control(formAt(page, 3), "bin").fill("BIN-A");
    await control(formAt(page, 3), "qty").fill("4");

    // nothing has reached the outer form yet
    expect(await getValues(page)).toEqual({});

    await submitRow(page, 3);
    await expectDialogs(page, 2);
    await expect(rowsOf(tableIn(formAt(page, 2), "Allocations"))).toHaveCount(1);
    expect(await getValues(page)).toEqual({});

    await submitRow(page, 2);
    await expectDialogs(page, 1);
    await expect(rowsOf(tableIn(formAt(page, 1), "Lines"))).toHaveCount(1);
    expect(await getValues(page)).toEqual({});

    await submitRow(page, 1);
    await expectDialogs(page, 0);
    await expect(rowsOf(tableIn(formAt(page, 0), "Orders"))).toHaveCount(1);

    expect(await getValues(page)).toEqual({
      orders: [
        { ref: "ORD-1", lines: [{ sku: "SKU-1", allocations: [{ bin: "BIN-A", qty: 4 }] }] },
      ],
    });
  });

  test("cancelling the middle dialog discards the inner commit", async ({ page }) => {
    await addRow(tableIn(formAt(page, 0), "Orders"));
    await control(formAt(page, 1), "ref").fill("ORD-1");

    await addRow(tableIn(formAt(page, 1), "Lines"));
    await control(formAt(page, 2), "sku").fill("SKU-1");
    await addRow(tableIn(formAt(page, 2), "Allocations"));
    await control(formAt(page, 3), "bin").fill("BIN-A");
    await submitRow(page, 3);
    // the inner row is committed into the middle dialog...
    await expect(rowsOf(tableIn(formAt(page, 2), "Allocations"))).toHaveCount(1);

    // ...but the middle dialog is cancelled
    await pressEscape(page);
    await expectDialogs(page, 1);
    await expect(rowsOf(tableIn(formAt(page, 1), "Lines"))).toHaveCount(0);

    await submitRow(page, 1);
    await expectDialogs(page, 0);
    const values = await getValues(page);
    expect(values.orders).toHaveLength(1);
    expect(values.orders[0].ref).toBe("ORD-1");
    expect(values.orders[0].lines ?? []).toEqual([]);

    // a fresh line dialog opened afterwards is blank, not left over from the cancelled one
    await editRow(tableIn(formAt(page, 0), "Orders"), 0);
    await addRow(tableIn(formAt(page, 1), "Lines"));
    await expect(control(formAt(page, 2), "sku")).toHaveValue("");
    await expect(rowsOf(tableIn(formAt(page, 2), "Allocations"))).toHaveCount(0);
  });

  test("cancelling the outer dialog discards everything committed inside it", async ({ page }) => {
    await addRow(tableIn(formAt(page, 0), "Orders"));
    await control(formAt(page, 1), "ref").fill("ORD-1");
    await addRow(tableIn(formAt(page, 1), "Lines"));
    await control(formAt(page, 2), "sku").fill("SKU-1");
    await submitRow(page, 2);
    await expect(rowsOf(tableIn(formAt(page, 1), "Lines"))).toHaveCount(1);

    await dialogAt(page, 1).locator("button.close-btn").first().click();
    await expectDialogs(page, 0);
    expect(await getValues(page)).toEqual({});
  });

  test("editing an inner row of existing data round-trips through all three levels", async ({
    page,
  }) => {
    const initial = {
      orders: [
        {
          ref: "O-1",
          lines: [
            {
              sku: "S-1",
              allocations: [
                { bin: "A", qty: 1 },
                { bin: "B", qty: 2 },
              ],
            },
          ],
        },
        { ref: "O-2", lines: [] },
      ],
    };
    await mountScenario(page, "deep", initial);

    await editRow(tableIn(formAt(page, 0), "Orders"), 0);
    await expect(control(formAt(page, 1), "ref")).toHaveValue("O-1");
    await editRow(tableIn(formAt(page, 1), "Lines"), 0);
    await expect(control(formAt(page, 2), "sku")).toHaveValue("S-1");
    await expect(rowsOf(tableIn(formAt(page, 2), "Allocations"))).toHaveCount(2);
    await editRow(tableIn(formAt(page, 2), "Allocations"), 1);
    await expect(control(formAt(page, 3), "bin")).toHaveValue("B");
    await control(formAt(page, 3), "bin").fill("B2");
    await submitRow(page, 3);
    await submitRow(page, 2);
    await submitRow(page, 1);
    await expectDialogs(page, 0);

    expect(await getValues(page)).toEqual({
      orders: [
        {
          ref: "O-1",
          lines: [
            {
              sku: "S-1",
              allocations: [
                { bin: "A", qty: 1 },
                { bin: "B2", qty: 2 },
              ],
            },
          ],
        },
        { ref: "O-2", lines: [] },
      ],
    });
  });
});
