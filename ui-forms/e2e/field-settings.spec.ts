import {
  expect,
  test,
  clearEvents,
  control,
  formAt,
  getEvents,
  getValues,
  mountScenario,
  tableIn,
  widget,
} from "./helpers.ts";
import type { Locator, Page } from "@playwright/test";

const fieldOf = (page: Page, label: string) => formAt(page).locator(`ui-field[label="${label}"]`);
/** Opens a combobox (the arrow; a click on the text input does not toggle it) and returns its options. */
async function openCombo(combo: Locator) {
  const box = combo.locator('[role="combobox"]');
  if ((await box.getAttribute("aria-expanded")) !== "true")
    await combo.locator(".combobox-icons").click();
  await expect(box).toHaveAttribute("aria-expanded", "true");
  return combo.getByRole("option");
}
const focusedKey = (page: Page) =>
  page.evaluate(
    () => (document.activeElement as HTMLElement | null)?.getAttribute("data-key") ?? null,
  );

test.describe("field settings that follow the values", () => {
  test("disabledWhen: the control is really disabled, typing does nothing, the value is kept", async ({
    page,
  }) => {
    await mountScenario(page, "reactive");
    const form = formAt(page);
    await expect(control(form, "Note")).toBeEnabled();
    await control(form, "Note").fill("keep me");

    await control(form, "Mode").fill("locked");
    await expect(control(form, "Note")).toBeDisabled();
    await control(form, "Note").click({ force: true });
    await page.keyboard.type("changed");
    await expect(control(form, "Note")).toHaveValue("keep me");
    expect((await getValues(page)).note).toBe("keep me");

    // and it comes back
    await control(form, "Mode").fill("open");
    await expect(control(form, "Note")).toBeEnabled();
    await control(form, "Note").fill("edited");
    expect((await getValues(page)).note).toBe("edited");
  });

  test("readonlyWhen: the textarea is not editable but is still focusable and readable", async ({
    page,
  }) => {
    await mountScenario(page, "reactive", { memo: "original" });
    const form = formAt(page);
    const memo = widget(form, "memo");
    await expect(memo).toBeEditable();

    await control(form, "Mode").fill("review");
    await expect(memo).not.toBeEditable();
    await expect(memo).toHaveAttribute("readonly", "");
    await expect(memo).toBeEnabled();
    await memo.click();
    await expect(memo).toBeFocused();
    await page.keyboard.type("nope");
    await expect(memo).toHaveValue("original");
    expect((await getValues(page)).memo).toBe("original");

    await control(form, "Mode").fill("");
    await expect(memo).toBeEditable();
  });

  test("hiddenWhen: not in the DOM, still in form.values, back when the condition clears", async ({
    page,
  }) => {
    await mountScenario(page, "reactive");
    const form = formAt(page);
    await control(form, "Secret").fill("s3cret");
    await control(form, "Mode").fill("hide");

    await expect(widget(form, "secret")).toHaveCount(0);
    await expect(fieldOf(page, "Secret")).toHaveCount(0);
    expect((await getValues(page)).secret).toBe("s3cret");

    await control(form, "Mode").fill("show");
    await expect(control(form, "Secret")).toHaveValue("s3cret");
  });

  test("requiredWhen: shows the required marker, blocks submit with the error, then allows it", async ({
    page,
  }) => {
    await mountScenario(page, "reactive");
    const form = formAt(page);
    await expect(fieldOf(page, "VAT id").locator(".required-star")).toHaveCount(0);

    await control(form, "Mode").fill("business");
    await expect(fieldOf(page, "VAT id").locator(".required-star")).toBeVisible();
    await expect(control(form, "VAT id")).toHaveAttribute("aria-required", "true");

    await clearEvents(page);
    await form.locator(".btn-submit").click();
    await expect(fieldOf(page, "VAT id").locator(".error-text")).toBeVisible();
    await expect(fieldOf(page, "VAT id").locator(".error-text")).not.toHaveText("");
    expect(await getEvents(page, "ui-form-invalid")).toHaveLength(1);
    expect(await getEvents(page, "ui-form-submit")).toHaveLength(0);

    await control(form, "VAT id").fill("DE123");
    await form.locator(".btn-submit").click();
    await expect.poll(async () => (await getEvents(page, "ui-form-submit")).length).toBe(1);

    // no longer required: the marker goes and an empty value submits
    await control(form, "Mode").fill("person");
    await control(form, "VAT id").fill("");
    await expect(fieldOf(page, "VAT id").locator(".required-star")).toHaveCount(0);
  });

  test("helpText and description appear in the field helper line", async ({ page }) => {
    await mountScenario(page, "reactive");
    const message = fieldOf(page, "VAT id").locator(".helper-text");
    await expect(message).toContainText("Tax number");
    await expect(message).toContainText("Needed for business customers");
  });

  test("typing in one field flips another live, one key at a time", async ({ page }) => {
    await mountScenario(page, "reactive");
    const form = formAt(page);
    await control(form, "Mode").pressSequentially("lock");
    await expect(control(form, "Note")).toBeEnabled();
    await control(form, "Mode").pressSequentially("ed");
    await expect(control(form, "Note")).toBeDisabled();
    await control(form, "Mode").press("Backspace");
    await expect(control(form, "Note")).toBeEnabled();
  });

  test("keyboard: Tab skips a disabled control and lands on the next one", async ({ page }) => {
    await mountScenario(page, "reactive");
    const form = formAt(page);
    await control(form, "Mode").fill("");
    await control(form, "Mode").focus();
    await page.keyboard.press("Tab");
    expect(await focusedKey(page)).toBe("note");

    await control(form, "Mode").fill("locked");
    await control(form, "Mode").focus();
    await page.keyboard.press("Tab");
    expect(await focusedKey(page)).toBe("memo"); // note is skipped

    // a readonly control stays in the tab order
    await control(form, "Mode").fill("review");
    await control(form, "Mode").focus();
    await page.keyboard.press("Tab");
    expect(await focusedKey(page)).toBe("note");
    await page.keyboard.press("Tab");
    expect(await focusedKey(page)).toBe("memo");
  });
});

