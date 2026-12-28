import type { Locator, Page } from "@playwright/test";
import {
  expect,
  test,
  clearEvents,
  control,
  formAt,
  getEvents,
  getValues,
  mountScenario,
} from "./helpers.ts";

const editor = (page: Page, key: string): Locator => formAt(page).locator(`[data-kv="${key}"]`);
const key = (ed: Locator, label: string, i: number) =>
  ed.getByLabel(`${label} key ${i}`, { exact: true });
const value = (ed: Locator, label: string, i: number) =>
  ed.getByLabel(`${label} value ${i}`, { exact: true });
const values = async (page: Page, name: string) => (await getValues(page))[name];

test.describe("record: key / value editor", () => {
  test("shows the entries, adds, edits, renames in place, and removes, writing the whole record", async ({
    page,
  }) => {
    await mountScenario(page, "records", { headers: { accept: "json", host: "example" } });
    const ed = editor(page, "headers");
    await expect(ed.locator(".kv-row")).toHaveCount(2);
    await expect(key(ed, "Headers", 1)).toHaveValue("accept");
    await expect(value(ed, "Headers", 2)).toHaveValue("example");
    await expect(ed.locator(".kv-add")).toHaveText("Add header");
    await expect(key(ed, "Headers", 1)).toHaveAttribute("placeholder", "Header");
    await expect(value(ed, "Headers", 1)).toHaveAttribute("placeholder", "Value");

    await ed.locator(".kv-add").click();
    await expect(ed.locator(".kv-row")).toHaveCount(3);
    // a new entry has no key yet: nothing is written for it
    expect(await values(page, "headers")).toEqual({ accept: "json", host: "example" });
    await key(ed, "Headers", 3).fill("x-token");
    await value(ed, "Headers", 3).fill("abc");
    expect(await values(page, "headers")).toEqual({
      accept: "json",
      host: "example",
      "x-token": "abc",
    });

    // renaming keeps the entry where it is
    await key(ed, "Headers", 1).fill("accept-all");
    expect(Object.entries(await values(page, "headers"))).toEqual([
      ["accept-all", "json"],
      ["host", "example"],
      ["x-token", "abc"],
    ]);

    await value(ed, "Headers", 2).fill("other");
    await ed.getByRole("button", { name: "Remove Headers entry 1" }).click();
    expect(await values(page, "headers")).toEqual({ host: "other", "x-token": "abc" });
    await expect(ed.locator(".kv-row")).toHaveCount(2);
    await expect(key(ed, "Headers", 1)).toHaveValue("host");

    // removing the last ones leaves an empty record
    await ed.getByRole("button", { name: "Remove Headers entry 1" }).click();
    await ed.getByRole("button", { name: "Remove Headers entry 1" }).click();
    expect(await values(page, "headers")).toEqual({});
  });

  test("an empty or duplicate key is marked and not written; the last good record stays", async ({
    page,
  }) => {
    await mountScenario(page, "records", { headers: { a: "one", b: "two" } });
    const ed = editor(page, "headers");

    await key(ed, "Headers", 2).fill("a");
    await expect(ed.locator(".kv-row").nth(1).locator(".kv-row-message")).toHaveText(
      "Duplicate key",
    );
    expect(await values(page, "headers")).toEqual({ a: "one", b: "two" });
    await clearEvents(page);

    await key(ed, "Headers", 2).fill("");
    await expect(ed.locator(".kv-row").nth(1).locator(".kv-row-message")).toHaveText(
      "Key is required",
    );
    expect(await values(page, "headers")).toEqual({ a: "one", b: "two" });
    expect(await getEvents(page, "ui-form-change")).toHaveLength(0);

    // a draft that is not valid does not survive into a submit
    await key(ed, "Headers", 2).fill("c");
    await expect(ed.locator(".kv-row-message")).toHaveCount(0);
    expect(await values(page, "headers")).toEqual({ a: "one", c: "two" });
  });

  test('a key such as "a.b" or "x[0]" round-trips and reaches the submit event', async ({
    page,
  }) => {
    await mountScenario(page, "records");
    const ed = editor(page, "headers");
    for (const [i, k] of ["a.b", "x[0]", "a"].entries()) {
      await ed.locator(".kv-add").click();
      await key(ed, "Headers", i + 1).fill(k);
      await value(ed, "Headers", i + 1).fill(`v-${k}`);
    }
    expect(await values(page, "headers")).toEqual({ "a.b": "v-a.b", "x[0]": "v-x[0]", a: "v-a" });
    // the editor shows them back unchanged
    await expect(key(ed, "Headers", 1)).toHaveValue("a.b");
    await expect(key(ed, "Headers", 2)).toHaveValue("x[0]");

    await clearEvents(page);
    await formAt(page).locator(".btn-submit").click();
    await expect.poll(async () => (await getEvents(page, "ui-form-submit")).length).toBe(1);
    const [submitted] = await getEvents(page, "ui-form-submit");
    expect(submitted.detail.values.headers).toEqual({ "a.b": "v-a.b", "x[0]": "v-x[0]", a: "v-a" });
  });

  test("a value that fails validation is shown next to its own row", async ({ page }) => {
    await mountScenario(page, "records", { headers: { good: "fine", bad: "x" } });
    const ed = editor(page, "headers");
    await formAt(page).locator(".btn-submit").click();
    await expect(ed.locator(".kv-row").nth(1).locator(".kv-row-message")).toHaveText("Too short");
    await expect(ed.locator(".kv-row").nth(0).locator(".kv-row-message")).toHaveCount(0);
    await expect(formAt(page).locator(".form-error-summary")).toHaveCount(0); // it has a place

    await value(ed, "Headers", 2).fill("long enough");
    await formAt(page).locator(".btn-submit").click();
    await expect.poll(async () => (await getEvents(page, "ui-form-submit")).length).toBe(1);
  });

  test("number values stay numbers, boolean values booleans, any value is JSON", async ({
    page,
  }) => {
    await mountScenario(page, "records", {
      limits: { cpu: 2 },
      flags: { beta: false },
      extra: { n: 1, s: "text" },
    });
    const limits = editor(page, "limits");
    await expect(value(limits, "Limits", 1)).toHaveValue("2");
    await value(limits, "Limits", 1).fill("7");
    expect(await values(page, "limits")).toEqual({ cpu: 7 });
    await limits.locator(".kv-add").click();
    await key(limits, "Limits", 2).fill("mem");
    await value(limits, "Limits", 2).fill("512");
    expect(await values(page, "limits")).toEqual({ cpu: 7, mem: 512 });

    const flags = editor(page, "flags");
    await flags.locator("ui-switch.kv-value").click();
    expect(await values(page, "flags")).toEqual({ beta: true });

    const extra = editor(page, "extra");
    await expect(value(extra, "Extra", 2)).toHaveValue('"text"'); // JSON text of the value
    await value(extra, "Extra", 1).fill('{"deep":[1,2]}');
    expect(await values(page, "extra")).toEqual({ n: { deep: [1, 2] }, s: "text" });
  });

  test("invalid JSON keeps the text, marks the row, and leaves the form on the last good record", async ({
    page,
  }) => {
    await mountScenario(page, "records", { extra: { n: 1 } });
    const extra = editor(page, "extra");
    await value(extra, "Extra", 1).fill("{oops");
    await expect(extra.locator(".kv-row-message")).toHaveText("Not valid JSON");
    await expect(value(extra, "Extra", 1)).toHaveValue("{oops");
    expect(await values(page, "extra")).toEqual({ n: 1 });

    await value(extra, "Extra", 1).fill("[true]");
    await expect(extra.locator(".kv-row-message")).toHaveCount(0);
    expect(await values(page, "extra")).toEqual({ n: [true] });
  });

  test("disabled and readonly records show their entries and offer no editing", async ({
    page,
  }) => {
    await mountScenario(page, "records", { locked: { a: "1" }, off: { b: "2" } });
    const locked = editor(page, "locked");
    await expect(key(locked, "Locked", 1)).toHaveValue("a");
    await expect(key(locked, "Locked", 1)).toHaveAttribute("readonly", "");
    await expect(value(locked, "Locked", 1)).not.toBeEditable();
    await expect(locked.locator(".kv-add, .kv-remove")).toHaveCount(0);

    const off = editor(page, "off");
    await expect(key(off, "Off", 1)).toBeDisabled();
    await expect(value(off, "Off", 1)).toBeDisabled();
    await expect(off.locator(".kv-add, .kv-remove")).toHaveCount(0);
    await key(locked, "Locked", 1).click();
    await page.keyboard.type("zzz");
    expect(await values(page, "locked")).toEqual({ a: "1" });
  });

  test("helpText, the label and an external write", async ({ page }) => {
    await mountScenario(page, "records", { headers: { a: "one" } });
    await expect(formAt(page).locator('ui-field[label="Headers"] .helper-text')).toHaveText(
      "Sent with every request",
    );
    await page.evaluate(() => window.form.setFieldValue("headers", { z: "zed", y: "why" }));
    await expect(key(editor(page, "headers"), "Headers", 1)).toHaveValue("z");
    await expect(editor(page, "headers").locator(".kv-row")).toHaveCount(2);
    await control(formAt(page), "Note").fill("x");
    await expect(key(editor(page, "headers"), "Headers", 2)).toHaveValue("y");
  });
});

