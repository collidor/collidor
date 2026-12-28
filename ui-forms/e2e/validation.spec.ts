import {
  addRow,
  clearEvents,
  control,
  expect,
  expectDialogs,
  formAt,
  getEvents,
  getValues,
  mountScenario,
  rowsOf,
  submitRow,
  tableIn,
  test,
} from "./helpers.ts";

// Struct reports a missing required value as `Field "<name>" is required` (the custom nonempty()
// message only applies to a value that is present but empty).
const required = (key: string) => `Field "${key}" is required`;
// A row dialog has no schema of its own to validate with: it falls back to a plain required check.
const rowRequired = (key: string) => `${key} is required`;

test.describe("6. validation UX", () => {
  test.beforeEach(async ({ page }) => {
    // `contacts` starts as an empty list, so only name and email are missing
    await mountScenario(page, "validation", { contacts: [] });
  });

  test("submitting with empty required fields is refused: invalid event, error text, focus on the first invalid control", async ({
    page,
  }) => {
    const form = formAt(page);
    await form.locator(".btn-submit").click();

    expect(await getEvents(page, "ui-form-submit")).toEqual([]);
    const invalid = await getEvents(page, "ui-form-invalid");
    expect(invalid).toHaveLength(1);
    expect(invalid[0].detail.errors).toEqual({ name: required("name"), email: required("email") });

    await expect(form.getByText(required("name"))).toBeVisible();
    await expect(form.getByText(required("email"))).toBeVisible();
    await expect(form.locator('ui-input[data-key="name"]')).toHaveAttribute("invalid", "");
    await expect(control(form, "name")).toBeFocused();
  });

  test("focus goes to the first control that is still invalid", async ({ page }) => {
    const form = formAt(page);
    await control(form, "name").fill("Ada");
    await form.locator(".btn-submit").click();

    await expect(form.getByText(required("email"))).toBeVisible();
    await expect(form.getByText(required("name"))).toHaveCount(0);
    await expect(control(form, "email")).toBeFocused();
    const invalid = await getEvents(page, "ui-form-invalid");
    expect(invalid.at(-1)!.detail.errors).toEqual({ email: required("email") });
  });

  test("fixing the fields and submitting again emits ui-form-submit with the values", async ({
    page,
  }) => {
    const form = formAt(page);
    await form.locator(".btn-submit").click();
    await expect(form.getByText(required("name"))).toBeVisible();

    await control(form, "name").fill("Ada");
    // an error goes away as soon as its field is edited
    await expect(form.getByText(required("name"))).toHaveCount(0);
    await control(form, "email").fill("ada@example.com");
    await expect(form.getByText(required("email"))).toHaveCount(0);

    await clearEvents(page);
    await form.locator(".btn-submit").click();

    await expect.poll(async () => (await getEvents(page, "ui-form-submit")).length).toBe(1);
    const [submit] = await getEvents(page, "ui-form-submit");
    expect(submit.detail).toEqual({
      values: { contacts: [], name: "Ada", email: "ada@example.com" },
    });
    expect(await getEvents(page, "ui-form-invalid")).toEqual([]);
    await expect(form.locator("[invalid]")).toHaveCount(0);
  });

  // BUG (current behaviour): pressing Enter inside a text field does nothing. The real <input> lives
  // in <ui-input>'s shadow root, so it is not form-associated and implicit submission never fires;
  // <ui-input> has no Enter handler either. Keyboard users can only submit by tabbing to the button.
  test("pressing Enter in a field submits the form through the same validation", async ({
    page,
  }) => {
    const form = formAt(page);
    await control(form, "name").fill("Ada");
    await control(form, "name").press("Enter");
    await expect
      .poll(async () => (await getEvents(page, "ui-form-invalid")).length)
      .toBeGreaterThan(0);
    expect(await getEvents(page, "ui-form-submit")).toEqual([]);
  });

  // BUG (current behaviour): a required list that is simply absent from the values blocks the
  // submit (errors.contacts = 'Field "contacts" is required'), but the table widget renders no
  // error and nothing receives focus, so the user sees a form that silently refuses to submit.
  test("a refused submit caused by a required table shows an error next to that table", async ({
    page,
  }) => {
    await mountScenario(page, "validation", { name: "Ada", email: "ada@example.com" });
    const form = formAt(page);
    await form.locator(".btn-submit").click();
    const invalid = await getEvents(page, "ui-form-invalid");
    expect(invalid[0].detail.errors).toEqual({ contacts: required("contacts") });
    await expect(tableIn(form, "Contacts").getByText(required("contacts"))).toBeVisible();
  });

  test("a required table that is missing from the values blocks the submit", async ({ page }) => {
    await mountScenario(page, "validation", { name: "Ada", email: "ada@example.com" });
    await formAt(page).locator(".btn-submit").click();
    const invalid = await getEvents(page, "ui-form-invalid");
    expect(invalid[0].detail.errors).toEqual({ contacts: required("contacts") });
    expect(await getEvents(page, "ui-form-submit")).toEqual([]);
  });

  test("an invalid row cannot be saved from its dialog; a valid one can", async ({ page }) => {
    const contacts = tableIn(formAt(page), "Contacts");
    await addRow(contacts);
    const row = formAt(page, 1);

    await submitRow(page, 1);
    await expectDialogs(page, 1);
    await expect(row.getByText(rowRequired("who"))).toBeVisible();
    // `phone` is a plain string, so an empty one is valid. The dialog judges the row by the same
    // schema as the outer form (see the "bypassed its dialog" test below), not by a presence check.
    await expect(row.getByText(rowRequired("phone"))).toHaveCount(0);
    await expect(control(row, "who")).toBeFocused();
    await expect(rowsOf(contacts)).toHaveCount(0);
    expect(await getValues(page)).toEqual({ contacts: [] });
    // the row dialog's own invalid/submit events stay inside the dialog
    expect(await getEvents(page, "ui-form-invalid")).toEqual([]);
    expect(await getEvents(page, "ui-form-submit")).toEqual([]);

    await control(row, "who").fill("Ada");
    await expect(row.getByText(rowRequired("who"))).toHaveCount(0);
    await control(row, "phone").fill("555");
    await submitRow(page, 1);
    await expectDialogs(page, 0);
    await expect(rowsOf(contacts)).toHaveCount(1);
    expect(await getValues(page)).toEqual({ contacts: [{ who: "Ada", phone: "555" }] });
  });

  test("a row emptied while editing is refused as well", async ({ page }) => {
    await mountScenario(page, "validation", { contacts: [{ who: "Ada", phone: "1" }] });
    const contacts = tableIn(formAt(page), "Contacts");
    await contacts.locator(".btn-action-edit").click();
    await control(formAt(page, 1), "who").fill("");
    await submitRow(page, 1);
    await expectDialogs(page, 1);
    await expect(formAt(page, 1).getByText(rowRequired("who"))).toBeVisible();
    expect(await getValues(page)).toMatchObject({ contacts: [{ who: "Ada", phone: "1" }] });
  });

  test("a bad row that bypassed its dialog is still caught by the outer form validation", async ({
    page,
  }) => {
    await mountScenario(page, "validation", {
      name: "Ada",
      email: "ada@example.com",
      contacts: [{ who: "", phone: "" }],
    });
    await formAt(page).locator(".btn-submit").click();
    const invalid = await getEvents(page, "ui-form-invalid");
    expect(invalid).toHaveLength(1);
    expect(Object.keys(invalid[0].detail.errors)).toEqual(["contacts[0].who"]);
    expect(await getEvents(page, "ui-form-submit")).toEqual([]);
  });

  // BUG (current behaviour): that same error (key `contacts[0].who`) is attached to a row, but the
  // table widget has no place to show it and the row is not highlighted: the user is blocked with
  // no visible explanation.
  test("an invalid row of a table is flagged where the user can see it", async ({ page }) => {
    await mountScenario(page, "validation", {
      name: "Ada",
      email: "ada@example.com",
      contacts: [{ who: "", phone: "" }],
    });
    await formAt(page).locator(".btn-submit").click();
    await expect(tableIn(formAt(page), "Contacts").getByText(/who/i).first()).toBeVisible();
    await expect(formAt(page).getByText(/required/i)).toBeVisible();
  });
});
