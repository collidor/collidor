import { control, expect, formAt, getEvents, mountScenario, test } from "./helpers.ts";

// Struct reports a missing required value as `Field "<name>" is required`.
const required = (key: string) => `Field "${key}" is required`;

test.describe("7. wizard", () => {
  test.beforeEach(async ({ page }) => {
    await mountScenario(page, "wizard");
  });

  test("starts on step 1 with Back disabled and the stepper on the first step", async ({
    page,
  }) => {
    const form = formAt(page);
    const steps = form.locator("ui-step");
    await expect(steps).toHaveCount(3);
    await expect(steps.nth(0)).toHaveAttribute("active", "");
    await expect(steps.nth(1)).not.toHaveAttribute("active", "");
    await expect(form.locator('[data-key="username"]')).toBeVisible();
    await expect(form.locator('[data-key="bio"]')).toHaveCount(0);
    await expect(form.locator(".btn-step-back")).toHaveAttribute("disabled", "");
    await expect(form.locator(".btn-submit")).toHaveCount(0);
  });

  test("Next is blocked, with an error summary, while a required field of the step is empty", async ({
    page,
  }) => {
    const form = formAt(page);
    await form.locator(".btn-step-next").click();

    const alert = form.locator("ui-alert.step-alert");
    await expect(alert).toBeVisible();
    await expect(alert.locator(".step-error-list li")).toHaveText([required("username")]);
    await expect(form.locator("ui-step").nth(0)).toHaveAttribute("active", "");
    await expect(form.locator('[data-key="username"]')).toBeVisible();
    await expect(form.locator('[data-key="bio"]')).toHaveCount(0);

    const stepErrors = await getEvents(page, "ui-form-step-error");
    expect(stepErrors).toHaveLength(1);
    expect(stepErrors[0].detail.errors).toEqual({ username: required("username") });
    // the field itself is flagged too
    await expect(form.locator('ui-input[data-key="username"]')).toHaveAttribute("invalid", "");
  });

  test("Next passes once the step is filled; the stepper reflects progress; Back returns", async ({
    page,
  }) => {
    const form = formAt(page);
    await form.locator(".btn-step-next").click();
    await expect(form.locator("ui-alert.step-alert")).toBeVisible();

    await control(form, "username").fill("ada");
    await form.locator(".btn-step-next").click();

    // step 2
    await expect(form.locator('[data-key="bio"]')).toBeVisible();
    await expect(form.locator('[data-key="username"]')).toHaveCount(0);
    await expect(form.locator("ui-alert.step-alert")).toHaveCount(0);
    const steps = form.locator("ui-step");
    await expect(steps.nth(0)).toHaveAttribute("completed", "");
    await expect(steps.nth(0)).not.toHaveAttribute("active", "");
    await expect(steps.nth(1)).toHaveAttribute("active", "");
    await expect(steps.nth(2)).not.toHaveAttribute("completed", "");
    await expect(form.locator(".btn-step-back")).not.toHaveAttribute("disabled", "");

    // bio is required too, so Next stays blocked on step 2 until it is filled
    await form.locator(".btn-step-next").click();
    await expect(form.locator("ui-alert.step-alert .step-error-list li")).toHaveText([
      required("bio"),
    ]);
    await expect(steps.nth(1)).toHaveAttribute("active", "");
    await control(form, "bio").fill("mathematician");

    // step 3: the last step offers Submit instead of Next
    await form.locator(".btn-step-next").click();
    await expect(form.locator('[data-key="nickname"]')).toBeVisible();
    await expect(steps.nth(1)).toHaveAttribute("completed", "");
    await expect(steps.nth(2)).toHaveAttribute("active", "");
    await expect(form.locator(".btn-step-next")).toHaveCount(0);
    await expect(form.locator(".btn-submit")).toBeVisible();

    // Back, twice: the earlier values are still there
    await form.locator(".btn-step-back").click();
    await expect(form.locator('[data-key="bio"]')).toBeVisible();
    await expect(steps.nth(1)).toHaveAttribute("active", "");
    await expect(steps.nth(2)).not.toHaveAttribute("active", "");
    await form.locator(".btn-step-back").click();
    await expect(control(form, "username")).toHaveValue("ada");
    await expect(steps.nth(0)).toHaveAttribute("active", "");
    await expect(form.locator(".btn-step-back")).toHaveAttribute("disabled", "");
  });

  test("clicking a later step in the stepper is gated by the same validation", async ({ page }) => {
    const form = formAt(page);
    await form.locator("ui-step").nth(2).click();
    await expect(form.locator("ui-alert.step-alert")).toBeVisible();
    await expect(form.locator("ui-step").nth(0)).toHaveAttribute("active", "");

    await control(form, "username").fill("ada");
    await form.locator("ui-step").nth(1).click();
    await expect(form.locator('[data-key="bio"]')).toBeVisible();
  });

  test("submitting from the last step emits the values of every step", async ({ page }) => {
    const form = formAt(page);
    await control(form, "username").fill("ada");
    await form.locator(".btn-step-next").click();
    await control(form, "bio").fill("mathematician");
    await form.locator(".btn-step-next").click();
    await control(form, "nickname").fill("countess");
    await form.locator(".btn-submit").click();

    await expect.poll(async () => (await getEvents(page, "ui-form-submit")).length).toBe(1);
    const [submit] = await getEvents(page, "ui-form-submit");
    expect(submit.detail.values).toEqual({
      username: "ada",
      bio: "mathematician",
      nickname: "countess",
    });
  });
});

