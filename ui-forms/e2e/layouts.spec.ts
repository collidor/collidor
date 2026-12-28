import { expect, test, formAt, getValues, mountScenario, widget } from "./helpers.ts";
import type { Locator, Page } from "@playwright/test";

const box = async (locator: Locator) => {
  const b = await locator.boundingBox();
  if (!b) throw new Error("element has no box");
  return b;
};
const fieldOf = (page: Page, label: string) => formAt(page).locator(`ui-field[label="${label}"]`);
const item = (page: Page, key: string) =>
  formAt(page).locator(`ui-accordion-item[data-panel="${key}"]`);
const expanded = (page: Page, key: string) => item(page, key).locator("button.accordion-header");

test.describe("grid", () => {
  test("columns, gap and align are applied to the grid", async ({ page }) => {
    await mountScenario(page, "layout");
    const style = await formAt(page)
      .locator(".form-grid")
      .evaluate((el) => {
        const c = getComputedStyle(el);
        return {
          columns: c.gridTemplateColumns.split(" ").length,
          gap: c.columnGap,
          align: c.alignItems,
        };
      });
    expect(style).toEqual({ columns: 4, gap: "8px", align: "start" });
  });

  test("spans (by child key) and colSpan (fallback) decide the width of each cell", async ({
    page,
  }) => {
    await mountScenario(page, "layout");
    const [a, b, c, d, e] = await Promise.all(
      ["Alpha", "Beta", "Gamma", "Delta", "Epsilon"].map((l) => box(fieldOf(page, l))),
    );
    const gap = 8;
    // one column is d; a span of 2 is two columns and the gap between them
    expect(a.width).toBeCloseTo(2 * d.width + gap, 0);
    expect(b.width).toBeCloseTo(a.width, 0);
    expect(c.width).toBeCloseTo(a.width, 0); // colSpan: 2 (no entry in spans)
    expect(e.width).toBeCloseTo(d.width, 0); // spans { e: 1 } beats colSpan: 3
    // rows: a + b, then c + d + e
    expect(b.y).toBeCloseTo(a.y, 0);
    expect(c.y).toBeGreaterThan(a.y + a.height - 1);
    expect(d.y).toBeCloseTo(c.y, 0);
    expect(e.y).toBeCloseTo(c.y, 0);
    expect(d.x).toBeGreaterThan(c.x + c.width);
  });
});

test.describe("split", () => {
  test("horizontal split shares the width by ratio, side by side", async ({ page }) => {
    await mountScenario(page, "layout");
    const split = formAt(page).locator(".form-split").first();
    const left = await box(split.locator('[data-pane="left"]'));
    const right = await box(split.locator('[data-pane="right"]'));
    const whole = await box(split);
    expect(left.y).toBeCloseTo(right.y, 0);
    expect(right.x).toBeGreaterThanOrEqual(left.x + left.width - 1);
    expect(left.width / right.width).toBeCloseTo(1 / 3, 1); // ratio [1, 3]
    expect(left.width + right.width).toBeCloseTo(whole.width, 0);
    // the content really sits in its pane
    const text = await box(fieldOf(page, "Left text"));
    expect(text.x).toBeGreaterThanOrEqual(left.x - 1);
    expect(text.x + text.width).toBeLessThanOrEqual(left.x + left.width + 1);
  });

  test("vertical split stacks the panes", async ({ page }) => {
    await mountScenario(page, "layout");
    const split = formAt(page).locator(".form-split.vertical");
    const top = await box(split.locator('[data-pane="top"]'));
    const bottom = await box(split.locator('[data-pane="bottom"]'));
    expect(bottom.y).toBeGreaterThanOrEqual(top.y + top.height - 1);
    expect(bottom.x).toBeCloseTo(top.x, 0);
    expect(bottom.width).toBeCloseTo(top.width, 0);
  });
});

test.describe("accordion", () => {
  test("defaultOpen: the marked panel starts open, the others closed", async ({ page }) => {
    await mountScenario(page, "layout");
    await expect(expanded(page, "one")).toHaveAttribute("aria-expanded", "false");
    await expect(expanded(page, "two")).toHaveAttribute("aria-expanded", "true");
    await expect(expanded(page, "three")).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByLabel("Two text", { exact: true })).toBeVisible();
    await expect(page.getByLabel("One text", { exact: true })).toBeHidden();
    await expect(item(page, "two")).toContainText("Second panel");
  });

  test("opens and closes on click, and keeps its state through unrelated edits", async ({
    page,
  }) => {
    await mountScenario(page, "layout");
    const form = formAt(page);

    await expanded(page, "one").click();
    await expect(expanded(page, "one")).toHaveAttribute("aria-expanded", "true");
    await expect(form.getByLabel("One text", { exact: true })).toBeVisible();
    // panels are independent: two stayed open
    await expect(expanded(page, "two")).toHaveAttribute("aria-expanded", "true");

    // typing elsewhere re-renders the whole form; the panels keep their state
    await form.getByLabel("Two text", { exact: true }).fill("hello");
    await form.getByLabel("Alpha", { exact: true }).fill("a");
    await expect(expanded(page, "one")).toHaveAttribute("aria-expanded", "true");
    await expect(expanded(page, "two")).toHaveAttribute("aria-expanded", "true");

    await expanded(page, "two").click();
    await expect(expanded(page, "two")).toHaveAttribute("aria-expanded", "false");
    await form.getByLabel("One text", { exact: true }).fill("typed");
    await expect(expanded(page, "two")).toHaveAttribute("aria-expanded", "false");
    await expect(form.getByLabel("Two text", { exact: true })).toBeHidden();

    // hidden panel content is still in the form
    expect(await getValues(page)).toMatchObject({ oneText: "typed", twoText: "hello", a: "a" });

    // the controller is the source of truth
    const state = await page.evaluate(() => {
      const c = (window.form as any).controller;
      return c.getState().openPanels;
    });
    expect(Object.values(state)[0]).toEqual({ one: true, two: false });
  });

  test("keyboard: the header is a focusable button that toggles on Enter", async ({ page }) => {
    await mountScenario(page, "layout");
    await expanded(page, "three").focus();
    await page.keyboard.press("Enter");
    await expect(expanded(page, "three")).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Enter");
    await expect(expanded(page, "three")).toHaveAttribute("aria-expanded", "false");
  });

  test("opening a panel from the controller opens it on screen", async ({ page }) => {
    await mountScenario(page, "layout");
    await page.evaluate(() => {
      const c = (window.form as any).controller;
      const id = c.getTree().nodes.find((n: any) => n.key === "panels").id;
      c.setOpen(id, "three", true);
    });
    await expect(expanded(page, "three")).toHaveAttribute("aria-expanded", "true");
  });
});

test.describe("tabs", () => {
  test("defaultTab is shown first, and switching works", async ({ page }) => {
    await mountScenario(page, "layout");
    const form = formAt(page);
    await expect(widget(form, "advancedText")).toBeVisible();
    await expect(widget(form, "generalText")).toHaveCount(0);
    await expect(form.locator("ui-tab[active]")).toHaveText("Advanced");

    await form.locator("ui-tab", { hasText: "General" }).click();
    await expect(widget(form, "generalText")).toBeVisible();
    await expect(widget(form, "advancedText")).toHaveCount(0);
  });
});
