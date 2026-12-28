import type { Locator, Page } from "@playwright/test";
import {
  addRow,
  clearEvents,
  control,
  editRow,
  expect,
  expectDialogs,
  formAt,
  getEvents,
  getValues,
  mountScenario,
  submitRow,
  tableIn,
  test,
  widget,
} from "./helpers.ts";

/** What the harness' data provider has been asked, in order (params as the form sent them). */
const calls = (page: Page) =>
  page.evaluate(() => window.providerCalls.map((c) => ({ key: c.key, country: c.params.country })));

/** Opens a combobox (the arrow; a click on the text input does not toggle it). */
async function open(combo: Locator): Promise<Locator> {
  const box = combo.locator('[role="combobox"]');
  if ((await box.getAttribute("aria-expanded")) !== "true")
    await combo.locator(".combobox-icons").click();
  await expect(box).toHaveAttribute("aria-expanded", "true");
  return combo.getByRole("option");
}

const selectedLabel = (combo: Locator) => combo.locator("input.combobox-search-input");

test.describe("8. data source (nested objects)", () => {
  test("each object fetches with its OWN sibling value", async ({ page }) => {
    await mountScenario(page, "datasource", {
      shipFrom: { country: "DE" },
      shipTo: { country: "FR" },
    });
    const form = formAt(page);

    // mountScenario waits for the form to stop fetching
    expect(
      (await calls(page)).sort((a, b) => String(a.country).localeCompare(String(b.country))),
    ).toEqual([
      { key: "cities", country: "DE" },
      { key: "cities", country: "FR" },
    ]);
    await expect(await open(widget(form, "shipFrom.city"))).toHaveText(["Berlin", "Munich"]);
    await expect(await open(widget(form, "shipTo.city"))).toHaveText(["Paris", "Lyon"]);
  });

  test("nothing is fetched while the parent value is empty, and typing it triggers the fetch", async ({
    page,
  }) => {
    await mountScenario(page, "datasource");
    const form = formAt(page);
    expect(await calls(page)).toEqual([]);
    await expect(await open(widget(form, "shipTo.city"))).toHaveCount(0);

    await control(form, "country").nth(1).fill("FR");
    await expect.poll(() => calls(page)).toEqual([{ key: "cities", country: "FR" }]);
    await expect(await open(widget(form, "shipTo.city"))).toHaveText(["Paris", "Lyon"]);
    // the other object, whose country is still empty, did not fetch
    await expect(await open(widget(form, "shipFrom.city"))).toHaveCount(0);
  });

  test("changing the parent refetches with the scoped value and leaves the other object alone", async ({
    page,
  }) => {
    await mountScenario(page, "datasource", {
      shipFrom: { country: "DE" },
      shipTo: { country: "FR" },
    });
    const form = formAt(page);
    const before = (await calls(page)).length;

    await clearEvents(page);
    await control(form, "country").first().fill("IT");
    await control(form, "country").first().blur(); // the blur `ui-change` repeats the value just typed
    await expect.poll(async () => (await calls(page)).length).toBe(before + 1);
    await expect(await open(widget(form, "shipFrom.city"))).toHaveText(["Rome", "Milan"]);
    // shipTo still offers its own cities and was not asked again
    await expect(await open(widget(form, "shipTo.city"))).toHaveText(["Paris", "Lyon"]);
    // exactly ONE request for the value typed, exactly one change event for it
    expect((await calls(page)).slice(before)).toEqual([{ key: "cities", country: "IT" }]);
    expect((await getEvents(page, "ui-form-change")).map((e) => e.detail.fieldKey)).toEqual([
      "shipFrom.country",
    ]);
  });

  test("typing a value a key at a time fetches once per distinct value, and blur adds nothing", async ({
    page,
  }) => {
    await mountScenario(page, "datasource");
    const form = formAt(page);
    const input = control(form, "country").nth(1);
    await input.pressSequentially("FR");
    await input.blur();
    await expect.poll(async () => (await calls(page)).map((c) => c.country)).toContain("FR");
    await expect(await open(widget(form, "shipTo.city"))).toHaveText(["Paris", "Lyon"]);
    // "F" is a request of its own, "FR" another; the blur repeated nothing
    expect((await calls(page)).map((c) => c.country)).toEqual(["F", "FR"]);
    expect((await getEvents(page, "ui-form-change")).map((e) => e.detail.fieldValue)).toEqual([
      "F",
      "FR",
    ]);
  });

  test("picking an option stores its value under the full path; changing the parent resets only its own child", async ({
    page,
  }) => {
    await mountScenario(page, "datasource", {
      shipFrom: { country: "DE" },
      shipTo: { country: "FR" },
    });
    const form = formAt(page);

    await (await open(widget(form, "shipFrom.city"))).filter({ hasText: "Munich" }).click();
    await (await open(widget(form, "shipTo.city"))).filter({ hasText: "Lyon" }).click();
    expect(await getValues(page)).toEqual({
      shipFrom: { country: "DE", city: "munich" },
      shipTo: { country: "FR", city: "lyon" },
    });
    await expect(selectedLabel(widget(form, "shipFrom.city"))).toHaveAttribute(
      "placeholder",
      "Munich",
    );
    await expect(selectedLabel(widget(form, "shipTo.city"))).toHaveAttribute("placeholder", "Lyon");
    const cityEvents = (await getEvents(page, "ui-form-change")).map((e) => e.detail.fieldKey);
    expect(cityEvents).toEqual(["shipFrom.city", "shipTo.city"]);

    await control(form, "country").first().fill("IT");
    await expect.poll(async () => (await getValues(page)).shipFrom).toEqual({ country: "IT" });
    // the dependent value was reset (a German city is not valid for Italy); the sibling object kept its own
    expect((await getValues(page)).shipTo).toEqual({ country: "FR", city: "lyon" });
  });
});

