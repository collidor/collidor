import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import "../index.ts";
import type { UINumberInput, UISelect, UISlider, UISwitch } from "../index.ts";
import { mount, record } from "./harness.ts";

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function make<T extends HTMLElement>(tag: string, props: Record<string, unknown> = {}): T {
  const el = document.createElement(tag) as T;
  Object.assign(el, props);
  return mount(el);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ui-select", () => {
  const inner = (el: UISelect) => el.shadowRoot!.querySelector("select")!;
  const optionValues = (el: UISelect) =>
    Array.from(inner(el).querySelectorAll("option")).map((o) => o.value);

  it("shows an option description as a tooltip on a native select", async () => {
    vi.stubGlobal("CSS", { supports: () => false });
    const el = make<UISelect>("ui-select", {
      options: [
        { value: "a", label: "Alpha", description: "The first one" },
        { value: "b", label: "Beta" },
      ],
    });
    await el.updateComplete;
    const [a, b] = Array.from(inner(el).querySelectorAll("option"));
    expect(a.title).toBe("The first one");
    expect(a.textContent).toBe("Alpha");
    expect(b.title).toBe("");
  });

  it("renders a description line in the picker of a customizable select", async () => {
    vi.stubGlobal("CSS", { supports: () => true });
    const el = make<UISelect>("ui-select", {
      options: [{ value: "a", label: "Alpha", description: "The first one" }],
    });
    await el.updateComplete;
    const option = inner(el).querySelector("option")!;
    expect(option.querySelector(".option-label")?.textContent).toBe("Alpha");
    expect(option.querySelector(".option-description")?.textContent).toBe("The first one");
  });

  it("reads data-description off slotted options, including ones inserted later", async () => {
    const el = make<UISelect>("ui-select");
    await el.updateComplete;
    el.innerHTML = '<option value="a" data-description="Late one">Alpha</option>';
    await tick();
    expect(inner(el).querySelector("option")?.title).toBe("Late one");
  });

  it("picks up changes to the attributes of slotted options", async () => {
    const el = make<UISelect>("ui-select");
    el.innerHTML = '<option value="a">Alpha</option><option value="b">Beta</option>';
    await el.updateComplete;
    const first = el.querySelector("option")!;

    first.value = "z";
    await tick();
    expect(optionValues(el)).toEqual(["z", "b"]);

    first.disabled = true;
    await tick();
    expect(inner(el).querySelector("option")?.disabled).toBe(true);

    first.dataset.description = "Now described";
    await tick();
    expect(inner(el).querySelector("option")?.title).toBe("Now described");
  });

  it("does not treat its own reflected attributes as an option change", async () => {
    const el = make<UISelect>("ui-select", {
      options: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
    });
    await el.updateComplete;
    const select = inner(el);
    el.value = "b";
    await el.updateComplete;
    await tick();
    expect(inner(el)).toBe(select);
    expect(select.value).toBe("b");
  });

  it("readonly keeps the value and does not emit", async () => {
    const el = make<UISelect>("ui-select", {
      readonly: true,
      value: "a",
      options: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
    });
    await el.updateComplete;
    const events = record(el, "ui-change");
    const select = inner(el);
    expect(select.disabled).toBe(false);
    expect(select.getAttribute("aria-readonly")).toBe("true");

    select.value = "b";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    expect(el.value).toBe("a");
    expect(select.value).toBe("a");
    expect(events).toHaveLength(0);

    const click = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    select.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    const tab = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    select.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(false);
  });
});

