import {
  expect,
  test,
  addRow,
  clearEvents,
  control,
  deleteRow,
  dialogAt,
  editRow,
  expectDialogs,
  formAt,
  getEvents,
  getValues,
  mountScenario,
  pressEscape,
  rowsOf,
  submitRow,
  tableIn,
} from "./helpers.ts";

test.describe("1. nested object", () => {
  test.beforeEach(async ({ page }) => {
    await mountScenario(page, "nested");
  });

  test("renders a nested struct field as a labeled group", async ({ page }) => {
    const form = formAt(page);
    const group = form.locator('.form-group[data-path="address"]');
    await expect(group).toBeVisible();
    await expect(group.locator(".form-section-title")).toHaveText("address");
    // the children live inside the group; the group's parent field has no widget of its own
    await expect(group.locator('[data-key="address.street"]')).toBeVisible();
    await expect(group.locator('[data-key="address.city"]')).toBeVisible();
    // ...while a top-level field sits outside it
    await expect(group.locator('[data-key="name"]')).toHaveCount(0);
  });

  test("typing into the nested inputs updates form.values.address and emits fieldKey address.city", async ({
    page,
  }) => {
    const form = formAt(page);
    await control(form, "street").pressSequentially("1 Main St");
    await clearEvents(page);
    await control(form, "city").pressSequentially("Rome");

    await expect
      .poll(async () => (await getValues(page)).address)
      .toEqual({ street: "1 Main St", city: "Rome" });

    const changes = await getEvents(page, "ui-form-change");
    expect(changes.length).toBeGreaterThan(0);
    // typing is reported per keystroke, under the full path of the field
    const cityChanges = changes.filter((e) => e.detail.fieldKey === "address.city");
    expect(cityChanges.map((e) => e.detail.fieldValue)).toEqual(
      expect.arrayContaining(["R", "Ro", "Rom", "Rome"]),
    );
    expect(changes.every((e) => e.detail.fieldKey.startsWith("address."))).toBe(true);
    const last = cityChanges.at(-1)!.detail;
    expect(last.fieldValue).toBe("Rome");
    expect(last.values.address).toEqual({ street: "1 Main St", city: "Rome" });
  });

  test("top-level and nested fields do not overwrite each other", async ({ page }) => {
    const form = formAt(page);
    await control(form, "name").fill("Ada");
    await control(form, "city").fill("Rome");
    expect(await getValues(page)).toEqual({ name: "Ada", address: { city: "Rome" } });
  });
});

test.describe("2. table with a row dialog", () => {
  test.beforeEach(async ({ page }) => {
    await mountScenario(page, "table");
  });

  test("starts empty and shows the placeholder", async ({ page }) => {
    const items = tableIn(formAt(page), "Items");
    await expect(items).toBeVisible();
    await expect(rowsOf(items)).toHaveCount(0);
    await expect(items.getByText("No items added yet")).toBeVisible();
  });

  test("+ Add opens a dialog; submitting it adds a row to the table and the values", async ({
    page,
  }) => {
    const items = tableIn(formAt(page), "Items");
    await addRow(items);
    await expectDialogs(page, 1);
    await expect(dialogAt(page, 1)).toBeVisible();
    await expect(dialogAt(page, 1)).toHaveAttribute("title", "Add Items");

    const row = formAt(page, 1);
    await control(row, "sku").fill("A-1");
    await control(row, "qty").fill("5");
    await submitRow(page, 1);

    await expectDialogs(page, 0);
    await expect(rowsOf(items)).toHaveCount(1);
    await expect(rowsOf(items).first()).toContainText("A-1");
    await expect(rowsOf(items).first()).toContainText("5");
    expect(await getValues(page)).toEqual({ items: [{ sku: "A-1", qty: 5 }] });
    // the row dialog's own events do not leak to the outer form; only the committed list does
    const changes = await getEvents(page, "ui-form-change");
    expect(changes.map((e) => e.detail.fieldKey)).toEqual(["items"]);
  });

  test("Edit changes an existing row, and clicking the row opens it too", async ({ page }) => {
    await mountScenario(page, "table", {
      items: [
        { sku: "A-1", qty: 5 },
        { sku: "B-2", qty: 1 },
      ],
    });
    const items = tableIn(formAt(page), "Items");
    await expect(rowsOf(items)).toHaveCount(2);

    await editRow(items, 1);
    await expect(dialogAt(page, 1)).toHaveAttribute("title", "Edit Items");
    const row = formAt(page, 1);
    await expect(control(row, "sku")).toHaveValue("B-2");
    await control(row, "sku").fill("B-9");
    await submitRow(page, 1);

    await expectDialogs(page, 0);
    expect(await getValues(page)).toEqual({
      items: [
        { sku: "A-1", qty: 5 },
        { sku: "B-9", qty: 1 },
      ],
    });
    await expect(rowsOf(items).nth(1)).toContainText("B-9");

    // a click on the row itself edits it as well
    await rowsOf(items).first().locator("td").first().click();
    await expectDialogs(page, 1);
    await expect(control(formAt(page, 1), "sku")).toHaveValue("A-1");
  });

  test("Escape leaves the values unchanged, for both Add and Edit", async ({ page }) => {
    await mountScenario(page, "table", { items: [{ sku: "A-1", qty: 5 }] });
    const items = tableIn(formAt(page), "Items");

    await addRow(items);
    await control(formAt(page, 1), "sku").fill("NEW");
    await pressEscape(page);
    await expectDialogs(page, 0);

    await editRow(items, 0);
    await control(formAt(page, 1), "sku").fill("CHANGED");
    await pressEscape(page);
    await expectDialogs(page, 0);

    expect(await getValues(page)).toEqual({ items: [{ sku: "A-1", qty: 5 }] });
    await expect(rowsOf(items)).toHaveCount(1);
    expect(await getEvents(page, "ui-form-change")).toEqual([]);
  });

  test("the dialog close button leaves the values unchanged, and the next Add starts blank", async ({
    page,
  }) => {
    const items = tableIn(formAt(page), "Items");
    await addRow(items);
    await control(formAt(page, 1), "sku").fill("DRAFT");
    await dialogAt(page, 1).locator("button.close-btn").first().click();
    await expectDialogs(page, 0);
    expect(await getValues(page)).toEqual({});

    await addRow(items);
    await expect(control(formAt(page, 1), "sku")).toHaveValue("");
  });

  test("delete removes the row", async ({ page }) => {
    await mountScenario(page, "table", {
      items: [
        { sku: "A-1", qty: 1 },
        { sku: "B-2", qty: 2 },
        { sku: "C-3", qty: 3 },
      ],
    });
    const items = tableIn(formAt(page), "Items");
    await deleteRow(items, 1);
    await expect(rowsOf(items)).toHaveCount(2);
    expect(await getValues(page)).toEqual({
      items: [
        { sku: "A-1", qty: 1 },
        { sku: "C-3", qty: 3 },
      ],
    });
    await expectDialogs(page, 0); // the delete button must not also open the row
    await expect(rowsOf(items).nth(1)).toContainText("C-3");
  });
});
