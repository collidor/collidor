import { html, nothing } from "lit";
import { guard } from "lit/directives/guard.js";
import { repeat } from "lit/directives/repeat.js";
import { styleMap } from "lit/directives/style-map.js";
import type { DataSourceController } from "./data-sources.ts";
import type { ErrorPlacement } from "./error-placement.ts";
import type { CollectionWidgets } from "./collection-widgets.ts";
import type { CustomWidgets } from "./custom-widget.ts";
import type { FieldWidgets } from "./field-widgets.ts";
import { widgetKind } from "./field-helpers.ts";
import type { StructFormHost } from "./host.ts";
import { LayoutNodes } from "./layout-nodes.ts";
import { fieldId, type StructFormField } from "./sources.ts";
import type { UiNodes } from "./ui-nodes.ts";

/**
 * Widgets whose template also reads state of the form that is not the field, its value or its
 * error (rows being edited, the name of a chosen file). Their templates are built on every update.
 */
const COMPOUND_WIDGETS = new Set(["list", "cards", "tabs", "keyvalue", "file", "table"]);

/**
 * Turns the form tree into templates: a field gets its label, helper text and error line around
 * its control, a nested object becomes a group, and layout and ui-only nodes go to their renderers.
 */
export class TreeRenderer {
  #host: StructFormHost;
  #ds: DataSourceController;
  #placement: ErrorPlacement;
  #widgets: FieldWidgets;
  #collections: CollectionWidgets;
  #custom: CustomWidgets;
  #ui: UiNodes;
  #layout: LayoutNodes;

  constructor(parts: {
    host: StructFormHost;
    ds: DataSourceController;
    placement: ErrorPlacement;
    widgets: FieldWidgets;
    collections: CollectionWidgets;
    custom: CustomWidgets;
    ui: UiNodes;
  }) {
    this.#host = parts.host;
    this.#ds = parts.ds;
    this.#placement = parts.placement;
    this.#widgets = parts.widgets;
    this.#collections = parts.collections;
    this.#custom = parts.custom;
    this.#ui = parts.ui;
    this.#layout = new LayoutNodes(
      parts.host,
      (node, cell, inGrid) => this.renderNode(node, cell, inGrid),
      (children, cellOf, inGrid) => this.renderChildren(children, cellOf, inGrid),
    );
  }

  /** Nested object: its children are edited in place, at paths below this field. */
  #renderGroup(field: StructFormField, cell?: Record<string, string>) {
    const label = field.label || field.key;
    return html`
      <div
        class="form-section form-group"
        data-path=${fieldId(field)}
        style=${cell ? styleMap(cell) : nothing}
      >
        <h4 class="form-section-title">${label}</h4>
        ${field.description ? html`<p class="form-section-desc">${field.description}</p>` : nothing}
        ${field.helpText ? html`<p class="form-section-desc form-section-help">${field.helpText}</p>` : nothing}
        <div class="form-section-body">
          ${this.renderChildren(field.children ?? [])}
        </div>
      </div>
    `;
  }

  /**
   * @param cell inline style of the grid cell this field sits in (`grid-column: span N`), when it
   *   sits in a grid; set on the field's own wrapper.
   */
  renderField(field: StructFormField, cell?: Record<string, string>) {
    // A hidden field renders nothing; its value stays in the form (and is validated by the schema).
    if (field.hidden) return nothing;

    // A nested object is a group of its children, unless a registered component takes it over
    // (`custom({ name })` / `as` / a widget name in `components`): then the component gets the
    // whole nested value, and the children are not rendered separately.
    if (
      field.children?.length &&
      field.widget !== "table" &&
      field.widget !== "list" &&
      !this.#custom.resolve(field)
    ) {
      return this.#renderGroup(field, cell);
    }

    // A derived field shows what it computes right now, not whatever was stored under its key.
    const shown = "derivedValue" in field ? field.derivedValue : this.#host.valueOf(fieldId(field));

    if (field.widget === "table") {
      this.#placement.list(fieldId(field));
      return this.#collections.renderTable(field, shown, cell);
    }
    this.#placement.field(fieldId(field), field.path);

    const cached = this.#ds.get(fieldId(field));
    const isLoading = Boolean(cached?.loading || (field as any).loading);
    const idError = this.#host.errorOf(fieldId(field));
    const pathError = field.path ? this.#host.errorOf(field.path) : undefined;
    const errorMsg = idError || pathError;

    if (
      cached === undefined &&
      !COMPOUND_WIDGETS.has(widgetKind(field)) &&
      !this.#custom.resolve(field)
    ) {
      // A plain widget is a function of the field, its value and its error: while they are the
      // same the template is too, so Lit is not asked to compare the hundreds of bindings in it.
      return guard([field, shown, idError, pathError, isLoading, cell?.["grid-column"]], () =>
        this.#renderFieldBody(field, shown, errorMsg, isLoading, cell),
      );
    }
    return this.#renderFieldBody(field, shown, errorMsg, isLoading, cell);
  }

  #renderFieldBody(
    field: StructFormField,
    shown: unknown,
    errorMsg: string | undefined,
    isLoading: boolean,
    cell?: Record<string, string>,
  ) {
    const label = field.label || field.key;
    const desc = field.description;

    // <ui-field> has one message line (`helper`; an error replaces it): the description, then the
    // field's help text. The description also stays on `hint` for consumers that style it.
    const helper = [desc, field.helpText].filter(Boolean).join(" - ");

    // a checkbox carries its own label (inside the <label> that wraps the input)
    const ownLabel = widgetKind(field) === "checkbox";

    return html`<ui-field
      label=${ownLabel ? nothing : label}
      hint=${desc ?? nothing}
      helper=${helper || nothing}
      error=${widgetKind(field) === "keyvalue" ? nothing : (errorMsg ?? nothing)}
      ?required=${Boolean(field.required)}
      ?loading=${isLoading}
      style=${cell ? styleMap(cell) : nothing}
    >
      ${this.#widgets.render(field, shown)}
    </ui-field>`;
  }

  /**
   * The nodes of a container, each tied to its own id. When one appears or goes away (a `when`),
   * the others keep their elements, with what a user typed or focused in them, instead of
   * taking over the element of the node that was before them.
   */
  renderChildren(
    children: any[],
    cellOf?: (child: any) => Record<string, string> | undefined,
    inGrid = false,
  ) {
    // Rendered here and now, not when Lit gets to the directive: rendering a field records where its
    // error is shown, and the summary of the errors that have no place is worked out right after.
    const contents = children.map((child) => this.renderNode(child, cellOf?.(child), inGrid));
    const ids = children.map((child) => child?.id);
    const keyed = ids.every((id) => typeof id === "string") && new Set(ids).size === ids.length;
    return keyed
      ? repeat(
          ids as string[],
          (id) => id,
          (_id, index) => contents[index],
        )
      : contents;
  }

  /** @param cell grid cell style, when the node is a child of a `grid` layout. */
  renderNode(node: any, cell?: Record<string, string>, inGrid = false): unknown {
    if (!node || typeof node !== "object") return nothing;

    if (node.kind === "field") {
      return this.renderField(node, cell);
    }

    // Non-field children need a wrapper to carry their grid cell.
    const wrap = (content: unknown) =>
      cell && inGrid
        ? html`<div class="form-cell" style=${styleMap(cell)}>${content}</div>`
        : content;

    if (node.kind === "layout") {
      return wrap(this.#layout.render(node));
    }

    if (node.kind === "ui_only") {
      return wrap(this.#ui.render(node));
    }

    return nothing;
  }
}
