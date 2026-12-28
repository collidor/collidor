import { html, nothing } from "lit";
import { guard } from "lit/directives/guard.js";
import { styleMap } from "lit/directives/style-map.js";
import type {
  UIListPageRequestEvent,
  UITablePageRequestEvent,
  UITableRowClickEvent,
} from "@collidor/ui";
import type { DataSourceController } from "./data-sources.ts";
import { editState, fallbackItemNodes, itemBounds, itemTitle, virtualOf } from "./field-helpers.ts";
import type { StructFormHost } from "./host.ts";
import type { RecordsEditor } from "./records-editor.ts";
import type { RowDialog } from "./row-dialog.ts";
import { fieldId, type StructFormField } from "./sources.ts";

/** Whether two values are the same, or objects / arrays holding the same things one level deep. */
function sameShallow(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every((key) => left[key] === right[key]);
}

/**
 * What a table is made of, ignoring which tree the field came from: a new tree has new field
 * objects (and new `widgetProps`), but a table whose schema did not change must keep its parts.
 */
function sameTableConfig(a: StructFormField, b: StructFormField): boolean {
  if (a === b) return true;
  const left = (a.widgetProps || {}) as Record<string, unknown>;
  const right = (b.widgetProps || {}) as Record<string, unknown>;
  const columns = (props: Record<string, unknown>) =>
    Array.isArray(props.columns) ? (props.columns as unknown[]) : undefined;
  const leftColumns = columns(left);
  const rightColumns = columns(right);
  return (
    (a as any).descriptor === (b as any).descriptor &&
    left.sortable === right.sortable &&
    (leftColumns === rightColumns ||
      (leftColumns !== undefined &&
        rightColumns !== undefined &&
        leftColumns.length === rightColumns.length &&
        leftColumns.every((column, i) => sameShallow(column, rightColumns[i]))))
  );
}

/** What a table is given, and what it was made from. */
interface TableParts {
  readonly field: StructFormField;
  readonly virtual: boolean | Record<string, unknown>;
  readonly remote: boolean;
  readonly value: unknown;
  readonly items: unknown[] | undefined;
  readonly locked: boolean;
  readonly canRemove: boolean;
  readonly rows: Array<Record<string, unknown>>;
  readonly tableColumns: Array<Record<string, unknown>>;
}

/**
 * Collections of rows: a `table`, and the `list` / `cards` / `tabs` widgets. Rows are added and
 * edited through the row dialog; a list of records is edited inline by the records editor.
 */
export class CollectionWidgets {
  #host: StructFormHost;
  #ds: DataSourceController;
  #dialog: RowDialog;
  #records: RecordsEditor;
  #tableParts = new Map<string, TableParts>();
  /** The field of each table in the latest tree: what its handlers act on, whichever tree built them. */
  #latestField = new Map<string, StructFormField>();

  constructor(
    host: StructFormHost,
    ds: DataSourceController,
    dialog: RowDialog,
    records: RecordsEditor,
  ) {
    this.#host = host;
    this.#ds = ds;
    this.#dialog = dialog;
    this.#records = records;
  }

  clearCache(): void {
    this.#tableParts.clear();
    this.#latestField.clear();
  }

