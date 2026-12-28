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
  widget,
} from "./helpers.ts";
import type { Locator, Page } from "@playwright/test";

const inner = (locator: Locator) => locator.locator("input").first();
const typeOf = (locator: Locator) => inner(locator).evaluate((el: HTMLInputElement) => el.type);

async function openCombo(combo: Locator) {
  const box = combo.locator('[role="combobox"]');
  if ((await box.getAttribute("aria-expanded")) !== "true")
    await combo.locator(".combobox-icons").click();
  await expect(box).toHaveAttribute("aria-expanded", "true");
  return combo.getByRole("option");
}

const submit = async (page: Page) => {
  await clearEvents(page);
  await formAt(page).locator(".btn-submit").click();
};

test.describe("text-like inputs", () => {
  test("real input types: email, password, date, datetime-local, color", async ({ page }) => {
    await mountScenario(page, "widgets");
    const form = formAt(page);
    expect(await typeOf(widget(form, "email"))).toBe("email");
    expect(await typeOf(widget(form, "password"))).toBe("password");
    expect(await typeOf(widget(form, "born"))).toBe("date");
    expect(await typeOf(widget(form, "dueDate"))).toBe("date");
    expect(await typeOf(widget(form, "startsAt"))).toBe("datetime-local");
    expect(await typeOf(widget(form, "tint"))).toBe("color");
    await expect(widget(form, "notes")).toHaveAttribute("rows", "5");
    await expect(widget(form, "notes")).toHaveAttribute("cols", "30");
  });

  test("an s.date() field shows YYYY-MM-DD, writes a Date back, and submits", async ({ page }) => {
    await mountScenario(page, "widgets", { born: new Date("2024-05-06T00:00:00Z") });
    const form = formAt(page);
    await expect(control(form, "Born")).toHaveValue("2024-05-06");

    await control(form, "Born").fill("2025-01-02");
    const kind = await page.evaluate(() => {
      const v = (window.form.values as any).born;
      return {
        isDate: v instanceof Date,
        iso: v instanceof Date ? v.toISOString().slice(0, 10) : String(v),
      };
    });
    expect(kind).toEqual({ isDate: true, iso: "2025-01-02" });

    await submit(page);
    await expect.poll(async () => (await getEvents(page, "ui-form-submit")).length).toBe(1);
    const [event] = await getEvents(page, "ui-form-submit");
    expect(String(event.detail.values.born).slice(0, 10)).toBe("2025-01-02");
  });

  test("date, datetime and colour strings stay strings and pass the schema", async ({ page }) => {
    await mountScenario(page, "widgets");
    const form = formAt(page);
    await control(form, "Due date").fill("2025-02-03");
    await control(form, "Starts at").fill("2025-02-03T04:05");
    await widget(form, "tint").locator("input").fill("#ff0000");
    await control(form, "Email").fill("a@b.co");
    await control(form, "Password").fill("hunter2");
    expect(await getValues(page)).toMatchObject({
      dueDate: "2025-02-03",
      startsAt: "2025-02-03T04:05",
      tint: "#ff0000",
      email: "a@b.co",
      password: "hunter2",
    });
    await submit(page);
    await expect.poll(async () => (await getEvents(page, "ui-form-submit")).length).toBe(1);
  });

  test("an invalid email shows its error", async ({ page }) => {
    await mountScenario(page, "widgets");
    const form = formAt(page);
    await control(form, "Email").fill("nope");
    await submit(page);
    await expect(form.locator('ui-field[label="Email"] .error-text')).toBeVisible();
  });
});

test.describe("numbers, slider", () => {
  test("number input and slider write numbers, the slider shows its value", async ({ page }) => {
    await mountScenario(page, "widgets");
    const form = formAt(page);
    await control(form, "Count").fill("12");
    expect((await getValues(page)).count).toBe(12);
    await expect(widget(form, "size")).toHaveAttribute("show-value", "");
    await widget(form, "size").locator("input[type=range]").focus();
    await page.keyboard.press("ArrowRight");
    expect(typeof (await getValues(page)).size).toBe("number");
  });
});

test.describe("checkbox, radio, code", () => {
  test("checkbox: native input with its label, writes booleans, shows its error", async ({
    page,
  }) => {
    await mountScenario(page, "widgets");
    const form = formAt(page);
    const agree = widget(form, "agree");
    await expect(agree).toHaveAttribute("type", "checkbox");
    await expect(form.locator("label", { hasText: "Agree" })).toBeVisible();
    await agree.check();
    expect((await getValues(page)).agree).toBe(true);
    await agree.uncheck();
    expect((await getValues(page)).agree).toBe(false);
  });

  test("a checkbox shows its schema error", async ({ page }) => {
    await mountScenario(page, "consent");
    const form = formAt(page);
    const mustError = form
      .locator("ui-field", { has: page.locator('[data-key="must"]') })
      .locator(".error-text");
    await submit(page);
    await expect(mustError).toBeVisible(); // never answered: required
    await widget(form, "must").check();
    await widget(form, "must").uncheck();
    await submit(page);
    await expect(mustError).toHaveText("You must accept");
    await widget(form, "must").check();
    await submit(page);
    await expect.poll(async () => (await getEvents(page, "ui-form-submit")).length).toBe(1);
  });

  test("radio group: one input per option, click and arrow keys choose, numbers stay numbers", async ({
    page,
  }) => {
    await mountScenario(page, "widgets");
    const form = formAt(page);
    const group = widget(form, "mode");
    await expect(group).toHaveAttribute("role", "radiogroup");
    await expect(group.getByRole("radio")).toHaveCount(2);

    await group.getByLabel("Slow").check();
    expect((await getValues(page)).mode).toBe("slow");
    await group.getByLabel("Slow").press("ArrowUp");
    await expect(group.getByLabel("Fast")).toBeChecked();
    expect((await getValues(page)).mode).toBe("fast");

    await widget(form, "level").getByLabel("Two").check();
    expect((await getValues(page)).level).toBe(2);
  });

  test("code is a monospace textarea", async ({ page }) => {
    await mountScenario(page, "widgets");
    const form = formAt(page);
    const code = widget(form, "snippet");
    await expect(code).toHaveAttribute("spellcheck", "false");
    await expect(code).toHaveAttribute("rows", "4");
    await expect(code).toHaveAttribute("data-language", "json");
    expect(await code.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/mono/i);
    await code.fill("let x = 1\nlet y = 2");
    expect((await getValues(page)).snippet).toBe("let x = 1\nlet y = 2");
  });
});

