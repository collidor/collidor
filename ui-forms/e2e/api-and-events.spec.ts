import {
  clearEvents,
  control,
  expect,
  formAt,
  getEvents,
  getValues,
  mountScenario,
  rowsOf,
  tableIn,
  test,
} from "./helpers.ts";

const orders = [
  { ref: "A", lines: [] },
  { ref: "B", lines: [] },
];

test.describe("9. events and the imperative API", () => {
  test("ui-form-change carries { values, fieldKey, fieldValue } for a path-addressed write", async ({
    page,
  }) => {
    await mountScenario(page, "deep", { orders });
    await page.evaluate(() => window.form.setFieldValue("orders[1].ref", "Z"));

    const changes = await getEvents(page, "ui-form-change");
    expect(changes).toHaveLength(1);
    expect(changes[0].detail).toEqual({
      values: { orders: [orders[0], { ref: "Z", lines: [] }] },
      fieldKey: "orders[1].ref",
      fieldValue: "Z",
    });
  });

  test("getFieldValue reads dotted and indexed paths, and whole subtrees", async ({ page }) => {
    await mountScenario(page, "deep", { orders });
    const read = (path: string) => page.evaluate((p) => window.form.getFieldValue(p), path);

    expect(await read("orders[0].ref")).toBe("A");
    expect(await read("orders[1].ref")).toBe("B");
    expect(await read("orders[1]")).toEqual(orders[1]);
    expect(await read("orders")).toEqual(orders);
    expect(await read("orders[5].ref")).toBeUndefined();
    expect(await read("nope.nothing")).toBeUndefined();
  });

  test("setFieldValue writes a path immutably and the table shows it", async ({ page }) => {
    await mountScenario(page, "deep", { orders });
    const result = await page.evaluate(() => {
      const before = window.form.values as any;
      window.form.setFieldValue("orders[0].ref", "A2");
      return {
        beforeRef: before.orders[0].ref, // a snapshot taken earlier must not change under the caller
        afterRef: (window.form.values as any).orders[0].ref,
        sibling: window.form.getFieldValue("orders[1].ref"),
      };
    });
    expect(result).toEqual({ beforeRef: "A", afterRef: "A2", sibling: "B" });

    const table = tableIn(formAt(page), "Orders");
    await expect(rowsOf(table).nth(0)).toContainText("A2");
    await expect(rowsOf(table).nth(1)).toContainText("B");
  });

  test("setFieldValue creates the missing containers along a path", async ({ page }) => {
    await mountScenario(page, "nested");
    await page.evaluate(() => window.form.setFieldValue("address.city", "Oslo"));
    expect(await getValues(page)).toEqual({ address: { city: "Oslo" } });
    await expect(control(formAt(page), "city")).toHaveValue("Oslo");
    expect(await page.evaluate(() => window.form.getFieldValue("address.city"))).toBe("Oslo");
  });

  test("the values setter replaces the values (no merge) and re-renders", async ({ page }) => {
    await mountScenario(page, "deep", { orders });
    const table = tableIn(formAt(page), "Orders");
    await expect(rowsOf(table)).toHaveCount(2);

    await page.evaluate(() => {
      window.form.values = { orders: [{ ref: "ONLY", lines: [] }] };
    });
    expect(await getValues(page)).toEqual({ orders: [{ ref: "ONLY", lines: [] }] });
    await expect(rowsOf(table)).toHaveCount(1);
    await expect(rowsOf(table).first()).toContainText("ONLY");

    await page.evaluate(() => {
      window.form.values = {};
    });
    expect(await getValues(page)).toEqual({});
    await expect(rowsOf(table)).toHaveCount(0);
  });

  test("the values setter updates inputs of a plain form", async ({ page }) => {
    await mountScenario(page, "nested", { name: "Ada", address: { street: "Main", city: "Rome" } });
    const form = formAt(page);
    await expect(control(form, "name")).toHaveValue("Ada");
    await expect(control(form, "street")).toHaveValue("Main");

    await page.evaluate(() => {
      window.form.values = { name: "Bob" };
    });
    await expect(control(form, "name")).toHaveValue("Bob");
    await expect(control(form, "street")).toHaveValue("");
    await expect(control(form, "city")).toHaveValue("");
  });

  test("validate() returns false and shows the errors, then true once the values are complete", async ({
    page,
  }) => {
    await mountScenario(page, "validation", { contacts: [] });
    const form = formAt(page);

    expect(await page.evaluate(() => window.form.validate())).toBe(false);
    expect(await page.evaluate(() => window.form.errors)).toEqual({
      name: 'Field "name" is required',
      email: 'Field "email" is required',
    });
    await expect(form.getByText('Field "name" is required')).toBeVisible();
    // validate() reports; it neither submits nor announces
    expect(await getEvents(page, "ui-form-invalid")).toEqual([]);
    expect(await getEvents(page, "ui-form-submit")).toEqual([]);

    // writing a field through the API clears that field's error
    await page.evaluate(() => window.form.setFieldValue("name", "Ada"));
    await expect(form.getByText('Field "name" is required')).toHaveCount(0);
    await expect(form.getByText('Field "email" is required')).toBeVisible();

    await page.evaluate(() => window.form.setFieldValue("email", "ada@example.com"));
    expect(await page.evaluate(() => window.form.validate())).toBe(true);
    expect(await page.evaluate(() => window.form.errors)).toEqual({});
    await expect(form.locator("[invalid]")).toHaveCount(0);
  });

  test("submit() is the programmatic twin of the button: false + invalid, or true + submit", async ({
    page,
  }) => {
    await mountScenario(page, "validation", { contacts: [] });

    expect(await page.evaluate(() => window.form.submit())).toBe(false);
    expect(await getEvents(page, "ui-form-invalid")).toHaveLength(1);
    expect(await getEvents(page, "ui-form-submit")).toEqual([]);

    await page.evaluate(() => {
      window.form.setFieldValue("name", "Ada");
      window.form.setFieldValue("email", "ada@example.com");
    });
    await clearEvents(page);
    expect(await page.evaluate(() => window.form.submit())).toBe(true);
    const submits = await getEvents(page, "ui-form-submit");
    expect(submits).toHaveLength(1);
    expect(submits[0].detail).toEqual({
      values: { contacts: [], name: "Ada", email: "ada@example.com" },
    });
  });

  test("the errors setter shows consumer-supplied (e.g. server-side) errors on the field", async ({
    page,
  }) => {
    await mountScenario(page, "nested");
    const form = formAt(page);
    await page.evaluate(() => {
      window.form.errors = { name: "Name already taken" };
    });
    await expect(form.getByText("Name already taken")).toBeVisible();
    await expect(form.locator('ui-input[data-key="name"]')).toHaveAttribute("invalid", "");

    await control(form, "name").fill("Other");
    await expect(form.getByText("Name already taken")).toHaveCount(0);
  });

  test("typing in the UI and the API see the same values", async ({ page }) => {
    await mountScenario(page, "nested");
    await control(formAt(page), "name").fill("Ada");
    expect(await page.evaluate(() => window.form.getFieldValue("name"))).toBe("Ada");
    await page.evaluate(() => window.form.setFieldValue("name", "Grace"));
    await expect(control(formAt(page), "name")).toHaveValue("Grace");
  });
});