  renderTable(field: StructFormField, value: unknown, cell?: Record<string, string>) {
    const key = fieldId(field);
    const label = field.label || key;
    const props = (field.widgetProps || {}) as Record<string, unknown>;
    const cached = this.#ds.get(key);
    this.#latestField.set(key, field);

    // What is wrong with this list: its own error (a required list that is missing) and each
    // row's, so a refused submit always says where and why.
    const tableErrors = Object.entries(this.#host.session?.getErrors() ?? {}).flatMap(
      ([path, messages]) => {
        if (path === key) return messages;
        const row = new RegExp(`^${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\[(\\d+)\\]`).exec(
          path,
        );
        return row ? messages.map((m) => `Row ${Number(row[1]) + 1}: ${m}`) : [];
      },
    );

    const locked = editState(field).locked;
    // `allowAdd`, `allowRemove`, `addLabel`, `maxItems` and `minItems` shape what is offered
    const count = Array.isArray(value) ? value.length : 0;
    const { min: minItems, max: maxItems } = itemBounds(field, props);
    const canAdd =
      !locked && props.allowAdd !== false && (maxItems === undefined || count < maxItems);
    const canRemove = props.allowRemove !== false && count > minItems;
    const aggregations = Array.isArray(props.aggregations)
      ? (props.aggregations as Array<{
          column: string;
          op: string;
          label?: string;
        }>)
      : [];
    const parts = this.#tablePartsOf(field, props, value, cached?.items, locked, canRemove);
    const { rows, tableColumns, virtual, remote } = parts;

    return html`
      <div
        class="form-table-wrapper ${tableErrors.length ? "invalid" : ""}"
        tabindex=${tableErrors.length ? "-1" : nothing}
        aria-invalid=${tableErrors.length ? "true" : nothing}
        aria-disabled=${editState(field).disabled ? "true" : nothing}
        aria-readonly=${editState(field).readonly ? "true" : nothing}
        style=${cell ? styleMap(cell) : nothing}
      >
        <div class="form-table-header-row">
          <div class="form-table-title-group">
            <span class="form-table-title">${label}</span>
            ${field.required ? html`<span class="required-star" aria-hidden="true">*</span>` : nothing}
            ${
              field.description
                ? html`<span class="form-table-desc"
                    >${field.description}</span
                  >`
                : nothing
            }
            ${
              field.helpText
                ? html`<span class="form-table-desc form-table-help"
                    >${field.helpText}</span
                  >`
                : nothing
            }
          </div>
          ${
            canAdd
              ? html`<div class="form-table-top-actions">
                  <ui-button
                    size="sm"
                    variant="secondary"
                    class="btn-table-add"
                    @click=${() => this.#dialog.open(field)}
                  >
                    ${typeof props.addLabel === "string" ? props.addLabel : `+ Add ${label || "Item"}`}
                  </ui-button>
                </div>`
              : nothing
          }
        </div>

        ${
          // Lit sets an object property on every render, changed or not, and a table that is set
          // `.data` or `.columns` renders all its rows again. So the table is only touched when
          // something it is made from changed.
          guard(
            [
              tableColumns,
              rows,
              virtual,
              remote,
              locked,
              cached?.loading,
              cached?.total,
              props.loading,
              props.total,
            ],
            () => html`
              <ui-table
                .columns=${tableColumns}
                .data=${rows}
                .virtual=${virtual}
                ?remote=${remote}
                ?loading=${Boolean(cached?.loading || props.loading)}
                .total=${cached?.total ?? (props.total as number | undefined)}
                bordered
                hoverable
                compact
                empty-text="No items added yet. Click '+ Add' to create an entry."
                @ui-page-request=${(e: UITablePageRequestEvent) =>
                  this.#ds.getPage(key, field, e.detail)}
                @ui-row-click=${(e: UITableRowClickEvent) => {
                  if (!locked)
                    this.#dialog.open(this.#latestField.get(key) ?? field, e.detail.index);
                }}
              ></ui-table>
            `,
          )
        }

        ${
          tableErrors.length > 0
            ? html`<ul class="table-errors" role="alert">
                ${tableErrors.map((message) => html`<li>${message}</li>`)}
              </ul>`
            : nothing
        }
        ${
          aggregations.length > 0
            ? html`
                <div class="table-foot-aggregations">
                  <div class="aggregations-list">
                    ${aggregations.map((agg) => {
                      const nums = rows.map((r) => Number((r as any)?.[agg.column]) || 0);
                      let valStr = "0";
                      if (agg.op === "sum") {
                        valStr = String(nums.reduce((a, b) => a + b, 0));
                      } else if (agg.op === "avg") {
                        valStr = nums.length
                          ? (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2)
                          : "0";
                      } else if (agg.op === "count") {
                        valStr = String(rows.length);
                      } else if (agg.op === "min") {
                        valStr = nums.length ? String(Math.min(...nums)) : "0";
                      } else if (agg.op === "max") {
                        valStr = nums.length ? String(Math.max(...nums)) : "0";
                      }
                      return html`
                        <span class="aggregation-badge">
                          <strong>${agg.label || agg.column}:</strong> ${valStr}
                        </span>
                      `;
                    })}
                  </div>
                </div>
              `
            : nothing
        }
      </div>
    `;
  }

  /**
   * The rows and columns a table is given. They are kept while what they are made of is the same,
   * so an edit somewhere else in the form leaves them alone: a table that is handed a new array
   * sorts and renders all its rows again.
   */
  #tablePartsOf(
    field: StructFormField,
    props: Record<string, unknown>,
    value: unknown,
    items: unknown[] | undefined,
    locked: boolean,
    canRemove: boolean,
  ): TableParts {
    const key = fieldId(field);
    const known = this.#tableParts.get(key);
    const virtual = virtualOf(field, props);
    const remote = Boolean(field.dataSource || props.remote);
    if (
      known &&
      sameTableConfig(known.field, field) &&
      sameShallow(known.virtual, virtual) &&
      known.remote === remote &&
      known.value === value &&
      known.items === items &&
      known.locked === locked &&
      known.canRemove === canRemove
    ) {
      return known;
    }
    let columns = Array.isArray(props.columns)
      ? [...(props.columns as Array<Record<string, unknown>>)]
      : [];
    const rows =
      items && items.length > 0
        ? (items as Array<Record<string, unknown>>)
        : Array.isArray(value)
          ? [...(value as Array<Record<string, unknown>>)]
          : [];

    // If columns not explicitly configured, infer from descriptor or first row
    if (columns.length === 0) {
      const desc = (field as any).descriptor;
      if (desc?.items?.fields) {
        columns = Object.entries(desc.items.fields).map(([colK, colDesc]: [string, any]) => ({
          key: colK,
          label: colDesc.metadata?.label || colDesc.title || colK,
          type: colDesc.kind,
        }));
      } else if (rows.length > 0 && typeof rows[0] === "object" && rows[0] !== null) {
        columns = Object.keys(rows[0]).map((colK) => ({
          key: colK,
          label: colK,
          type: typeof (rows[0] as any)[colK] === "number" ? "number" : "text",
        }));
      }
    }

    // Build columns for <ui-table>, including action column with Edit & Delete triggers
    const tableColumns = [
      ...columns.map((col: any) => ({
        key: col.key,
        label: col.label || col.key,
        width: col.width,
        align: col.align || "left",
        sortable: col.sortable !== undefined ? Boolean(col.sortable) : props.sortable !== false,
        formatter:
          col.formatter ??
          (col.type === "array"
            ? (v: unknown) =>
                Array.isArray(v) ? `${v.length} item${v.length === 1 ? "" : "s"}` : ""
            : col.type === "struct"
              ? (v: unknown) =>
                  v && typeof v === "object"
                    ? Object.values(v)
                        .filter((x) => typeof x !== "object")
                        .join(", ")
                    : ""
              : undefined),
      })),
      ...(locked
        ? []
        : [
            {
              key: "__actions",
              label: "",
              width: "90px",
              align: "center" as const,
              sortable: false,
              formatter: (_val: unknown, _row: unknown, index: number) => {
                const container = document.createElement("div");
                container.style.display = "inline-flex";
                container.style.alignItems = "center";
                container.style.justifyContent = "center";
                container.style.gap = "6px";

                const editBtn = document.createElement("button");
                editBtn.type = "button";
                editBtn.className = "btn-action-edit";
                editBtn.title = "Edit Entry";
                editBtn.textContent = "✎ Edit";
                editBtn.style.padding = "2px 8px";
                editBtn.style.fontSize = "0.75rem";
                editBtn.style.cursor = "pointer";
                editBtn.style.background = "var(--ui-color-surface-hover, oklch(0.26 0.025 260))";
                editBtn.style.border =
                  "1px solid var(--ui-color-border-subtle, oklch(0.35 0.03 260 / 0.7))";
                editBtn.style.borderRadius = "var(--ui-radius-sm, 0.146em)";
                editBtn.style.color = "var(--ui-color-text, oklch(0.96 0.01 260))";
                editBtn.onclick = (e) => {
                  e.stopPropagation();
                  this.#dialog.open(this.#latestField.get(key) ?? field, index);
                };

                const delBtn = document.createElement("button");
                delBtn.type = "button";
                delBtn.className = "btn-action-del";
                delBtn.title = "Delete Entry";
                delBtn.setAttribute("aria-label", `Delete row ${index + 1}`);
                delBtn.textContent = "✕";
                delBtn.style.padding = "2px 6px";
                delBtn.style.fontSize = "0.75rem";
                delBtn.style.cursor = "pointer";
                delBtn.style.background = "transparent";
                delBtn.style.border = "none";
                delBtn.style.color = "var(--ui-color-danger, oklch(0.65 0.22 25))";
                delBtn.onclick = (e) => {
                  e.stopPropagation();
                  this.#removeRow(key, index);
                };

                container.appendChild(editBtn);
                if (canRemove) container.appendChild(delBtn);
                return container;
              },
            },
          ]),
    ];

    const parts: TableParts = {
      field,
      virtual,
      remote,
      value,
      items,
      locked,
      canRemove,
      rows,
      tableColumns,
    };
    this.#tableParts.set(key, parts);
    return parts;
  }

  renderList(
    field: StructFormField,
    value: unknown,
    props: Record<string, unknown>,
    widget: string,
  ) {
    if (field.item?.widget === "keyvalue" || field.item?.type === "record") {
      return this.#records.renderRecordList(field, value, props);
    }
    const key = fieldId(field);
    const cached = this.#ds.get(key);
    const items =
      cached?.items && cached.items.length > 0 ? cached.items : Array.isArray(value) ? value : [];
    const isRemote = Boolean(field.dataSource || props.remote);
    const isLoading = Boolean(cached?.loading || props.loading);
    const { disabled, readonly, locked } = editState(field);

    // A list of rows is edited like a table: add / edit / delete through the row dialog.
    // `allowAdd`, `allowRemove`, `maxItems` and `minItems` decide which of them are offered.
    const editable =
      !locked &&
      !isRemote &&
      Boolean(
        field.item?.children?.length ||
        (field as any).resolveItem ||
        fallbackItemNodes(field).length,
      );
    const count = Array.isArray(value) ? value.length : 0;
    const { min, max } = itemBounds(field, props);
    const canAdd = editable && props.allowAdd !== false && (max === undefined || count < max);
    const canRemove = editable && props.allowRemove !== false && count > min;
    const label = field.label || field.key;
    const renderItem = editable
      ? (item: unknown, index: number) => {
          const row = document.createElement("div");
          row.className = "form-list-item";
          row.style.cssText =
            "display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%";
          const text = document.createElement("div");
          const title = document.createElement("div");
          title.className = "form-list-item-title";
          title.textContent = itemTitle(props.itemTitle, item, index);
          text.append(title);
          if (typeof props.itemSubtitle === "string") {
            const sub = document.createElement("div");
            sub.className = "form-list-item-subtitle";
            sub.style.cssText = "font-size:0.75rem;opacity:0.7";
            sub.textContent = itemTitle(props.itemSubtitle, item, index);
            text.append(sub);
          }
          const actions = document.createElement("div");
          actions.style.cssText = "display:inline-flex;gap:6px";
          const edit = document.createElement("button");
          edit.type = "button";
          edit.className = "btn-action-edit";
          edit.textContent = "✎ Edit";
          edit.style.cssText = "padding:2px 8px;font-size:0.75rem;cursor:pointer";
          edit.onclick = (e) => {
            e.stopPropagation();
            this.#dialog.open(field, index);
          };
          actions.append(edit);
          if (canRemove) {
            const del = document.createElement("button");
            del.type = "button";
            del.className = "btn-action-del";
            del.title = "Delete Entry";
            del.setAttribute("aria-label", `Delete item ${index + 1}`);
            del.textContent = "✕";
            del.style.cssText =
              "padding:2px 6px;font-size:0.75rem;cursor:pointer;background:transparent;border:none;color:var(--ui-color-danger, oklch(0.65 0.22 25))";
            del.onclick = (e) => {
              e.stopPropagation();
              this.#removeRow(key, index);
            };
            actions.append(del);
          }
          row.append(text, actions);
          return row;
        }
      : null;

    return html`<div class="form-list-wrapper">
      <ui-list
        data-key=${key}
        aria-disabled=${disabled ? "true" : nothing}
        aria-readonly=${readonly ? "true" : nothing}
        ?inert=${disabled}
        layout=${widget === "cards" ? "auto-fit" : nothing}
        .renderItem=${renderItem}
        .data=${items}
        .virtual=${virtualOf(field, props)}
        ?remote=${isRemote}
        ?loading=${isLoading}
        .total=${cached?.total}
        @ui-item-click=${(e: CustomEvent<{ index: number }>) => {
          e.stopPropagation();
          if (editable) this.#dialog.open(field, e.detail.index);
        }}
        @ui-page-request=${(e: UIListPageRequestEvent) => this.#ds.getPage(key, field, e.detail)}
      ></ui-list>
      ${
        canAdd
          ? html`<div>
              <ui-button
                size="sm"
                variant="secondary"
                class="btn-list-add"
                @click=${() => this.#dialog.open(field)}
              >
                ${typeof props.addLabel === "string" ? props.addLabel : `+ Add ${label}`}
              </ui-button>
            </div>`
          : nothing
      }
    </div>`;
  }

  #removeRow = (fieldKey: string, rowIndex: number) => {
    this.#host.session?.arrayRemove(fieldKey, rowIndex);
    this.#host.syncFields();
  };
}