test.describe("cascading options", () => {
  test("the city and shipping choices follow the country", async ({ page }) => {
    await mountScenario(page, "reactive");
    const form = formAt(page);
    const cityLabels = () =>
      widget(form, "city").evaluate((el: any) => el.options.map((o: any) => o.label));
    const shipping = () =>
      widget(form, "shipping").evaluate((el) =>
        Array.from(el.querySelectorAll("option")).map((o) => o.value),
      );

    expect(await cityLabels()).toEqual([]);
    await control(form, "Country").fill("DE");
    await expect.poll(cityLabels).toEqual(["Berlin", "Munich"]);
    await expect.poll(shipping).toEqual(["post", "courier"]);

    await control(form, "Country").fill("FR");
    await expect.poll(cityLabels).toEqual(["Paris"]);
    await expect.poll(shipping).toEqual(["pickup"]);

    // and the open dropdown shows exactly them
    await expect(await openCombo(widget(form, "city"))).toHaveText(["Paris"]);
  });

  test("a city left over from another country is kept, not cleared, and makes submit fail visibly", async ({
    page,
  }) => {
    await mountScenario(page, "reactive");
    const form = formAt(page);
    await control(form, "Country").fill("DE");
    await (await openCombo(widget(form, "city"))).filter({ hasText: "Berlin" }).click();
    expect((await getValues(page)).city).toBe("Berlin");

    await control(form, "Country").fill("FR");
    await expect.poll(() => widget(form, "city").evaluate((el: any) => el.options.length)).toBe(1);
    expect((await getValues(page)).city).toBe("Berlin"); // the renderer does not clear it

    await clearEvents(page);
    await form.locator(".btn-submit").click();
    await expect(fieldOf(page, "City").locator(".error-text")).toBeVisible();
    expect(await getEvents(page, "ui-form-invalid")).toHaveLength(1);
    expect(await getEvents(page, "ui-form-submit")).toHaveLength(0);

    await (await openCombo(widget(form, "city"))).filter({ hasText: "Paris" }).click();
    await expect(fieldOf(page, "City").locator(".error-text")).toHaveCount(0);
    await form.locator(".btn-submit").click();
    await expect.poll(async () => (await getEvents(page, "ui-form-submit")).length).toBe(1);
  });

  test("a stale shipping choice fails submit too", async ({ page }) => {
    await mountScenario(page, "reactive", { country: "FR", shipping: "post" });
    const form = formAt(page);
    await form.locator(".btn-submit").click();
    await expect(fieldOf(page, "Shipping").locator(".error-text")).toBeVisible();
  });
});

