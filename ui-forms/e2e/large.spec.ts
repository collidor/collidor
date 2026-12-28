import type { Locator } from "@playwright/test";
import {
  expect,
  test,
  control,
  expectDialogs,
  formAt,
  getEvents,
  getValues,
  mountScenario,
  submitRow,
  tableIn,
  widget,
} from "./helpers.ts";

const N = 5000;
const rows = Array.from({ length: N }, (_, i) => ({ id: i, name: `Row ${i}`, qty: i % 7 }));

/** How long `action` took in the page's own clock, in ms. */
async function timed(action: () => Promise<void>): Promise<number> {
  const started = Date.now();
  await action();
  return Date.now() - started;
}

/** Scrolls the table's own scroll container (inside ui-table's shadow root) to `top`. */
const scrollTable = (table: Locator, top: number) =>
  table.evaluate((el, y) => {
    const ui = el.querySelector("ui-table") as HTMLElement;
    const scroller = Array.from(ui.shadowRoot!.querySelectorAll<HTMLElement>("*")).find(
      (node) =>
        /auto|scroll/.test(getComputedStyle(node).overflowY) &&
        node.scrollHeight > node.clientHeight,
    );
    if (!scroller) throw new Error("no scrollable element in the table");
    scroller.scrollTop = y;
  }, top);

test.describe(`${N} rows and options`, () => {
  test("the table keeps the DOM small, and scrolling reveals later rows", async ({ page }) => {
    await mountScenario(page, "large", { rows });
    const table = tableIn(formAt(page), "Big");
    const rendered = await table.locator("tbody tr").count();
    console.log(`rendered table rows: ${rendered} of ${N}`);
    expect(rendered).toBeGreaterThan(0);
    expect(rendered).toBeLessThan(200);
    await expect(table.getByText("Row 0", { exact: true })).toBeVisible();
    await expect(table.getByText("Row 4000", { exact: true })).toHaveCount(0);

    await scrollTable(table, 4000 * 40);
    await expect(table.getByText("Row 4000", { exact: true })).toBeVisible();
    expect(await table.locator("tbody tr").count()).toBeLessThan(200);
  });

  test("editing a row far down saves into that row only", async ({ page }) => {
    await mountScenario(page, "large", { rows });
    const table = tableIn(formAt(page), "Big");
    // bring row 4000 into view, then edit it through its action button
    await scrollTable(table, 4000 * 40);
    const row = table.locator("tbody tr", { hasText: "Row 4000" });
    await expect(row).toBeVisible();
    await row.locator(".btn-action-edit").click();
    await expectDialogs(page, 1);
    await expect(control(formAt(page, 1), "name")).toHaveValue("Row 4000");
    await control(formAt(page, 1), "name").fill("Edited 4000");
    await submitRow(page, 1);
    await expectDialogs(page, 0);

    const values = (await getValues(page)).rows as Array<{ id: number; name: string }>;
    expect(values).toHaveLength(N);
    expect(values[4000]).toEqual({ id: 4000, name: "Edited 4000", qty: 4000 % 7 });
    expect(values[3999].name).toBe("Row 3999");
    expect(values[4001].name).toBe("Row 4001");
  });

  test("the combobox holds only a window of its 5000 options, and scrolling reaches later ones", async ({
    page,
  }) => {
    await mountScenario(page, "large", { rows: [] });
    const pick = widget(formAt(page), "pick");
    await pick.locator(".combobox-icons").click();
    const options = pick.getByRole("option");
    await expect(options.first()).toBeVisible();
    const count = await options.count();
    console.log(`rendered combobox options: ${count} of ${N}`);
    expect(count).toBeLessThan(100);

    const list = pick.getByRole("listbox");
    // leave the option well inside the viewport: scrolling it into view again would re-render the window under the click
    await list.evaluate((el) => (el.scrollTop = 4000 * 36 - 72));
    const option = pick.getByRole("option", { name: "Option 4000", exact: true });
    await expect(option).toBeVisible();
    // A real mouse click at the option's centre. (Locator.click re-scrolls the virtual window first,
    // and in WebKit then lands one row off.)
    const box = (await option.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    expect((await getValues(page)).pick).toBe("v4000");
  });

  test("typing in an unrelated field stays responsive with 5000 rows loaded", async ({ page }) => {
    await mountScenario(page, "large", { rows });
    const note = control(formAt(page), "Note");
    const text = "a sentence typed one key at a time";
    const total = await timed(() => note.pressSequentially(text));
    await expect(note).toHaveValue(text);
    expect((await getValues(page)).note).toBe(text);
    const perKey = total / text.length;
    console.log(
      `typing with ${N} rows: ${total} ms for ${text.length} keys (${perKey.toFixed(1)} ms per key)`,
    );
    expect(perKey).toBeLessThan(250);
    // and every key was one change
    expect((await getEvents(page, "ui-form-change")).length).toBe(text.length);
  });

  test("typing in an unrelated field does not hand the 5000 rows to the table again", async ({
    page,
  }) => {
    await mountScenario(page, "large", { rows });
    const note = control(formAt(page), "Note");
    await expect(tableIn(formAt(page), "Big").locator("tbody tr").first()).toBeVisible();
    await page.evaluate(() => {
      const proto = Object.getPrototypeOf(document.querySelector("ui-table"));
      const sets = { data: 0, columns: 0 };
      for (const name of ["data", "columns"] as const) {
        const descriptor = Object.getOwnPropertyDescriptor(proto, name)!;
        Object.defineProperty(proto, name, {
          ...descriptor,
          set(value) {
            sets[name]++;
            descriptor.set!.call(this, value);
          },
        });
      }
      (window as unknown as { tableSets: typeof sets }).tableSets = sets;
    });

    await note.pressSequentially("typed away from the table");
    await expect(note).toHaveValue("typed away from the table");

    expect(await page.evaluate(() => (window as unknown as { tableSets: unknown }).tableSets)).toEqual(
      { data: 0, columns: 0 },
    );
  });

  test("submitting the 5000-row form validates it in a sane time", async ({ page }) => {
    await mountScenario(page, "large", { rows });
    const form = formAt(page);
    const took = await timed(async () => {
      await form.locator(".btn-submit").click();
      await expect
        .poll(async () => (await getEvents(page, "ui-form-submit")).length, { timeout: 30_000 })
        .toBe(1);
    });
    console.log(`submit with ${N} rows: ${took} ms`);
    expect(took).toBeLessThan(15_000);
    const [event] = await getEvents(page, "ui-form-submit");
    expect(event.detail.values.rows).toHaveLength(N);
  });

  test("a bad row among 5000 blocks submit and says which", async ({ page }) => {
    const bad = rows.map((r, i) => (i === 4321 ? { ...r, name: "" } : r));
    await mountScenario(page, "large", { rows: bad });
    await formAt(page).locator(".btn-submit").click();
    await expect(formAt(page).locator(".table-errors li")).toContainText("Row 4322");
  });
});