test.describe("file", () => {
  test("stores a data URL, shows the file name, and clears", async ({ page }) => {
    await mountScenario(page, "widgets");
    const form = formAt(page);
    const input = widget(form, "upload");
    await expect(input).toHaveAttribute("accept", ".txt,text/*");
    await input.setInputFiles({
      name: "hello.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("hello"),
    });
    await expect(form.locator(".form-file-name")).toHaveText("hello.txt");
    expect((await getValues(page)).upload).toBe("data:text/plain;base64,aGVsbG8=");

    await form.locator(".form-file-clear").click();
    await expect(form.locator(".form-file-name")).toHaveCount(0);
    expect((await getValues(page)).upload).toBeUndefined();
  });
});

test.describe("multiselect and tags", () => {
  test("multiselect holds an array and shows the options", async ({ page }) => {
    await mountScenario(page, "widgets");
    const form = formAt(page);
    const colors = widget(form, "colors");
    await expect(colors).toHaveAttribute("multiple", "");
    const options = await openCombo(colors);
    await expect(options).toHaveText([/Red/, /Green/, /Blue/]);
    await options.filter({ hasText: "Red" }).click();
    await options.filter({ hasText: "Blue" }).click();
    expect((await getValues(page)).colors).toEqual(["red", "blue"]);
    await submit(page);
    await expect.poll(async () => (await getEvents(page, "ui-form-submit")).length).toBe(1);
  });

  test("tags stop at maxTags", async ({ page }) => {
    await mountScenario(page, "widgets");
    const field = formAt(page).locator('ui-field[label="Labels"]');
    for (const tag of ["one", "two"]) {
      await field.locator(".tag-input").fill(tag);
      await field.locator(".tag-input").press("Enter");
    }
    await expect(field.locator(".tag-chip")).toHaveCount(2);
    await expect(field.locator(".tag-input")).toHaveCount(0);
    expect((await getValues(page)).labels).toEqual(["one", "two"]);
    await field.locator(".tag-del-btn").first().click();
    await expect(field.locator(".tag-input")).toHaveCount(1);
  });
});

test.describe("list, cards and table configuration", () => {
  test("list: addLabel, maxItems hides Add, minItems hides remove, item title", async ({
    page,
  }) => {
    await mountScenario(page, "widgets", { items: [{ name: "first" }] });
    const form = formAt(page);
    const wrapper = form.locator('ui-field[label="Items"]');
    await expect(wrapper.locator(".btn-list-add")).toHaveText("Add an item");
    await expect(wrapper.locator(".form-list-item-title")).toHaveText("first");
    await expect(wrapper.locator(".btn-action-del")).toHaveCount(0); // 1 item = minItems

    await wrapper.locator(".btn-list-add").click();
    await form
      .page()
      .locator("ui-dialog[open] ui-struct-form")
      .getByLabel("name", { exact: true })
      .fill("second");
    await submitRow(page, 1);
    await expect(wrapper.locator(".form-list-item-title")).toHaveText(["first", "second"]);
    await expect(wrapper.locator(".btn-list-add")).toHaveCount(0); // 2 items = maxItems
    await expect(wrapper.locator(".btn-action-del")).toHaveCount(2);

    await wrapper.locator(".btn-action-del").first().click();
    await expect(wrapper.locator(".form-list-item-title")).toHaveText(["second"]);
    expect((await getValues(page)).items).toEqual([{ name: "second" }]);
  });

  test("cards without add / remove, a table without add", async ({ page }) => {
    await mountScenario(page, "widgets", { cards: [{ name: "c1" }], lines: [{ name: "l1" }] });
    const form = formAt(page);
    const cards = form.locator('ui-field[label="Cards"]');
    await expect(cards.locator(".btn-list-add")).toHaveCount(0);
    await expect(cards.locator(".btn-action-del")).toHaveCount(0);
    await expect(cards.locator(".btn-action-edit")).toHaveCount(1);
    const lines = form.locator(".form-table-wrapper", { hasText: "Lines" });
    await expect(lines.locator(".btn-table-add")).toHaveCount(0);
    await expect(lines.locator(".btn-action-del")).toHaveCount(0);
    await expect(lines.locator(".btn-action-edit")).toHaveCount(1);
    // addLabel names the button
    await expect(
      form.locator(".form-table-wrapper", { hasText: "More rows" }).locator(".btn-table-add"),
    ).toHaveText("Add more");
  });

  test("addRow still works on an unrestricted table (control)", async ({ page }) => {
    await mountScenario(page, "table");
    await addRow(formAt(page).locator(".form-table-wrapper"));
    await expect(page.locator("ui-dialog[open]")).toHaveCount(1);
  });
});