test.describe("derived value", () => {
  test("the total follows qty and price, is not editable, and is in the submitted values", async ({
    page,
  }) => {
    await mountScenario(page, "reactive");
    const form = formAt(page);
    const total = control(form, "Total");
    await expect(total).toBeDisabled();
    await expect(widget(form, "total")).toHaveAttribute("aria-readonly", "true");

    await control(form, "Qty").fill("3");
    await control(form, "Price").fill("4");
    await expect(total).toHaveValue("12");
    await control(form, "Price").fill("5");
    await expect(total).toHaveValue("15");
    await control(form, "Qty").fill("10");
    await expect(total).toHaveValue("50");

    await total.click({ force: true });
    await page.keyboard.type("999");
    await expect(total).toHaveValue("50");

    await clearEvents(page);
    await form.locator(".btn-submit").click();
    await expect.poll(async () => (await getEvents(page, "ui-form-submit")).length).toBe(1);
    const [submitted] = await getEvents(page, "ui-form-submit");
    expect(submitted.detail.values).toMatchObject({ qty: 10, price: 5, total: 50 });
  });

  test("a total that was stored is replaced by the derived one on screen", async ({ page }) => {
    await mountScenario(page, "reactive", { qty: 2, price: 3, total: 999 });
    await expect(control(formAt(page), "Total")).toHaveValue("6");
  });
});

