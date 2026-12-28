import { describe, it, expect, vi, afterEach } from "vite-plus/test";
import "../index.ts";
import type {
  UIStructForm,
  StructFormComponent,
  StructFormComponentContext,
  StructFormField,
} from "../index.ts";

describe("UIStructForm custom components", () => {
  const mounted: HTMLElement[] = [];

  function mountForm(): UIStructForm {
    const form = document.createElement("ui-struct-form") as UIStructForm;
    document.body.appendChild(form);
    mounted.push(form);
    return form;
  }

  afterEach(() => {
    for (const el of mounted.splice(0)) {
      el.remove();
    }
  });

  it("mounts a function component for custom widget, updates in place without tearing down, and cleans up on disconnect", async () => {
    const fields: StructFormField[] = [
      {
        key: "dice",
        label: "Dice",
        widget: "custom",
        widgetProps: {
          name: "dice",
          config: { sides: 6 },
        },
        defaultValue: "1d6",
      },
    ];

    const cleanup = vi.fn();
    let latestCtx: StructFormComponentContext | undefined;
    let renderCount = 0;

    const diceComponent: StructFormComponent = (container, ctx) => {
      renderCount += 1;
      latestCtx = ctx;
      let input = container.querySelector("input");
      if (!input) {
        input = document.createElement("input");
        input.className = "custom-dice-input";
        container.appendChild(input);
      }
      input.value = String(ctx.value ?? "");
      return cleanup;
    };

    const form = mountForm();
    form.fields = fields;
    form.components = { dice: diceComponent };
    await form.updateComplete;

    const inputBefore = form.querySelector(".custom-dice-input") as HTMLInputElement | null;
    expect(inputBefore).not.toBeNull();
    expect(inputBefore?.value).toBe("1d6");
    expect(latestCtx?.config).toEqual({ sides: 6 });
    expect(cleanup).not.toHaveBeenCalled();

    const changeSpy = vi.fn();
    form.addEventListener("ui-form-change", changeSpy);

    latestCtx?.onChange("2d8");
    await form.updateComplete;

    const inputAfter = form.querySelector(".custom-dice-input") as HTMLInputElement | null;
    expect(inputAfter).toBe(inputBefore);
    expect(inputAfter?.value).toBe("2d8");
    expect(renderCount).toBeGreaterThanOrEqual(2);
    expect(cleanup).not.toHaveBeenCalled();
    expect(changeSpy).toHaveBeenCalled();

    form.remove();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it("runs cleanup when the registered component function is replaced", async () => {
    const fields: StructFormField[] = [
      {
        key: "dice",
        label: "Dice",
        widget: "custom",
        widgetProps: { name: "dice" },
        defaultValue: "1d4",
      },
    ];

    const cleanupA = vi.fn();
    const cleanupB = vi.fn();

    const compA: StructFormComponent = (container, ctx) => {
      container.textContent = `A:${String(ctx.value)}`;
      return cleanupA;
    };
    const compB: StructFormComponent = (container, ctx) => {
      container.textContent = `B:${String(ctx.value)}`;
      return cleanupB;
    };

    const form = mountForm();
    form.fields = fields;
    form.components = { dice: compA };
    await form.updateComplete;

    expect(form.textContent).toContain("A:1d4");
    expect(cleanupA).not.toHaveBeenCalled();

    form.components = { dice: compB };
    await form.updateComplete;

    expect(cleanupA).toHaveBeenCalledTimes(1);
    expect(form.textContent).toContain("B:1d4");

    form.remove();
    expect(cleanupB).toHaveBeenCalledTimes(1);
  });
});
