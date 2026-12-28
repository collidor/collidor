import { describe, expect, it, vi } from "vite-plus/test";
import { s } from "@collidor/struct";
import { f, descriptorToFormTree } from "@collidor/struct/form";
import { mount, record } from "./harness.ts";
import "../struct-form.component.ts";
import type { UIStructForm } from "../struct-form.component.ts";

async function open(schema: unknown, values: Record<string, unknown> = {}): Promise<UIStructForm> {
  const el = mount(document.createElement("ui-struct-form") as UIStructForm);
  el.values = values;
  el.schema = schema;
  await el.updateComplete;
  return el;
}

/** A descriptor tree: its display settings come from schema metadata, not from `f.field`. */
const descriptorTree = (schema: ReturnType<typeof f.struct<any>>) => ({
  toFormTree: () => descriptorToFormTree(schema.descriptor as any),
  safeParse: (value: unknown) => schema.safeParse(value),
});

const el = (form: UIStructForm, key: string) => form.querySelector(`[data-key="${key}"]`) as any;
const optional = (schema: any, options: Record<string, unknown> = {}) =>
  f.field(schema, { ...options });

/** What a `ui-input` / `ui-number-input` / `ui-slider` reports when the user edits it. */
function report(target: HTMLElement, detail: Record<string, unknown>, type = "ui-change") {
  target.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
}

describe("text-like inputs get a real input type", () => {
  it('never passes the descriptor kind ("string") as the input type', async () => {
    const form = await open(f.struct({ name: optional(s.string().optional()) }));
    expect(el(form, "name").getAttribute("type")).toBe("text");
  });

  it("takes the type from the widget props, the format, or inputType", async () => {
    const form = await open(
      f.struct({
        email: optional(s.string().email().optional()),
        secret: optional(s.string().optional(), { widget: f.passwordInput() }),
        web: optional(s.string().optional(), {
          widget: f.textInput({ inputType: "url" }),
        }),
      }),
    );
    expect(el(form, "email").getAttribute("type")).toBe("email");
    expect(el(form, "secret").getAttribute("type")).toBe("password");
    expect(el(form, "web").getAttribute("type")).toBe("url");
    const odd = await open(
      descriptorTree(
        f.struct({
          weird: s
            .string()
            .meta({ widgetProps: { type: "file" } })
            .optional(),
        }),
      ),
    );
    expect(el(odd, "weird").getAttribute("type")).toBe("text"); // an unknown type is plain text
  });

  it("custom without children falls back to a text input", async () => {
    const form = await open(
      descriptorTree(f.struct({ x: s.string().meta({ widget: "custom" }).optional() })),
    );
    expect(el(form, "x").tagName.toLowerCase()).toBe("ui-input");
    expect(el(form, "x").getAttribute("type")).toBe("text");
  });

  it("a descriptor tree carries hidden / disabled / readonly / colSpan / helpText from metadata", async () => {
    const form = await open(
      descriptorTree(
        f.struct({
          a: s.string().meta({ hidden: true }).optional(),
          b: s.string().meta({ disabled: true, helpText: "About b", label: "B" }).optional(),
          c: s.string().meta({ readonly: true, colSpan: 2 }).optional(),
        }),
      ),
    );
    expect(el(form, "a")).toBeNull();
    expect(el(form, "b").hasAttribute("disabled")).toBe(true);
    expect(form.querySelector('ui-field[label="B"]')!.getAttribute("helper")).toBe("About b");
    expect(el(form, "c").hasAttribute("readonly")).toBe(true);
  });
});

