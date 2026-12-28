import { describe, expect, it } from "vite-plus/test";
import { s } from "@collidor/struct";
import { f } from "@collidor/struct/form";
import { mount } from "./harness.ts";
import "../struct-form.component.ts";
import type { UIStructForm } from "../struct-form.component.ts";

async function open(schema: unknown, values: Record<string, unknown> = {}): Promise<UIStructForm> {
  const el = mount(document.createElement("ui-struct-form") as UIStructForm);
  el.values = values;
  el.schema = schema;
  await el.updateComplete;
  return el;
}

const text = (label: string, extra: Record<string, unknown> = {}) =>
  f.field(s.string().optional(), { label, ...extra });
const field = (form: UIStructForm, label: string) =>
  form.querySelector(`ui-field[label="${label}"]`) as HTMLElement;

describe("grid", () => {
  const schema = f.struct({
    grid: f.grid(
      { a: text("A"), b: text("B"), c: text("C", { colSpan: 2 }), d: text("D", { colSpan: 3 }) },
      { columns: 4, gap: "6px", align: "center", spans: { a: 2, d: 1 } },
    ),
  });

  it("honours columns, gap and align", async () => {
    const grid = (await open(schema)).querySelector(".form-grid") as HTMLElement;
    expect(grid.style.gridTemplateColumns).toBe("repeat(4, minmax(0, 1fr))");
    expect(grid.style.gap).toBe("6px");
    expect(grid.style.alignItems).toBe("center");
  });

  it("spans are keyed by child key, a field colSpan is the fallback, spans win", async () => {
    const form = await open(schema);
    expect(field(form, "A").style.gridColumn).toBe("span 2"); // spans
    expect(field(form, "B").style.gridColumn).toBe(""); // none
    expect(field(form, "C").style.gridColumn).toBe("span 2"); // colSpan fallback
    expect(field(form, "D").style.gridColumn).toBe("span 1"); // spans beat colSpan: 3
  });

  it("takes a column template as it is, and wraps non-field children to place them", async () => {
    const form = await open(
      f.struct({
        g: f.grid(
          { intro: f.text("hello"), a: text("A") },
          { columns: "1fr 2fr", spans: { intro: 2 } },
        ),
      }),
    );
    const grid = form.querySelector(".form-grid") as HTMLElement;
    expect(grid.style.gridTemplateColumns).toBe("1fr 2fr");
    expect((form.querySelector(".form-cell") as HTMLElement).style.gridColumn).toBe("span 2");
  });

  it("a colSpan outside a grid has no effect", async () => {
    const form = await open(f.struct({ a: text("A", { colSpan: 3 }) }));
    expect(field(form, "A").style.gridColumn).toBe("");
  });
});

describe("row and section", () => {
  it("row honours gap and align", async () => {
    const form = await open(
      f.struct({ r: f.row({ a: text("A"), b: text("B") }, { gap: "2px", align: "end" }) }),
    );
    const row = form.querySelector(".form-row") as HTMLElement;
    expect(row.style.gap).toBe("2px");
    expect(row.style.alignItems).toBe("end");
  });

  it("section shows title or label, and description", async () => {
    const form = await open(
      f.struct({
        one: f.section({ title: "Titled", description: "About it" }, { a: text("A") }),
        two: f.section({ label: "Labelled" }, { b: text("B") }),
      }),
    );
    const titles = Array.from(form.querySelectorAll(".form-section-title")).map(
      (e) => e.textContent,
    );
    expect(titles).toEqual(["Titled", "Labelled"]);
    expect(form.querySelector(".form-section-desc")!.textContent).toBe("About it");
  });
});