test.describe("every widget, locked each way", () => {
  const values = {
    textDisabled: "d",
    textReadonly: "r",
    areaDisabled: "d",
    areaReadonly: "r",
    numDisabled: 3,
    numReadonly: 4,
    sliderDisabled: 2,
    sliderReadonly: 5,
    flagDisabled: true,
    flagReadonly: true,
    pickDisabled: "a",
    pickReadonly: "b",
    comboDisabled: "x",
    comboReadonly: "y",
    tagsFree: ["a"],
    tagsDisabled: ["a", "b"],
    tagsReadonly: ["a", "b"],
    rowsFree: [{ sku: "F1" }],
    rowsDisabled: [{ sku: "D1" }, { sku: "D2" }],
    rowsReadonly: [{ sku: "R1" }],
    hiddenText: "hidden value",
    hiddenRows: [{ sku: "H1" }],
    requiredPlain: "x",
  };

  test("text, textarea: native disabled / readonly, typing does nothing", async ({ page }) => {
    await mountScenario(page, "locked", values);
    const form = formAt(page);
    await expect(control(form, "Text free")).toBeEditable();

    await expect(control(form, "Text disabled")).toBeDisabled();
    await expect(control(form, "Text readonly")).not.toBeEditable();
    await expect(control(form, "Text readonly")).toBeEnabled();
    await expect(control(form, "Text readonly")).toHaveAttribute("readonly", "");
    await expect(widget(form, "areaDisabled")).toBeDisabled();
    await expect(widget(form, "areaReadonly")).toHaveAttribute("readonly", "");
    await expect(widget(form, "areaReadonly")).toBeEnabled();

    for (const [label, key] of [
      ["Text readonly", "textReadonly"],
      ["Area readonly", "areaReadonly"],
    ] as const) {
      await control(form, label).click();
      await page.keyboard.type("zzz");
      expect((await getValues(page))[key]).toBe("r");
    }
    for (const [label, key] of [
      ["Text disabled", "textDisabled"],
      ["Area disabled", "areaDisabled"],
    ] as const) {
      await control(form, label).click({ force: true });
      await page.keyboard.type("zzz");
      expect((await getValues(page))[key]).toBe("d");
    }
  });

  test("number, slider, switch, select, combobox: disabled, and aria-readonly when readonly", async ({
    page,
  }) => {
    await mountScenario(page, "locked", values);
    const form = formAt(page);
    for (const key of [
      "numDisabled",
      "sliderDisabled",
      "flagDisabled",
      "pickDisabled",
      "comboDisabled",
    ]) {
      await expect(widget(form, key), key).toHaveAttribute("disabled", "");
      await expect(widget(form, key), key).not.toHaveAttribute("aria-readonly", "true");
    }
    for (const key of [
      "numReadonly",
      "sliderReadonly",
      "flagReadonly",
      "pickReadonly",
      "comboReadonly",
    ]) {
      await expect(widget(form, key), key).toHaveAttribute("disabled", "");
      await expect(widget(form, key), key).toHaveAttribute("aria-readonly", "true");
    }
    // really inert: the inner controls are disabled, and nothing changes on interaction
    await expect(control(form, "Num readonly")).toBeDisabled();
    await widget(form, "flagReadonly").click({ force: true });
    await widget(form, "comboReadonly").locator(".combobox-icons").click({ force: true });
    await expect(widget(form, "comboReadonly").getByRole("option")).toHaveCount(0);
    await expect(widget(form, "comboReadonly").locator('[role="combobox"]')).not.toHaveAttribute(
      "aria-expanded",
      "true",
    );
    const after = await getValues(page);
    expect(after).toMatchObject({
      flagReadonly: true,
      comboReadonly: "y",
      numReadonly: 4,
      sliderReadonly: 5,
    });
    await expect(widget(form, "sliderReadonly").locator("input")).toBeDisabled();
  });

  test("tags: disabled keeps the chips without remove buttons, readonly drops the input too", async ({
    page,
  }) => {
    await mountScenario(page, "locked", values);
    const form = formAt(page);
    const tagsOf = (label: string) =>
      form.locator("ui-field", { has: page.locator(`label:text-is("${label}")`) });
    const free = tagsOf("Tags free");
    await expect(free.locator(".tag-del-btn")).toHaveCount(1);
    await expect(free.locator(".tag-input")).toBeEnabled();

    const off = tagsOf("Tags disabled");
    await expect(off.locator(".tag-chip")).toHaveCount(2);
    await expect(off.locator(".tag-del-btn")).toHaveCount(0);
    await expect(off.locator(".tag-input")).toBeDisabled();

    const ro = tagsOf("Tags readonly");
    await expect(ro.locator(".tag-chip")).toHaveText([/a/, /b/]);
    await expect(ro.locator(".tag-del-btn")).toHaveCount(0);
    await expect(ro.locator(".tag-input")).toHaveCount(0);
    await expect(ro.locator(".tags-container")).toHaveAttribute("aria-readonly", "true");
  });

  test("table: rows stay visible, add / edit / delete only on the editable one", async ({
    page,
  }) => {
    await mountScenario(page, "locked", values);
    const form = formAt(page);
    const free = tableIn(form, "Rows free");
    await expect(free.locator(".btn-table-add")).toBeVisible();
    await expect(free.locator(".btn-action-edit")).toHaveCount(1);
    await expect(free.locator(".btn-action-del")).toHaveCount(1);

    for (const [title, rows] of [
      ["Rows disabled", ["D1", "D2"]],
      ["Rows readonly", ["R1"]],
    ] as const) {
      const table = tableIn(form, title);
      await expect(table.locator(".btn-table-add"), title).toHaveCount(0);
      await expect(table.locator(".btn-action-edit"), title).toHaveCount(0);
      await expect(table.locator(".btn-action-del"), title).toHaveCount(0);
      for (const sku of rows) await expect(table.getByText(sku), title).toBeVisible();
      // clicking a row opens nothing
      await table.getByText(rows[0]).click();
      await expect(page.locator("ui-dialog[open]")).toHaveCount(0);
    }
    await expect(tableIn(form, "Rows disabled")).toHaveAttribute("aria-disabled", "true");
    await expect(tableIn(form, "Rows readonly")).toHaveAttribute("aria-readonly", "true");
  });

  test("hidden: nothing rendered, value and rows still in form.values", async ({ page }) => {
    await mountScenario(page, "locked", values);
    const form = formAt(page);
    await expect(widget(form, "hiddenText")).toHaveCount(0);
    await expect(form.locator(".form-table-title", { hasText: "Hidden rows" })).toHaveCount(0);
    const current = await getValues(page);
    expect(current.hiddenText).toBe("hidden value");
    expect(current.hiddenRows).toEqual([{ sku: "H1" }]);
  });

  test("placeholder, description + helpText, and the required marker", async ({ page }) => {
    await mountScenario(page, "locked", values);
    const form = formAt(page);
    await expect(control(form, "Helped")).toHaveAttribute("placeholder", "type here");
    const helper = form.locator('ui-field[label="Helped"] .helper-text');
    await expect(helper).toContainText("The description");
    await expect(helper).toContainText("The help text");
    await expect(form.locator('ui-field[label="Required plain"] .required-star')).toBeVisible();
    await expect(form.locator('ui-field[label="Helped"] .required-star')).toHaveCount(0);
  });
});
