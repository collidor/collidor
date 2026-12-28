import { expect, test as base, type Locator, type Page } from "@playwright/test";
// type-only: brings the `window.form` / `window.mountScenario` declarations into the specs
import type { ScenarioName } from "./harness/main.ts";

export type { ScenarioName };
export { expect };

/** `test` whose page also fails the test on any uncaught error thrown by the page. */
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.stack ?? error.message));
    await use(page);
    expect(errors, "uncaught errors in the page").toEqual([]);
  },
});

/** Loads the harness and mounts a fresh scenario (every test starts from a clean form). */
export async function mountScenario(
  page: Page,
  name: ScenarioName,
  values?: Record<string, unknown>,
): Promise<void> {
  await page.goto("/");
  await page.waitForFunction(() => typeof window.mountScenario === "function");
  await page.evaluate(([n, v]) => window.mountScenario(n as ScenarioName, v as any), [
    name,
    values,
  ] as const);
}

/** `form.values` of the top-level form. */
export const getValues = (page: Page) =>
  page.evaluate(() => window.form.values as Record<string, any>);

/** Events recorded by the harness on the top-level form (rows' own forms never reach it). */
export const getEvents = (page: Page, type?: string) =>
  page.evaluate(
    (t) => window.events.filter((e) => !t || e.type === t) as Array<{ type: string; detail: any }>,
    type,
  );

export const clearEvents = (page: Page) => page.evaluate(() => void (window.events.length = 0));

/**
 * The `<form>` of the top-level form (depth 0) or of the row form inside the depth-th open dialog
 * (depth 1 = the first dialog, 2 = a dialog opened from inside that one, ...).
 * Scoping to the `<form>` keeps a query from leaking into a nested dialog.
 */
export function formAt(page: Page, depth = 0): Locator {
  if (depth === 0) return page.locator("#app > ui-struct-form > form");
  return dialogAt(page, depth).locator(":scope > .subform-dialog-body > ui-struct-form > form");
}

/** The depth-th open row dialog (1-based). */
export function dialogAt(page: Page, depth: number): Locator {
  return page.locator("ui-dialog[open]").nth(depth - 1);
}

/** Table widget (title row, ui-table, add button) with the given title. */
export function tableIn(form: Locator, title: string): Locator {
  return form.locator(".form-table-wrapper").filter({
    has: form.page().locator(".form-table-title", { hasText: new RegExp(`^\\s*${title}\\s*$`) }),
  });
}

/** Data rows only: an empty table renders one placeholder row, which has no row actions. */
export const rowsOf = (table: Locator) =>
  table.locator("tbody tr").filter({ has: table.page().locator(".btn-action-edit") });

/** The control for a labeled field (works through the shadow DOM of ui-input & co). */
export const control = (form: Locator, label: string) => form.getByLabel(label, { exact: true });

/** `data-key` addressed widget: the stable way to find a field whatever its label. */
export const widget = (form: Locator, key: string) => form.locator(`[data-key="${key}"]`);

export async function addRow(table: Locator): Promise<void> {
  await table.locator(".btn-table-add").click();
}

export const editRow = (table: Locator, index: number) =>
  rowsOf(table).nth(index).locator(".btn-action-edit").click();

export const deleteRow = (table: Locator, index: number) =>
  rowsOf(table).nth(index).locator(".btn-action-del").click();

/** Submits the row form at a depth with its own button ("Add Item" / "Update Item"). */
export const submitRow = (page: Page, depth: number) =>
  formAt(page, depth).locator(".btn-submit").click();

/** Escape closes the top-most dialog. */
export async function pressEscape(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
}

export async function expectDialogs(page: Page, count: number): Promise<void> {
  await expect(page.locator("ui-dialog[open]")).toHaveCount(count);
}
