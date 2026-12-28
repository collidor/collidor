import type { Locator, Page } from "@playwright/test";
import { expect, test, control, formAt, getValues, mountScenario, widget } from "./helpers.ts";

const httpCalls = (page: Page) => page.evaluate(() => window.httpCalls.map((c) => ({ ...c })));

/** Opens a combobox (the arrow; a click on the text input does not toggle it). */
async function open(combo: Locator): Promise<Locator> {
  const box = combo.locator('[role="combobox"]');
  if ((await box.getAttribute("aria-expanded")) !== "true")
    await combo.locator(".combobox-icons").click();
  await expect(box).toHaveAttribute("aria-expanded", "true");
  return combo.getByRole("option");
}

test.describe("HTTP data source through fetchInterceptor", () => {
  test("options load from the response, mapped with responseItemsPath / valueKey / labelKey", async ({
    page,
  }) => {
    await mountScenario(page, "httpCities", { country: "FR" });
    const city = widget(formAt(page), "city");
    await expect(await open(city)).toHaveText(["Paris", "Lyon"]);
    const [call] = await httpCalls(page);
    expect(call).toMatchObject({ url: "/api/cities", country: "FR", page: 1 });

    await (await open(city)).filter({ hasText: "Lyon" }).click();
    expect((await getValues(page)).city).toBe("lyon"); // valueKey
  });

  test("nothing is requested until the parent has a value, then the options depend on it", async ({
    page,
  }) => {
    await mountScenario(page, "httpCities");
    const form = formAt(page);
    expect(await httpCalls(page)).toEqual([]);

    await control(form, "Country").fill("FR");
    await control(form, "Country").blur();
    await expect(await open(widget(form, "city"))).toHaveText(["Paris", "Lyon"]);
    // one request for the value typed (the blur repeated nothing)
    expect((await httpCalls(page)).filter((c) => c.country === "FR")).toHaveLength(1);

    await control(form, "Country").fill("DE");
    await expect.poll(async () => (await httpCalls(page)).at(-1)?.country).toBe("DE");
    await expect.poll(() => widget(form, "city").evaluate((el: any) => el.options.length)).toBe(20);
  });

  test("scrolling the list requests the next page and appends it", async ({ page }) => {
    await mountScenario(page, "httpCities", { country: "DE" });
    const city = widget(formAt(page), "city");
    const options = await open(city);
    await expect(options).toHaveCount(20);
    await expect(options.first()).toHaveText("Stadt 01");

    const list = city.getByRole("listbox");
    await list.evaluate((el) => (el.scrollTop = el.scrollHeight));
    await expect.poll(() => city.evaluate((el: any) => el.options.length)).toBe(40);
    await list.evaluate((el) => (el.scrollTop = el.scrollHeight));
    await expect.poll(() => city.evaluate((el: any) => el.options.length)).toBe(45);

    expect((await httpCalls(page)).map((c) => c.page)).toEqual([1, 2, 3]);
    // everything that was loaded is still there, in order
    const labels = await city.evaluate((el: any) => el.options.map((o: any) => o.label));
    expect(labels[0]).toBe("Stadt 01");
    expect(labels.at(-1)).toBe("Stadt 45");
  });

  test("a RequestInit returned by the interceptor changes the request the form sends", async ({
    page,
  }) => {
    let token: string | undefined;
    await page.route("**/api/init/cities*", async (route) => {
      token = route.request().headers()["x-token"];
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ data: { items: [{ code: "x", name: "Xanten" }], total: 1 } }),
      });
    });
    await mountScenario(page, "httpInit", { country: "DE" });
    await expect(await open(widget(formAt(page), "city"))).toHaveText(["Xanten"]);
    expect(token).toBe("secret");
  });

  test("a failing request leaves the control usable and the form working", async ({ page }) => {
    await mountScenario(page, "httpFail", { country: "DE" });
    const form = formAt(page);
    // each failure ends in an empty, usable combobox; the working one still loads
    for (const key of ["broken", "thrown"]) {
      await expect(widget(form, key)).toBeEnabled();
      await expect(await open(widget(form, key))).toHaveCount(0);
      await page.keyboard.press("Escape");
    }
    await expect(await open(widget(form, "fine"))).toHaveCount(20);
    await page.keyboard.press("Escape");

    // the form is not stuck in a loading state, and plain fields still work
    await expect(form).not.toHaveAttribute("aria-busy", "true");
    await control(form, "Note").fill("still typing");
    expect((await getValues(page)).note).toBe("still typing");
    await form.locator(".btn-submit").click();
    await expect
      .poll(
        async () =>
          await page.evaluate(
            () => window.events.filter((e) => e.type === "ui-form-submit").length,
          ),
      )
      .toBe(1);
  });
});
