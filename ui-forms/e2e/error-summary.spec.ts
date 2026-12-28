import {
  expect,
  test,
  addRow,
  clearEvents,
  control,
  dialogAt,
  formAt,
  getEvents,
  getValues,
  mountScenario,
  submitRow,
  tableIn,
} from "./helpers.ts";
import type { Page } from "@playwright/test";

const summary = (page: Page, depth = 0) =>
  formAt(page, depth).locator(":scope > .form-error-summary");

test.describe("errors with no place on the form", () => {
  test("a form-level refinement is listed in a summary that takes focus, and goes when fixed", async ({
    page,
  }) => {
    await mountScenario(page, "summary", {
      a: "x",
      b: "y",
      needed: "n",
      pages: undefined,
      rows: [],
      y: "y",
    });
    const form = formAt(page);
    await expect(summary(page)).toHaveCount(0);

    await clearEvents(page);
    await form.locator(".btn-submit").click();
    await expect(summary(page)).toBeVisible();
    await expect(summary(page)).toHaveAttribute("role", "alert");
    await expect(summary(page).locator("li")).toHaveText(["A and B must match"]);
    await expect(summary(page)).toBeFocused();
    expect(await getEvents(page, "ui-form-invalid")).toHaveLength(1);
    expect(await getEvents(page, "ui-form-submit")).toHaveLength(0);

    await control(form, "B").fill("x");
    await form.locator(".btn-submit").click();
    await expect(summary(page)).toHaveCount(0);
    await expect.poll(async () => (await getEvents(page, "ui-form-submit")).length).toBe(1);
  });

  test("a field error stays at its field, only the unplaced one is in the summary", async ({
    page,
  }) => {
    await mountScenario(page, "summary", { a: "x", b: "x", y: "y" });
    const form = formAt(page);
    await form.locator(".btn-submit").click();
    await expect(form.locator('ui-field[label="Needed"] .error-text')).toBeVisible();
    await expect(summary(page)).toHaveCount(0); // nothing but a field error: no duplicate
    await expect(
      form.locator('ui-field[label="Needed"] input, ui-field[label="Needed"] ui-input').first(),
    ).toBeVisible();
  });

  test("an error in a tab that is not showing is listed with the field label", async ({ page }) => {
    await mountScenario(page, "summary", { a: "x", b: "x", needed: "n" });
    await formAt(page).locator(".btn-submit").click();
    await expect(summary(page).locator("li")).toHaveText([/^Y: .*required/]);
    // fixing it in the other tab clears the summary
    await formAt(page).locator("ui-tab", { hasText: "Two" }).click();
    await control(formAt(page), "Y").fill("ok");
    await formAt(page).locator(".btn-submit").click();
    await expect(summary(page)).toHaveCount(0);
  });

  test("a row dialog has its own summary for a row-level refinement", async ({ page }) => {
    await mountScenario(page, "summary", { a: "x", b: "x", needed: "n", y: "y" });
    await addRow(tableIn(formAt(page), "Ranges"));
    const row = formAt(page, 1);
    await control(row, "low").fill("5");
    await control(row, "high").fill("1");
    await submitRow(page, 1);
    await expect(summary(page, 1).locator("li")).toHaveText(["Low must not exceed high"]);
    await expect(dialogAt(page, 1)).toBeVisible();
    await expect(summary(page, 0)).toHaveCount(0);
    expect((await getValues(page)).rows ?? []).toEqual([]);

    await control(row, "high").fill("9");
    await submitRow(page, 1);
    await expect(page.locator("ui-dialog[open]")).toHaveCount(0);
    expect((await getValues(page)).rows).toEqual([{ low: 5, high: 9 }]);
  });
});