test.describe("list of records", () => {
  const list = (page: Page) => formAt(page).locator('[data-kv-list="rows"]');
  const card = (page: Page, i: number) => list(page).locator(".form-record-card").nth(i);

  test("rows are cards edited inline, with Add and Remove inside min and max", async ({ page }) => {
    await mountScenario(page, "records", { rows: [{ a: "1" }] });
    await expect(list(page).locator(".form-record-card")).toHaveCount(1);
    await expect(card(page, 0).locator(".btn-record-remove")).toHaveCount(0); // minItems 1

    await list(page).locator(".btn-record-add").click();
    expect(await values(page, "rows")).toEqual([{ a: "1" }, {}]);
    await card(page, 1).locator(".kv-add").click();
    await key(card(page, 1), "Rows 2", 1).fill("k");
    await value(card(page, 1), "Rows 2", 1).fill("v");
    expect(await values(page, "rows")).toEqual([{ a: "1" }, { k: "v" }]);

    await value(card(page, 0), "Rows 1", 1).fill("changed");
    expect(await values(page, "rows")).toEqual([{ a: "changed" }, { k: "v" }]);

    await list(page).locator(".btn-record-add").click();
    await expect(list(page).locator(".btn-record-add")).toHaveCount(0); // maxItems 3

    await card(page, 0).locator(".btn-record-remove").click();
    expect(await values(page, "rows")).toEqual([{ k: "v" }, {}]);
    await expect(key(card(page, 0), "Rows 1", 1)).toHaveValue("k"); // the cards follow their data
    await expect(list(page).locator(".btn-record-add")).toHaveCount(1);
  });

  test("the submit event carries the rows", async ({ page }) => {
    await mountScenario(page, "records", { rows: [{ a: "1" }, { b: "2" }] });
    await clearEvents(page);
    await formAt(page).locator(".btn-submit").click();
    await expect.poll(async () => (await getEvents(page, "ui-form-submit")).length).toBe(1);
    const [submitted] = await getEvents(page, "ui-form-submit");
    expect(submitted.detail.values.rows).toEqual([{ a: "1" }, { b: "2" }]);
  });
});