describe("dates and colours", () => {
  const schema = f.struct({
    born: optional(s.date().optional(), {
      label: "Born",
      widget: f.dateInput(),
    }),
    due: optional(s.string().optional(), {
      label: "Due",
      widget: f.dateInput(),
    }),
    at: optional(s.string().datetime().optional(), {
      label: "At",
      widget: f.datetimeInput(),
    }),
    tint: optional(s.string().optional(), {
      label: "Tint",
      widget: f.colorInput(),
    }),
  });

  it("uses date, datetime-local and color inputs", async () => {
    const form = await open(schema);
    expect(el(form, "born").getAttribute("type")).toBe("date");
    expect(el(form, "due").getAttribute("type")).toBe("date");
    expect(el(form, "at").getAttribute("type")).toBe("datetime-local");
    expect(el(form, "tint").getAttribute("type")).toBe("color");
  });

  it("shows a Date as YYYY-MM-DD and writes a Date back for s.date()", async () => {
    const form = await open(schema, { born: new Date("2024-05-06T00:00:00Z") });
    expect(el(form, "born").getAttribute("value")).toBe("2024-05-06");
    report(el(form, "born"), { value: "2025-01-02" });
    const value = form.getFieldValue("born") as unknown;
    expect(value).toBeInstanceOf(Date);
    expect((value as Date).toISOString().slice(0, 10)).toBe("2025-01-02");
    report(el(form, "born"), { value: "" });
    expect(form.getFieldValue("born")).toBeUndefined();
    // and the form still validates with a Date in it
    report(el(form, "born"), { value: "2025-01-02" });
    expect(form.submit()).toBe(true);
  });

  it("keeps a date string a string, and a datetime string parseable", async () => {
    const form = await open(schema, {
      due: "2024-05-06",
      at: "2024-05-06T10:30",
    });
    expect(el(form, "due").getAttribute("value")).toBe("2024-05-06");
    expect(el(form, "at").getAttribute("value")).toBe("2024-05-06T10:30");
    report(el(form, "due"), { value: "2025-02-03" });
    expect(form.getFieldValue("due")).toBe("2025-02-03");
    report(el(form, "at"), { value: "2025-02-03T04:05" });
    expect(form.getFieldValue("at")).toBe("2025-02-03T04:05");
    expect(form.submit()).toBe(true);
  });

  it("a colour input cannot be readonly, so it is disabled with aria-readonly", async () => {
    const form = await open(
      f.struct({
        tint: optional(s.string().optional(), {
          readonly: true,
          widget: f.colorInput(),
        }),
      }),
    );
    expect(el(form, "tint").hasAttribute("disabled")).toBe(true);
    expect(el(form, "tint").getAttribute("aria-readonly")).toBe("true");
  });
});

describe("numbers stay numbers", () => {
  it("ui-input text on a number-typed widget still writes numbers (slider, stepper)", async () => {
    const form = await open(
      f.struct({
        n: optional(s.number().optional()),
        sl: optional(s.number().min(0).max(10).optional(), {
          widget: f.slider({ showValue: true }),
        }),
      }),
    );
    report(el(form, "n"), { value: 7 });
    expect(form.getFieldValue("n")).toBe(7);
    report(el(form, "sl"), { value: "4" }, "ui-input");
    expect(form.getFieldValue("sl")).toBe(4);
    expect(el(form, "sl").hasAttribute("show-value")).toBe(true);
  });
});