describe("ui-number-input", () => {
  const inner = (el: UINumberInput) => el.shadowRoot!.querySelector("input")!;

  it("passes the placeholder to the input", async () => {
    const el = make<UINumberInput>("ui-number-input", { placeholder: "Amount" });
    await el.updateComplete;
    expect(inner(el).placeholder).toBe("Amount");
  });

  it("hides the step buttons when controls is off", async () => {
    const el = make<UINumberInput>("ui-number-input");
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".steppers")).toBeTruthy();
    el.controls = false;
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".steppers")).toBeNull();
  });

  it('accepts controls="false" as an attribute', async () => {
    const el = document.createElement("ui-number-input");
    el.setAttribute("controls", "false");
    mount(el);
    await (el as UINumberInput).updateComplete;
    expect(el.shadowRoot!.querySelector(".steppers")).toBeNull();
  });

  it("readonly is a native readonly that cannot be stepped", async () => {
    const el = make<UINumberInput>("ui-number-input", { readonly: true, value: 5 });
    await el.updateComplete;
    expect(inner(el).readOnly).toBe(true);
    expect(inner(el).disabled).toBe(false);
    const events = record(el, "ui-change");
    el.stepUp();
    inner(el).dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
    expect(el.value).toBe(5);
    expect(events).toHaveLength(0);
    for (const button of el.shadowRoot!.querySelectorAll<HTMLButtonElement>(".step-btn")) {
      expect(button.disabled).toBe(true);
    }
  });

  it("without nullable, clearing the field still means 0", async () => {
    const el = make<UINumberInput>("ui-number-input", { value: 5 });
    await el.updateComplete;
    inner(el).value = "";
    inner(el).dispatchEvent(new Event("change", { bubbles: true }));
    expect(el.value).toBe(0);
  });

  it("nullable: an empty field is NaN, shows the placeholder, and has no value attribute", async () => {
    const el = make<UINumberInput>("ui-number-input", {
      nullable: true,
      placeholder: "None",
      value: Number.NaN,
    });
    await el.updateComplete;
    expect(inner(el).value).toBe("");
    expect(el.hasAttribute("value")).toBe(false);
    expect(Number.isNaN(el.value)).toBe(true);
  });

  it("nullable: clearing emits NaN, typing a number emits it, and stepping starts from 0", async () => {
    const el = make<UINumberInput>("ui-number-input", { nullable: true, value: 5, min: 2 });
    await el.updateComplete;
    const events = record<{ value: number }>(el, "ui-change");

    inner(el).value = "";
    inner(el).dispatchEvent(new Event("input", { bubbles: true }));
    inner(el).dispatchEvent(new Event("change", { bubbles: true }));
    expect(Number.isNaN(el.value)).toBe(true);
    expect(Number.isNaN(events[0].detail.value)).toBe(true);

    el.stepUp();
    expect(el.value).toBe(3);

    inner(el).value = "9";
    inner(el).dispatchEvent(new Event("change", { bubbles: true }));
    expect(events.at(-1)?.detail.value).toBe(9);
  });
});

describe("ui-slider", () => {
  const range = (el: UISlider) => el.shadowRoot!.querySelector("input")!;

  it("readonly stays focusable, ignores keys and drags, and does not emit", async () => {
    const el = make<UISlider>("ui-slider", { readonly: true, value: 40 });
    await el.updateComplete;
    const events = record(el, "ui-change");
    const input = range(el);
    expect(input.disabled).toBe(false);
    expect(input.getAttribute("aria-readonly")).toBe("true");

    const key = new KeyboardEvent("keydown", {
      key: "ArrowRight",
      bubbles: true,
      cancelable: true,
    });
    input.dispatchEvent(key);
    expect(key.defaultPrevented).toBe(true);

    input.value = "90";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    expect(el.value).toBe(40);
    expect(input.value).toBe("40");
    expect(events).toHaveLength(0);
  });

  it("vertical orientation is reflected for assistive tech and styling", async () => {
    const el = make<UISlider>("ui-slider", { orientation: "vertical" });
    await el.updateComplete;
    expect(range(el).getAttribute("aria-orientation")).toBe("vertical");
    expect(el.shadowRoot!.querySelector(".slider-container")?.classList.contains("vertical")).toBe(
      true,
    );
    expect(el.getAttribute("orientation")).toBe("vertical");
  });

  it("draws a tick per step, thinned for very fine steps", async () => {
    const el = make<UISlider>("ui-slider", { showTicks: true, min: 0, max: 10, step: 2 });
    await el.updateComplete;
    const ticks = Array.from(el.shadowRoot!.querySelectorAll<HTMLElement>(".tick"));
    expect(ticks.map((t) => t.style.getPropertyValue("--tick"))).toEqual([
      "0",
      "0.2",
      "0.4",
      "0.6",
      "0.8",
      "1",
    ]);

    el.max = 100000;
    el.step = 1;
    await el.updateComplete;
    expect(el.shadowRoot!.querySelectorAll(".tick").length).toBeLessThanOrEqual(101);

    el.showTicks = false;
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".ticks")).toBeNull();
  });
});

describe("ui-switch", () => {
  it("readonly does not toggle, stays focusable and is announced", async () => {
    const el = make<UISwitch>("ui-switch", { readonly: true, checked: true });
    await el.updateComplete;
    const events = record(el, "ui-change");
    el.click();
    el.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    expect(el.checked).toBe(true);
    expect(events).toHaveLength(0);
    expect(el.getAttribute("tabindex")).toBe("0");
    expect(el.getAttribute("aria-readonly")).toBe("true");

    el.readonly = false;
    await el.updateComplete;
    expect(el.hasAttribute("aria-readonly")).toBe(false);
    el.click();
    expect(el.checked).toBe(false);
  });
});
