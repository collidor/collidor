import { html, nothing } from "lit";
import { repeat } from "lit/directives/repeat.js";
import type { ErrorPlacement } from "./error-placement.ts";
import { editState, itemBounds } from "./field-helpers.ts";
import { sameValue, type KvRow } from "./form-helpers.ts";
import type { StructFormHost } from "./host.ts";
import { fieldId, type StructFormField } from "./sources.ts";

/**
 * Key / value editing of records (`s.record(..)`, `f.keyValue()`) and of lists of records.
 *
 * A record is edited as rows of (key, value). The rows are a draft: a row with an empty or
 * duplicate key, or a value that is not valid JSON, is marked and NOT written; the form keeps the
 * last record that was fine. Every valid change writes the WHOLE record with one setFieldValue,
 * so no path is ever built from a key (keys may contain '.' or '[').
 */
export class RecordsEditor {
  #host: StructFormHost;
  #placement: ErrorPlacement;
  #states = new Map<string, { last: Record<string, unknown> | undefined; rows: KvRow[] }>();
  #seq = 0;

  constructor(host: StructFormHost, placement: ErrorPlacement) {
    this.#host = host;
    this.#placement = placement;
  }

  #kvKind(kind: unknown): "string" | "number" | "boolean" | "json" {
    return kind === "string" || kind === "number" || kind === "boolean" ? kind : "json";
  }

  #kvNewRow(key: string, value: unknown, kind: "string" | "number" | "boolean" | "json"): KvRow {
    const text = kind === "json" ? (value === undefined ? "" : (JSON.stringify(value) ?? "")) : "";
    return {
      id: ++this.#seq,
      key,
      value,
      text,
      touched: false,
      jsonInvalid: false,
    };
  }

  #kvState(base: string, record: unknown, kind: "string" | "number" | "boolean" | "json") {
    const current =
      record && typeof record === "object" && !Array.isArray(record)
        ? (record as Record<string, unknown>)
        : undefined;
    let state = this.#states.get(base);
    // what the form holds is the truth: a draft is kept only while the form still has the record
    // it was last in step with
    if (!state || !sameValue(state.last, current)) {
      state = {
        last: current,
        rows: Object.entries(current ?? {}).map(([k, v]) => this.#kvNewRow(k, v, kind)),
      };
      this.#states.set(base, state);
    }
    return state;
  }

  #kvCommit(
    base: string,
    state: { last: Record<string, unknown> | undefined; rows: KvRow[] },
  ): void {
    const seen = new Set<string>();
    let ok = true;
    for (const row of state.rows) {
      row.message = undefined;
      if (row.key === "") {
        if (row.touched) row.message = "Key is required";
        ok = false;
      } else if (seen.has(row.key)) {
        row.message = "Duplicate key";
        ok = false;
      } else seen.add(row.key);
      if (row.jsonInvalid) {
        row.message ??= "Not valid JSON";
        ok = false;
      }
    }
    if (ok) {
      const record = Object.fromEntries(state.rows.map((row) => [row.key, row.value]));
      state.last = record;
      this.#host.setFieldValue(base, record);
    }
    this.#host.requestUpdate();
  }

  #kvEdit(
    base: string,
    state: { last: Record<string, unknown> | undefined; rows: KvRow[] },
    row: KvRow,
    change: Partial<KvRow>,
  ): void {
    Object.assign(row, change, { touched: true });
    this.#kvCommit(base, state);
  }

  /**
   * The rows of one record, at `base` (the path of the record in the form's values).
   * `label` names the controls for assistive technology.
   */
  #renderEditor(
    field: StructFormField,
    base: string,
    record: unknown,
    kind: unknown,
    label: string,
  ) {
    const valueKind = this.#kvKind(kind);
    const props = field.widgetProps || {};
    const { disabled, readonly, locked } = editState(field);
    const state = this.#kvState(base, record, valueKind);
    this.#placement.record(base);
    const errors = this.#host.session?.getErrors() ?? {};
    const keyPlaceholder = typeof props.keyPlaceholder === "string" ? props.keyPlaceholder : "Key";
    const valuePlaceholder =
      typeof props.valuePlaceholder === "string"
        ? props.valuePlaceholder
        : valueKind === "json"
          ? "JSON value"
          : "Value";
    const mutate = (row: KvRow, change: Partial<KvRow>) => this.#kvEdit(base, state, row, change);

    const valueEditor = (row: KvRow, i: number) => {
      const name = `${label} value ${i + 1}`;
      if (valueKind === "number") {
        return html`<ui-number-input
          class="kv-value"
          label=${name}
          .value=${Number(row.value ?? 0)}
          ?disabled=${locked}
          aria-readonly=${readonly ? "true" : nothing}
          @ui-input=${(e: CustomEvent<{ value: number }>) => {
            e.stopPropagation();
            if (typeof e.detail.value === "number" && !Number.isNaN(e.detail.value))
              mutate(row, { value: e.detail.value });
          }}
          @ui-change=${(e: Event) => e.stopPropagation()}
        ></ui-number-input>`;
      }
      if (valueKind === "boolean") {
        return html`<ui-switch
          class="kv-value"
          aria-label=${name}
          ?checked=${row.value === true}
          ?disabled=${locked}
          ?readonly=${readonly}
          aria-readonly=${readonly ? "true" : nothing}
          @ui-change=${(e: CustomEvent<{ checked: boolean }>) => {
            e.stopPropagation();
            mutate(row, { value: Boolean(e.detail.checked) });
          }}
        ></ui-switch>`;
      }
      const json = valueKind === "json";
      return html`<ui-input
        class="kv-value"
        label=${name}
        placeholder=${valuePlaceholder}
        .value=${json ? row.text : String(row.value ?? "")}
        ?invalid=${row.jsonInvalid}
        ?disabled=${disabled}
        ?readonly=${readonly}
        @ui-input=${(e: CustomEvent<{ value: string }>) => {
          e.stopPropagation();
          const text = String(e.detail.value ?? "");
          if (!json) return mutate(row, { value: text });
          try {
            mutate(row, { text, value: JSON.parse(text), jsonInvalid: false });
          } catch {
            mutate(row, { text, jsonInvalid: true });
          }
        }}
        @ui-change=${(e: Event) => e.stopPropagation()}
      ></ui-input>`;
    };

    return html`<div class="form-keyvalue" data-kv=${base}>
      ${repeat(
        state.rows,
        (row) => row.id,
        (row, i) => {
          // what validation said about this entry (its path ends with the key, whatever the key holds)
          const issue = errors[`${base}.${row.key}`]?.[0];
          const message = row.message ?? issue;
          return html`<div class="kv-row" data-kv-row=${i}>
            <ui-input
              class="kv-key"
              label=${`${label} key ${i + 1}`}
              placeholder=${keyPlaceholder}
              .value=${row.key}
              ?invalid=${Boolean(message) && (row.message === "Key is required" || row.message === "Duplicate key")}
              ?disabled=${disabled}
              ?readonly=${readonly}
              @ui-input=${(e: CustomEvent<{ value: string }>) => {
                e.stopPropagation();
                mutate(row, { key: String(e.detail.value ?? "") });
              }}
              @ui-change=${(e: Event) => e.stopPropagation()}
            ></ui-input>
            ${valueEditor(row, i)}
            ${
              locked
                ? nothing
                : html`<button
                    type="button"
                    class="kv-remove"
                    title="Remove entry"
                    aria-label=${`Remove ${label} entry ${i + 1}`}
                    @click=${() => {
                      state.rows.splice(i, 1);
                      this.#kvCommit(base, state);
                    }}
                  >
                    ✕
                  </button>`
            }
            ${message ? html`<div class="kv-row-message" role="alert">${message}</div>` : nothing}
          </div>`;
        },
      )}
      ${
        locked
          ? nothing
          : html`<div>
              <ui-button
                size="sm"
                variant="secondary"
                class="kv-add"
                @click=${() => {
                  state.rows.push(
                    this.#kvNewRow(
                      "",
                      valueKind === "number"
                        ? 0
                        : valueKind === "boolean"
                          ? false
                          : valueKind === "string"
                            ? ""
                            : undefined,
                      valueKind,
                    ),
                  );
                  this.#host.requestUpdate();
                }}
              >
                ${typeof props.addLabel === "string" ? props.addLabel : "Add entry"}
              </ui-button>
            </div>`
      }
    </div>`;
  }

  renderRecord(field: StructFormField, value: unknown, props: Record<string, unknown>) {
    const key = fieldId(field);
    const own = this.#host.errorOf(key);
    return html`${own ? html`<div class="error-text kv-field-error" role="alert">${own}</div>` : nothing}
    ${this.#renderEditor(field, key, value, props.valueKind, field.label || field.key)}`;
  }

  /** A list whose rows are records: each row is edited inline, as a card holding a key / value editor. */
  renderRecordList(field: StructFormField, value: unknown, props: Record<string, unknown>) {
    const key = fieldId(field);
    const items = Array.isArray(value) ? value : [];
    const { locked } = editState(field);
    const { min, max } = itemBounds(field, props);
    const canAdd = !locked && props.allowAdd !== false && (max === undefined || items.length < max);
    const canRemove = !locked && props.allowRemove !== false && items.length > min;
    const label = field.label || field.key;
    const kind = (field.item?.widgetProps as Record<string, unknown> | undefined)?.valueKind;
    this.#placement.record(key);
    return html`<div class="form-record-list" data-kv-list=${key}>
      ${items.map(
        (item, i) =>
          html`<div class="form-record-card" data-row=${i}>
            <div class="form-record-head">
              <span>${label} ${i + 1}</span>
              ${
                canRemove
                  ? html`<button
                      type="button"
                      class="btn-record-remove"
                      title="Remove"
                      aria-label=${`Remove ${label} ${i + 1}`}
                      @click=${() => {
                        for (let j = i; j < items.length; j++) {
                          this.#states.delete(`${key}[${j}]`);
                        }
                        this.#host.setFieldValue(
                          key,
                          items.filter((_, j) => j !== i),
                        );
                      }}
                    >
                      ✕
                    </button>`
                  : nothing
              }
            </div>
            ${this.#renderEditor(field, `${key}[${i}]`, item, kind, `${label} ${i + 1}`)}
          </div>`,
      )}
      ${
        canAdd
          ? html`<div>
              <ui-button
                size="sm"
                variant="secondary"
                class="btn-record-add"
                @click=${() => this.#host.setFieldValue(key, [...items, {}])}
              >
                ${typeof props.addLabel === "string" ? props.addLabel : `+ Add ${label}`}
              </ui-button>
            </div>`
          : nothing
      }
    </div>`;
  }
}