describe("checkbox and radio", () => {
  const schema = f.struct({
    agree: optional(s.boolean().optional(), {
      label: "Agree",
      widget: f.checkbox(),
    }),
    mode: optional(s.enum(["fast", "slow"]).optional(), {
      label: "Mode",
      widget: f.radio().orientation("horizontal"),
      options: ["fast", "slow"],
    }),
    level: optional(s.number().optional(), {
      label: "Level",
      widget: f.radio(),
      options: [
        { value: 1, label: "One" },
        { value: 2, label: "Two" },
      ],
    }),
  });

  it("a native checkbox with its label, writing booleans", async () => {
    const form = await open(schema);
    const box = el(form, "agree") as HTMLInputElement;
    expect(box.type).toBe("checkbox");
    expect(box.closest("label")!.textContent).toContain("Agree");
    box.click();
    expect(form.getFieldValue("agree")).toBe(true);
    box.click();
    expect(form.getFieldValue("agree")).toBe(false);
  });

  it("a radiogroup with one input per option, writing the option value with its type", async () => {
    const form = await open(schema, { mode: "slow" });
    const group = el(form, "mode") as HTMLElement;
    expect(group.getAttribute("role")).toBe("radiogroup");
    const radios = Array.from(group.querySelectorAll("input[type=radio]")) as HTMLInputElement[];
    expect(radios.map((r) => r.value)).toEqual(["fast", "slow"]);
    expect(radios.map((r) => r.checked)).toEqual([false, true]);
    expect(group.classList.contains("horizontal")).toBe(true);
    radios[0].click();
    expect(form.getFieldValue("mode")).toBe("fast");

    const numeric = Array.from(el(form, "level").querySelectorAll("input")) as HTMLInputElement[];
    numeric[1].click();
    expect(form.getFieldValue("level")).toBe(2); // a number, not "2"
  });

  it("disabled and readonly lock the native controls", async () => {
    const form = await open(
      f.struct({
        a: f.field(s.boolean().optional(), {
          widget: f.checkbox(),
          disabled: true,
        }),
        b: f.field(s.boolean().optional(), {
          widget: f.checkbox(),
          readonly: true,
        }),
        c: f.field(s.string().optional(), {
          widget: f.radio(),
          options: ["x"],
          readonly: true,
        }),
      }),
    );
    expect((el(form, "a") as HTMLInputElement).disabled).toBe(true);
    expect((el(form, "b") as HTMLInputElement).disabled).toBe(true);
    expect(el(form, "b").getAttribute("aria-readonly")).toBe("true");
    expect((el(form, "c") as HTMLFieldSetElement).disabled).toBe(true);
    expect(el(form, "c").getAttribute("aria-readonly")).toBe("true");
  });

  it("shows the field error on a checkbox", async () => {
    const form = await open(
      f.struct({
        agree: f.field(
          s.boolean().refine((v) => v === true, "You must agree"),
          { widget: f.checkbox(), label: "Agree" },
        ),
      }),
      { agree: false },
    );
    expect(form.submit()).toBe(false);
    await form.updateComplete;
    expect(form.querySelector("ui-field")!.getAttribute("error")).toBe("You must agree");
    expect(el(form, "agree").getAttribute("aria-invalid")).toBe("true");
  });
});

describe("code, textarea and file", () => {
  it("code is a monospace textarea without spellcheck", async () => {
    const form = await open(
      f.struct({
        src: f.field(s.string().optional(), {
          widget: f.codeInput({ rows: 4 }).language("json"),
        }),
      }),
    );
    const area = el(form, "src") as HTMLTextAreaElement;
    expect(area.tagName).toBe("TEXTAREA");
    expect(area.getAttribute("spellcheck")).toBe("false");
    expect(area.classList.contains("form-code")).toBe(true);
    expect(area.getAttribute("rows")).toBe("4");
    expect(area.getAttribute("data-language")).toBe("json");
    area.value = "let x = 1";
    area.dispatchEvent(new Event("input", { bubbles: true }));
    expect(form.getFieldValue("src")).toBe("let x = 1");
  });

  it("textarea takes rows and cols", async () => {
    const form = await open(
      f.struct({
        t: optional(s.string().optional(), {
          widget: f.textarea({ rows: 6, cols: 40 }),
        }),
      }),
    );
    expect(el(form, "t").getAttribute("rows")).toBe("6");
    expect(el(form, "t").getAttribute("cols")).toBe("40");
  });

  it("file stores a data URL, shows the file name, and clears", async () => {
    const form = await open(
      f.struct({
        doc: optional(s.string().optional(), {
          label: "Doc",
          widget: f.fileInput().accept(".txt"),
        }),
      }),
    );
    const input = el(form, "doc") as HTMLInputElement;
    expect(input.type).toBe("file");
    expect(input.getAttribute("accept")).toBe(".txt");
    const file = new File(["hello"], "hello.txt", { type: "text/plain" });
    Object.defineProperty(input, "files", {
      value: [file],
      configurable: true,
    });
    input.dispatchEvent(new Event("change", { bubbles: true }));
    // FileReader finishes on its own schedule: wait for the result, not for a fixed time
    await vi.waitFor(
      () => expect(form.getFieldValue("doc")).toBe("data:text/plain;base64,aGVsbG8="),
      { timeout: 3000 },
    );
    await form.updateComplete;
    expect(form.querySelector(".form-file-name")!.textContent).toBe("hello.txt");

    (form.querySelector(".form-file-clear") as HTMLElement).click();
    await form.updateComplete;
    expect(form.getFieldValue("doc")).toBeUndefined();
    expect(form.querySelector(".form-file-name")).toBeNull();
  });
});

