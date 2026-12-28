import type { Page } from "@playwright/test";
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
import type { ScenarioName } from "./helpers.ts";

/** Mounts the scenario with a controller the page created, instead of `.schema`. */
async function mountWith(page: Page, name: ScenarioName, values?: Record<string, unknown>) {
  await page.goto("/");
  await page.waitForFunction(() => typeof window.mountWithController === "function");
  await page.evaluate(([n, v]) => window.mountWithController(n as ScenarioName, v as any), [
    name,
    values,
  ] as const);
}

const controllerValues = (page: Page) =>
  page.evaluate(() => window.controller!.getValues() as Record<string, any>);
const listeners = (page: Page, which: "old" | "current") =>
  page.evaluate((w) => {
    const c = (w === "old" ? (window as any).previousController : window.controller) as any;
    return { watchers: c.watchers.size, valueListeners: c.valueListeners.size };
  }, which);
/** The id of the first layout container (steps, tabs, accordion) in the controller's tree. */
const containerId = (page: Page, key: string) =>
  page.evaluate(
    (k) => (window.controller!.getTree().nodes.find((n: any) => n.key === k) as any).id as string,
    key,
  );

test.describe("a controller created by the page", () => {
  test("typing updates controller.getValues(), and the element reports the same values", async ({
    page,
  }) => {
    await mountWith(page, "nested", { name: "Ada" });
    const form = formAt(page);
    await expect(control(form, "name")).toHaveValue("Ada");
    await control(form, "name").fill("Grace");
    await control(form, "street").fill("Main St");
    expect(await controllerValues(page)).toMatchObject({
      name: "Grace",
      address: { street: "Main St" },
    });
    expect(await getValues(page)).toEqual(await controllerValues(page));
  });

  test("controller.setValue from the page updates the DOM, and setErrors shows the message", async ({
    page,
  }) => {
    await mountWith(page, "nested");
    const form = formAt(page);
    await page.evaluate(() => window.controller!.setValue("name", "Set from outside"));
    await expect(control(form, "name")).toHaveValue("Set from outside");
    await page.evaluate(() => window.controller!.setValue("address.city", "Oslo"));
    await expect(control(form, "city")).toHaveValue("Oslo");

    await page.evaluate(() => window.controller!.setErrors({ name: ["Taken"] }));
    await expect(form.locator('ui-field[label="name"] .error-text')).toHaveText("Taken");
  });

  test("setStep drives the wizard", async ({ page }) => {
    await mountWith(page, "wizard", { username: "u" });
    const form = formAt(page);
    const id = await containerId(page, "flow");
    await expect(widget(form, "username")).toBeVisible();
    await page.evaluate((i) => window.controller!.setStep(1, i), id);
    await expect(widget(form, "bio")).toBeVisible();
    await expect(widget(form, "username")).toHaveCount(0);
    await page.evaluate((i) => window.controller!.setStep(0, i), id);
    await expect(widget(form, "username")).toBeVisible();
    // the buttons drive the same controller
    await form.locator(".btn-step-next").click();
    expect(await page.evaluate((i) => window.controller!.getStep(i), id)).toBe(1);
  });

  test("setTab drives the tabs, and toggleOpen the accordion", async ({ page }) => {
    await mountWith(page, "tabs");
    const tabsForm = formAt(page);
    const leftId = await containerId(page, "left");
    await expect(widget(tabsForm, "leftGeneral")).toBeVisible();
    await page.evaluate((i) => window.controller!.setTab(i, "advanced"), leftId);
    await expect(widget(tabsForm, "leftAdvanced")).toBeVisible();
    await expect(widget(tabsForm, "leftGeneral")).toHaveCount(0);
    // the right container, with the same tab keys, was not touched
    await expect(widget(tabsForm, "rightGeneral")).toBeVisible();

    await mountWith(page, "layout");
    const panelsId = await containerId(page, "panels");
    const header = (key: string) =>
      formAt(page).locator(`ui-accordion-item[data-panel="${key}"] button.accordion-header`);
    await expect(header("one")).toHaveAttribute("aria-expanded", "false");
    await page.evaluate((i) => window.controller!.toggleOpen(i, "one"), panelsId);
    await expect(header("one")).toHaveAttribute("aria-expanded", "true");
    await page.evaluate((i) => window.controller!.toggleOpen(i, "two"), panelsId); // two starts open
    await expect(header("two")).toHaveAttribute("aria-expanded", "false");
    // clicking is the same controller
    await header("three").click();
    expect(await page.evaluate((i) => window.controller!.isOpen(i, "three"), panelsId)).toBe(true);
  });

  test("a row dialog works over the external controller and commits into it", async ({ page }) => {
    await mountWith(page, "table", { items: [{ sku: "A", qty: 1 }] });
    const table = tableIn(formAt(page), "Items");
    await expect(rowsOf(table)).toHaveCount(1);

    await addRow(table);
    await control(formAt(page, 1), "sku").fill("B");
    await control(formAt(page, 1), "qty").fill("2");
    // the draft is not in the controller until it is saved
    expect((await controllerValues(page)).items).toEqual([{ sku: "A", qty: 1 }]);
    await submitRow(page, 1);
    await expectDialogs(page, 0);
    expect((await controllerValues(page)).items).toEqual([
      { sku: "A", qty: 1 },
      { sku: "B", qty: 2 },
    ]);

    await editRow(table, 0);
    await control(formAt(page, 1), "sku").fill("A2");
    await submitRow(page, 1);
    await expectDialogs(page, 0);
    expect((await controllerValues(page)).items[0].sku).toBe("A2");
    await page.evaluate(() => window.controller!.arrayRemove("items", 1));
    await expect(rowsOf(table)).toHaveCount(1);
  });

  test("replacing the controller swaps the form, and the old one stops driving it", async ({
    page,
  }) => {
    await mountWith(page, "nested", { name: "First" });
    const form = formAt(page);
    await expect(control(form, "name")).toHaveValue("First");
    await page.evaluate(() => ((window as any).previousController = window.controller));
    await page.evaluate(() => window.replaceController("nested", { name: "Second" }));
    await expect(control(form, "name")).toHaveValue("Second");

    await page.evaluate(() => (window as any).previousController.setValue("name", "ghost"));
    await expect(control(form, "name")).toHaveValue("Second");
    expect(await listeners(page, "old")).toEqual({ watchers: 0, valueListeners: 0 });
    expect(await listeners(page, "current")).toEqual({ watchers: 1, valueListeners: 1 });

    await control(form, "name").fill("Typed");
    expect((await controllerValues(page)).name).toBe("Typed");
    expect(await page.evaluate(() => (window as any).previousController.getValues().name)).toBe(
      "ghost",
    );
  });

  test("setting .schema afterwards goes back to an element-owned controller, without leaking", async ({
    page,
  }) => {
    await mountWith(page, "nested", { name: "Mine" });
    const form = formAt(page);
    await page.evaluate(() => ((window as any).previousController = window.controller));
    await page.evaluate(() => window.useSchema("nested"));
    // the element builds its own controller (values it holds are the ones assigned, not the page's)
    await expect(widget(form, "name")).toBeVisible();
    expect(
      await page.evaluate(() => window.form.controller === (window as any).previousController),
    ).toBe(false);

    await page.evaluate(() =>
      (window as any).previousController.setValue("name", "from the old one"),
    );
    await expect(control(form, "name")).not.toHaveValue("from the old one");
    expect(await listeners(page, "old")).toEqual({ watchers: 0, valueListeners: 0 });

    await control(form, "name").fill("own");
    expect(await getValues(page)).toMatchObject({ name: "own" });
    // the old controller never saw it
    expect(await page.evaluate(() => (window as any).previousController.getValues().name)).toBe(
      "from the old one",
    );
  });

  test("mountScenario (element-owned) and a controller side by side do not share state", async ({
    page,
  }) => {
    await mountScenario(page, "nested", { name: "Owned" });
    await expect(control(formAt(page), "name")).toHaveValue("Owned");
    await mountWith(page, "nested", { name: "External" });
    await expect(control(formAt(page), "name")).toHaveValue("External");
  });
});