test.describe("7. tabs", () => {
  test.beforeEach(async ({ page }) => {
    await mountScenario(page, "tabs");
  });

  test("switching tabs in one container does not change the other, though the tab keys are the same", async ({
    page,
  }) => {
    const form = formAt(page);
    const containers = form.locator(".form-tabs-container");
    await expect(containers).toHaveCount(2);
    const left = containers.nth(0);
    const right = containers.nth(1);

    // both start on their first tab
    await expect(left.locator('[data-key="leftGeneral"]')).toBeVisible();
    await expect(right.locator('[data-key="rightGeneral"]')).toBeVisible();

    await left.locator("ui-tab", { hasText: "Advanced" }).click();
    await expect(left.locator('[data-key="leftAdvanced"]')).toBeVisible();
    await expect(left.locator('[data-key="leftGeneral"]')).toHaveCount(0);
    // the other container did not follow
    await expect(right.locator('[data-key="rightGeneral"]')).toBeVisible();
    await expect(right.locator('[data-key="rightAdvanced"]')).toHaveCount(0);

    await right.locator("ui-tab", { hasText: "Advanced" }).click();
    await expect(right.locator('[data-key="rightAdvanced"]')).toBeVisible();
    await left.locator("ui-tab", { hasText: "General" }).click();
    await expect(left.locator('[data-key="leftGeneral"]')).toBeVisible();
    // ...and neither did this one
    await expect(right.locator('[data-key="rightAdvanced"]')).toBeVisible();
    await expect(right.locator('[data-key="rightGeneral"]')).toHaveCount(0);
  });

  test("values typed in a tab survive switching away and back", async ({ page }) => {
    const form = formAt(page);
    const left = form.locator(".form-tabs-container").nth(0);
    await control(left, "leftGeneral").fill("kept");
    await left.locator("ui-tab", { hasText: "Advanced" }).click();
    await control(left, "leftAdvanced").fill("also kept");
    await left.locator("ui-tab", { hasText: "General" }).click();
    await expect(control(left, "leftGeneral")).toHaveValue("kept");
    expect(await page.evaluate(() => window.form.values)).toEqual({
      leftGeneral: "kept",
      leftAdvanced: "also kept",
    });
  });
});