describe("split", () => {
  const split = (options: Record<string, unknown>) =>
    f.struct({
      sp: f.split(
        { left: f.section("L", { a: text("A") }), right: f.section("R", { b: text("B") }) },
        options,
      ),
    });

  it("shares the width by ratio, side by side by default", async () => {
    const form = await open(split({ ratio: [1, 3], gap: "0px" }));
    const container = form.querySelector(".form-split") as HTMLElement;
    const panes = Array.from(
      container.querySelectorAll(":scope > .form-split-pane"),
    ) as HTMLElement[];
    expect(container.classList.contains("vertical")).toBe(false);
    expect(panes.map((p) => p.style.flex)).toEqual(["1 1 0%", "3 1 0%"]);
    expect(container.style.gap).toBe("0px");
  });

  it("stacks the panes when vertical", async () => {
    const form = await open(split({ orientation: "vertical" }));
    const container = form.querySelector(".form-split") as HTMLElement;
    expect(container.classList.contains("vertical")).toBe(true);
    expect((container.querySelector(".form-split-pane") as HTMLElement).style.flex).toBe("");
  });

  it("takes more than two panes, equal shares by default", async () => {
    const form = await open(
      f.struct({ sp: f.split({ a: text("A"), b: text("B"), c: text("C") }) }),
    );
    const panes = Array.from(form.querySelectorAll(".form-split-pane")) as HTMLElement[];
    expect(panes.map((p) => p.style.flex)).toEqual(["1 1 0%", "1 1 0%", "1 1 0%"]);
  });
});

describe("accordion", () => {
  const schema = f.struct({
    acc: f.accordion({
      one: f.section("Panel one", { a: text("A") }),
      two: f.section({ title: "Panel two", defaultOpen: true }, { b: text("B") }),
    }),
  });
  const item = (form: UIStructForm, key: string) =>
    form.querySelector(`ui-accordion-item[data-panel="${key}"]`) as HTMLElement & {
      open: boolean;
      toggle(): void;
    };

  it("renders panels with their titles and defaultOpen", async () => {
    const form = await open(schema);
    expect(item(form, "one").getAttribute("title")).toBe("Panel one");
    expect(item(form, "one").open).toBe(false);
    expect(item(form, "two").open).toBe(true);
  });

  it("open state is held by the controller and survives re-renders", async () => {
    const form = await open(schema);
    const controller = form.controller!;
    const id = (controller.getTree().nodes[0] as any).id;

    item(form, "one").toggle();
    await form.updateComplete;
    expect(controller.isOpen(id, "one")).toBe(true);
    expect(controller.getState().openPanels[id]).toEqual({ one: true });

    form.setFieldValue("a", "edited"); // an unrelated edit re-renders everything
    await form.updateComplete;
    expect(item(form, "one").open).toBe(true);

    item(form, "two").toggle();
    await form.updateComplete;
    form.setFieldValue("b", "edited");
    await form.updateComplete;
    expect(item(form, "two").open).toBe(false);
    expect(controller.isOpen(id, "two")).toBe(false);

    controller.setOpen(id, "two", true); // set from outside: the panel follows
    await form.updateComplete;
    expect(item(form, "two").open).toBe(true);
  });

  it("the accordion default opens every panel that has no choice of its own", async () => {
    const form = await open(
      f.struct({
        acc: f.accordion(
          { x: f.section("X", { a: text("A") }), y: f.section("Y", { b: text("B") }) },
          { defaultOpen: true },
        ),
      }),
    );
    expect(item(form, "x").open).toBe(true);
    expect(item(form, "y").open).toBe(true);
  });
});

describe("tabs", () => {
  it("starts on defaultTab and follows setTab", async () => {
    const form = await open(
      f.struct({
        pages: f.tabs(
          {
            general: f.section("General", { a: text("A") }),
            advanced: f.section("Advanced", { b: text("B") }),
          },
          { defaultTab: "advanced" },
        ),
      }),
    );
    expect(field(form, "B")).not.toBeNull();
    expect(field(form, "A")).toBeNull();
    const id = (form.controller!.getTree().nodes[0] as any).id;
    form.controller!.setTab(id, "general");
    await form.updateComplete;
    expect(field(form, "A")).not.toBeNull();
    expect(field(form, "B")).toBeNull();
  });
});