describe("multiselect and tags", () => {
  it("multiselect is a multiple combobox over the node options, holding an array", async () => {
    const form = await open(
      f.struct({
        colors: optional(s.array(s.enum(["red", "green"])).optional(), {
          label: "Colors",
          widget: f.multiselect(),
        }),
      }),
    );
    const box = el(form, "colors");
    expect(box.tagName.toLowerCase()).toBe("ui-combobox");
    expect(box.hasAttribute("multiple")).toBe(true);
    expect(box.options.map((o: any) => o.value)).toEqual(["red", "green"]);
    report(box, { value: ["red", "green"] });
    expect(form.getFieldValue("colors")).toEqual(["red", "green"]);
  });

  it("tags enforce maxTags and creatable", async () => {
    const form = await open(
      f.struct({
        tags: optional(s.array(s.string()).optional(), {
          widget: f.tags({ maxTags: 2 }),
        }),
        fixed: optional(s.array(s.string()).optional(), {
          widget: f.tags({ creatable: false }),
        }),
      }),
      { fixed: ["a"] },
    );
    // the tag editor has no data-key on its wrapper, so reach it through its field
    const field = Array.from(form.querySelectorAll("ui-field"))[0];
    const box = () => field.querySelector(".tag-input") as HTMLInputElement | null;
    for (const text of ["one", "two", "three"]) {
      if (!box()) break;
      box()!.value = text;
      box()!.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
        }),
      );
      await form.updateComplete;
    }
    expect(form.getFieldValue("tags")).toEqual(["one", "two"]);
    expect(box()).toBeNull(); // full: no more input
    expect(field.querySelectorAll(".tag-chip")).toHaveLength(2);

    const fixed = Array.from(form.querySelectorAll("ui-field"))[1];
    expect(fixed.querySelector(".tag-input")).toBeNull();
    expect(fixed.querySelector(".tag-chip")).not.toBeNull();
  });
});

