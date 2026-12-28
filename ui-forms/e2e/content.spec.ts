import { expect, test, clearEvents, control, formAt, getEvents, mountScenario } from "./helpers.ts";

test.describe("ui-only nodes", () => {
  test("headings by level, text, alerts by tone, divider and spacer", async ({ page }) => {
    await mountScenario(page, "content");
    const form = formAt(page);
    await expect(form.locator("h1.form-heading")).toHaveText("Big title");
    await expect(form.locator("h4.form-heading")).toHaveText("Small title");
    await expect(form.locator(".form-text")).toHaveText("Some intro text");
    await expect(form.locator('ui-alert[variant="warning"]')).toContainText("Careful");
    await expect(form.locator('ui-alert[variant="warning"]')).toHaveAttribute("title", "Heads up");
    await expect(form.locator('ui-alert[variant="danger"]')).toContainText("Broken");
    await expect(form.locator("hr.form-divider")).toBeVisible();
    expect((await form.locator(".form-spacer").boundingBox())!.height).toBeCloseTo(40, 0);
  });

  test("computed displays update live, from a formula and from a function", async ({ page }) => {
    await mountScenario(page, "content");
    const form = formAt(page);
    const total = form.locator(".form-computed-box", { hasText: "Total" }).locator(".computed-val");
    const summary = form
      .locator(".form-computed-box", { hasText: "Summary" })
      .locator(".computed-val");
    await control(form, "Qty").fill("3");
    await control(form, "Price").fill("4");
    await expect(total).toHaveText("12");
    await expect(summary).toHaveText("q=3");
    await control(form, "Qty").fill("5");
    await expect(total).toHaveText("20");
    await expect(summary).toHaveText("q=5");
  });

  test("a function button gets the current values, a submit button submits", async ({ page }) => {
    await mountScenario(page, "content");
    const form = formAt(page);
    await control(form, "Qty").fill("7");
    await form.locator(".form-button-container ui-button", { hasText: "Note it" }).click();
    expect(await page.evaluate(() => (window as any).lastAction)).toMatchObject({ qty: 7 });

    await clearEvents(page);
    await form.locator(".form-button-container ui-button", { hasText: "Send it" }).click();
    await expect.poll(async () => (await getEvents(page, "ui-form-submit")).length).toBe(1);
    const [submitted] = await getEvents(page, "ui-form-submit");
    expect(submitted.detail.values).toMatchObject({ qty: 7 });
  });

  test("a slot node renders the light-DOM children given for it, between its neighbours", async ({
    page,
  }) => {
    await mountScenario(page, "content");
    const form = formAt(page);
    const slotted = form.locator('.form-slot[data-slot="extra"] #slotted');
    await expect(slotted).toHaveText("Slotted content");
    // it sits after the buttons and before the submit row
    const order = await form.evaluate((f) =>
      Array.from(f.querySelectorAll(".form-button-container, .form-slot, .form-actions")).map(
        (e) => e.className.split(" ")[0],
      ),
    );
    expect(order).toEqual([
      "form-button-container",
      "form-button-container",
      "form-slot",
      "form-actions",
    ]);
  });
});