test.describe("8. data source (rows)", () => {
  const stops = [
    { country: "DE", city: "berlin" },
    { country: "FR", city: "lyon" },
  ];

  test("two rows with the same field names each load their own options", async ({ page }) => {
    await mountScenario(page, "datasourceRows", { stops });
    const table = tableIn(formAt(page), "Stops");

    await editRow(table, 1);
    let city = widget(formAt(page, 1), "city");
    await expect(selectedLabel(city)).toHaveAttribute("placeholder", "Lyon");
    await expect(await open(city)).toHaveText(["Paris", "Lyon"]);
    await page.keyboard.press("Escape"); // closes the dropdown
    await page.keyboard.press("Escape"); // ...then the dialog
    await expectDialogs(page, 0);

    await editRow(table, 0);
    city = widget(formAt(page, 1), "city");
    await expect(selectedLabel(city)).toHaveAttribute("placeholder", "Berlin");
    await expect(await open(city)).toHaveText(["Berlin", "Munich"]);
  });

  test("changing the country in one row dialog refetches for that row only", async ({ page }) => {
    await mountScenario(page, "datasourceRows", { stops });
    const table = tableIn(formAt(page), "Stops");

    await editRow(table, 0);
    const row = formAt(page, 1);
    await control(row, "country").fill("IT");
    await expect
      .poll(async () => (await calls(page)).at(-1))
      .toEqual({ key: "cities", country: "IT" });
    await expect(await open(widget(row, "city"))).toHaveText(["Rome", "Milan"]);
    // not saved yet: the outer form still has the row as it was
    expect((await getValues(page)).stops).toEqual(stops);

    await (await open(widget(row, "city"))).filter({ hasText: "Milan" }).click();
    await submitRow(page, 1);
    await expectDialogs(page, 0);
    expect((await getValues(page)).stops).toEqual([{ country: "IT", city: "milan" }, stops[1]]);

    // the other row is untouched and still loads its own options
    await editRow(table, 1);
    await expect(await open(widget(formAt(page, 1), "city"))).toHaveText(["Paris", "Lyon"]);
  });

  test("a new row starts without a fetch and loads once its country is typed", async ({ page }) => {
    await mountScenario(page, "datasourceRows", { stops });
    const table = tableIn(formAt(page), "Stops");
    await addRow(table);
    const row = formAt(page, 1);
    await expect(widget(row, "city")).toBeVisible();
    await page.waitForTimeout(250); // longer than the provider's delay
    expect((await calls(page)).filter((c) => c.country === "")).toEqual([]);

    await control(row, "country").fill("FR");
    await expect(await open(widget(row, "city"))).toHaveText(["Paris", "Lyon"]);
    await (await open(widget(row, "city"))).filter({ hasText: "Paris" }).click();
    await submitRow(page, 1);
    await expectDialogs(page, 0);
    expect((await getValues(page)).stops).toEqual([...stops, { country: "FR", city: "paris" }]);
  });
});