describe("lists, cards and tables honour their config", () => {
  const rows = [{ name: "a" }, { name: "b" }];
  const schema = f.struct({
    list: optional(s.array(f.struct({ name: s.string() })).optional(), {
      label: "List",
      widget: f.list({
        maxItems: 2,
        minItems: 1,
        addLabel: "Add one",
        itemTitle: "name",
      }),
    }),
    cards: optional(s.array(f.struct({ name: s.string() })).optional(), {
      label: "Cards",
      widget: f.cards({ allowAdd: false, allowRemove: false }),
    }),
    table: optional(s.array(f.struct({ name: s.string() })).optional(), {
      label: "Table",
      widget: f.table({
        allowAdd: false,
        allowRemove: false,
        addLabel: "More",
      }),
    }),
  });

  it("maxItems hides Add, minItems hides remove, addLabel names the button", async () => {
    const one = await open(schema, { list: [{ name: "a" }] });
    expect(one.querySelector(".btn-list-add")!.textContent!.trim()).toBe("Add one");
    const render = (one.querySelector("ui-list") as any).renderItem as (
      item: unknown,
      i: number,
    ) => HTMLElement;
    const first = render({ name: "a" }, 0);
    expect(first.querySelector(".form-list-item-title")!.textContent).toBe("a");
    expect(first.querySelector(".btn-action-edit")).not.toBeNull();
    expect(first.querySelector(".btn-action-del")).toBeNull(); // 1 item = minItems

    const two = await open(schema, { list: rows });
    expect(two.querySelector(".btn-list-add")).toBeNull(); // 2 items = maxItems
    const renderTwo = (two.querySelector("ui-list") as any).renderItem;
    expect(renderTwo(rows[0], 0).querySelector(".btn-action-del")).not.toBeNull();
  });

  it("allowAdd and allowRemove false", async () => {
    const form = await open(schema, { cards: rows, table: rows });
    const lists = Array.from(form.querySelectorAll("ui-list")) as any[];
    const cards = lists.find((l) => l.getAttribute("data-key") === "cards");
    expect(cards.getAttribute("layout")).toBe("auto-fit");
    expect(cards.closest(".form-list-wrapper").querySelector(".btn-list-add")).toBeNull();
    expect(cards.renderItem(rows[0], 0).querySelector(".btn-action-del")).toBeNull();
    expect(form.querySelector(".btn-table-add")).toBeNull();
    const table = form.querySelector("ui-table") as any;
    const actions = table.columns
      .find((c: any) => c.key === "__actions")
      .formatter(null, rows[0], 0) as HTMLElement;
    expect(actions.querySelector(".btn-action-del")).toBeNull();
    expect(actions.querySelector(".btn-action-edit")).not.toBeNull();
  });

  it("a disabled or readonly list is display only", async () => {
    const form = await open(
      f.struct({
        l: optional(s.array(f.struct({ name: s.string() })).optional(), {
          widget: f.list(),
          readonly: true,
        }),
        m: optional(s.array(f.struct({ name: s.string() })).optional(), {
          widget: f.list(),
          disabled: true,
        }),
      }),
      { l: rows, m: rows },
    );
    const [l, m] = Array.from(form.querySelectorAll("ui-list")) as any[];
    expect(form.querySelectorAll(".btn-list-add")).toHaveLength(0);
    expect(l.renderItem).toBeNull();
    expect(l.getAttribute("aria-readonly")).toBe("true");
    expect(m.hasAttribute("inert")).toBe(true);
    expect(m.getAttribute("aria-disabled")).toBe("true");
  });

  it("Add opens the row dialog, and a saved row lands in the list", async () => {
    const form = await open(schema, { list: [{ name: "a" }] });
    (form.querySelector(".btn-list-add") as HTMLElement).click();
    await form.updateComplete;
    const sub = form.querySelector(".subform-instance") as UIStructForm;
    expect(sub).toBeTruthy();
    sub.setFieldValue("name", "b");
    sub.submit();
    await form.updateComplete;
    expect(form.getFieldValue("list")).toEqual([{ name: "a" }, { name: "b" }]);
  });
});

