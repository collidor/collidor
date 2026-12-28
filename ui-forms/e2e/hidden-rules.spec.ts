import {
  expect,
  test,
  addRow,
  clearEvents,
  control,
  formAt,
  getEvents,
  getValues,
  mountScenario,
  submitRow,
  tableIn,
  widget,
} from "./helpers.ts";
import type { Page } from "@playwright/test";

const submit = async (page: Page) => {
  await clearEvents(page);
  await formAt(page).locator(".btn-submit").click();
};
const submitted = async (page: Page) => (await getEvents(page, "ui-form-submit")).length;
const invalid = async (page: Page) => (await getEvents(page, "ui-form-invalid")).length;

test.describe("a hidden field never blocks the form", () => {
  test("required, empty, hidden (static and hiddenWhen): submit fires, nothing is shown", async ({
    page,
  }) => {
    await mountScenario(page, "hiddenRules", { kind: "plain" });
    const form = formAt(page);
    await expect(widget(form, "coupon")).toHaveCount(0);
    await expect(widget(form, "fixed")).toHaveCount(0);
    await expect(form.locator(".required-star")).toHaveCount(0);

    await submit(page);
    await expect.poll(() => submitted(page)).toBe(1);
    expect(await invalid(page)).toBe(0);
    await expect(form.locator(".error-text, .form-error-summary")).toHaveCount(0);
  });

  test("a hidden field with an invalid value, a hidden group and a hidden table with a bad row do not block", async ({
    page,
  }) => {
    await mountScenario(page, "hiddenRules", {
      kind: "plain",
      count: "not a number",
      rows: [{ sku: "" }],
      ghost: {},
    });
    const form = formAt(page);
    await expect(form.locator(".form-group")).toHaveCount(0);
    await expect(form.locator(".form-table-wrapper")).toHaveCount(0);
    await submit(page);
    await expect.poll(() => submitted(page)).toBe(1);
    await expect(form.locator(".error-text, .form-error-summary")).toHaveCount(0);
    // what the hidden fields hold is untouched
    expect(await getValues(page)).toMatchObject({ count: "not a number", rows: [{ sku: "" }] });
  });

  test("when hiddenWhen flips to visible the same empty value blocks, with the error at the field", async ({
    page,
  }) => {
    await mountScenario(page, "hiddenRules", { kind: "plain" });
    const form = formAt(page);
    await control(form, "Kind").fill("promo");
    await expect(control(form, "Coupon")).toBeVisible();
    await expect(form.locator('ui-field[label="Coupon"] .required-star')).toBeVisible();

    await submit(page);
    await expect(form.locator('ui-field[label="Coupon"] .error-text')).toBeVisible();
    await expect(form.locator(".form-error-summary")).toHaveCount(0);
    expect(await invalid(page)).toBe(1);
    expect(await submitted(page)).toBe(0);

    // hidden again: the block goes with it
    await control(form, "Kind").fill("plain");
    await expect(widget(form, "coupon")).toHaveCount(0);
    await submit(page);
    await expect.poll(() => submitted(page)).toBe(1);
  });

  test("in a row dialog a hidden required field does not block saving the row", async ({
    page,
  }) => {
    await mountScenario(page, "hiddenInside");
    await addRow(tableIn(formAt(page), "Items"));
    const row = formAt(page, 1);
    await expect(widget(row, "secret")).toHaveCount(0);
    await submitRow(page, 1);
    await expect(
      row.locator('ui-field[label="sku"] .error-text, ui-field[label="Sku"] .error-text').first(),
    ).toBeVisible();
    await control(row, "sku").fill("A1");
    await submitRow(page, 1);
    await expect(page.locator("ui-dialog[open]")).toHaveCount(0);
    expect((await getValues(page)).items[0]).toMatchObject({ sku: "A1" });
  });

  test("in a wizard a hidden required field does not block Next", async ({ page }) => {
    await mountScenario(page, "hiddenInside");
    const form = formAt(page);
    await expect(widget(form, "h")).toHaveCount(0);
    await form.locator(".btn-step-next").click();
    await expect(control(form, "B")).toBeVisible();
    await expect(form.locator(".step-alert")).toHaveCount(0);
  });
});