describe("ui-only nodes", () => {
  const schema = f.struct({
    title: f.heading("Big", 1),
    sub: f.heading("Small", 4),
    def: f.heading("Default"),
    intro: f.text("Some intro"),
    warn: f.alert({ message: "Careful", tone: "warning", title: "Heads up" }),
    oops: f.alert({ message: "Broken", tone: "error" }),
    rule: f.divider(),
    gap: f.spacer(40),
    gap2: f.spacer("2em"),
    qty: f.field(s.number().optional(), { label: "Qty" }),
    price: f.field(s.number().optional(), { label: "Price" }),
    total: f.computedDisplay("qty * price", { label: "Total" }),
    summary: f.computedDisplay((values) => `q=${String(values.qty ?? 0)}`, {
      label: "Summary",
    }),
  });

  it("renders headings by level, text, alerts by tone, divider and spacer", async () => {
    const form = await open(schema);
    expect(form.querySelector("h1.form-heading")!.textContent).toBe("Big");
    expect(form.querySelector("h4.form-heading")!.textContent).toBe("Small");
    expect(form.querySelector("h2.form-heading")!.textContent).toBe("Default");
    expect(form.querySelector(".form-text")!.textContent).toContain("Some intro");
    const alerts = Array.from(form.querySelectorAll("ui-alert"));
    expect(alerts.map((a) => a.getAttribute("variant"))).toEqual(["warning", "danger"]);
    expect(alerts[0].getAttribute("title")).toBe("Heads up");
    expect(form.querySelector("hr.form-divider")).not.toBeNull();
    const spacers = Array.from(form.querySelectorAll(".form-spacer")) as HTMLElement[];
    expect(spacers.map((e) => e.style.height)).toEqual(["40px", "2em"]);
  });

  it("computed displays follow the values (formula and function)", async () => {
    const form = await open(schema, { qty: 2, price: 3 });
    const vals = () => Array.from(form.querySelectorAll(".computed-val")).map((e) => e.textContent);
    expect(vals()).toEqual(["6", "q=2"]);
    form.setFieldValue("qty", 5);
    await form.updateComplete;
    expect(vals()).toEqual(["15", "q=5"]);
  });

  it("buttons: submit submits, a function receives the current values", async () => {
    let seen: unknown;
    const form = await open(
      f.struct({
        name: f.field(s.string().optional(), { label: "Name" }),
        go: f.button({ label: "Send it", action: "submit" }),
        note: f.button({
          label: "Note it",
          action: (ctx) => void (seen = ctx.values),
        }),
      }),
      { name: "x" },
    );
    const submitted = record(form, "ui-form-submit");
    const buttons = Array.from(
      form.querySelectorAll(".form-button-container ui-button"),
    ) as HTMLElement[];
    buttons[1].click();
    expect(seen).toMatchObject({ name: "x" });
    buttons[0].click();
    expect(submitted).toHaveLength(1);
  });

  it('a slot node renders the children given with slot="<name>", where the node sits', async () => {
    const el2 = document.createElement("ui-struct-form") as UIStructForm;
    const mine = document.createElement("div");
    mine.id = "mine";
    mine.setAttribute("slot", "custom");
    mine.textContent = "slotted";
    const header = document.createElement("div");
    header.setAttribute("slot", "header");
    header.id = "head";
    el2.append(mine, header);
    mount(el2);
    el2.schema = f.struct({
      before: f.text("before"),
      here: f.slot("custom"),
      name: f.field(s.string().optional(), { label: "Name" }),
      empty: f.slot("nothing-here"),
    });
    await el2.updateComplete;
    const slot = el2.querySelector('.form-slot[data-slot="custom"]')!;
    expect(slot.querySelector("#mine")!.textContent).toBe("slotted");
    // it sits between the nodes around it
    const order = Array.from(el2.querySelectorAll(".form-text, .form-slot, ui-field")).map(
      (e) => e.className || e.tagName,
    );
    expect(order[0]).toContain("form-text");
    expect(order[1]).toContain("form-slot");
    expect(el2.querySelector('[data-slot="nothing-here"]')).toBeNull();
    // header keeps working as before
    expect(el2.querySelector("form > #head")).not.toBeNull();
  });

  it("a slotted child added later is picked up", async () => {
    const el2 = mount(document.createElement("ui-struct-form") as UIStructForm);
    el2.schema = f.struct({ here: f.slot("late") });
    await el2.updateComplete;
    expect(el2.querySelector(".form-slot")).toBeNull();
    const late = document.createElement("span");
    late.setAttribute("slot", "late");
    late.textContent = "arrived";
    el2.append(late);
    // a MutationObserver notices the child on its own schedule: wait for the result
    await vi.waitFor(
      () => expect(el2.querySelector(".form-slot span")?.textContent).toBe("arrived"),
      { timeout: 3000 },
    );
  });
});
