import { html, nothing, type TemplateResult } from "lit";
import { live } from "lit/directives/live.js";
import type { UIComboboxChangeEvent, UIComboboxPageRequestEvent } from "@collidor/ui";
import type { CollectionWidgets } from "./collection-widgets.ts";
import type { CustomWidgets } from "./custom-widget.ts";
import type { DataSourceController } from "./data-sources.ts";
import {
  attrIfDefined,
  editState,
  inputType,
  resolveFieldOptions,
  toDateInput,
  virtualOf,
  widgetKind,
} from "./field-helpers.ts";
import type { StructFormHost } from "./host.ts";
import type { RecordsEditor } from "./records-editor.ts";
import { fieldId, type StructFormField } from "./sources.ts";

/**
 * The control for one field: picks it from the field's widget and renders it. Text, number,
 * slider, switch, checkbox, radio, select, combobox, textarea, tags and file live here;
 * collections, records and registered components are handed to their own renderers.
 */
export class FieldWidgets {
  #host: StructFormHost;
  #ds: DataSourceController;
  #collections: CollectionWidgets;
  #records: RecordsEditor;
  #custom: CustomWidgets;

  constructor(
    host: StructFormHost,
    ds: DataSourceController,
    collections: CollectionWidgets,
    records: RecordsEditor,
    custom: CustomWidgets,
  ) {
    this.#host = host;
    this.#ds = ds;
    this.#collections = collections;
    this.#records = records;
    this.#custom = custom;
  }

  #renderTagsWidget(field: StructFormField, value: unknown) {
    const key = fieldId(field);
    const tags = Array.isArray(value) ? [...value].map(String) : [];
    const props = field.widgetProps || {};
    const { disabled, readonly, locked } = editState(field);
    // `maxTags` caps the chips; `creatable: false` means tags cannot be typed in (only removed).
    const maxTags =
      typeof props.maxTags === "number" && props.maxTags > 0 ? props.maxTags : undefined;
    const full = maxTags !== undefined && tags.length >= maxTags;
    const canType = !(readonly && !disabled) && !full && props.creatable !== false;

    return html`
      <div class="form-tags-wrapper">
        <div
          class="tags-container ${this.#host.errorOf(key) ? "invalid" : ""}"
          aria-disabled=${disabled ? "true" : nothing}
          aria-readonly=${readonly ? "true" : nothing}
        >
          ${tags.map(
            (tag, tagIndex) => html`
              <span class="tag-chip">
                <span class="tag-text">${tag}</span>
                ${
                  locked
                    ? nothing
                    : html`<button
                        type="button"
                        class="tag-del-btn"
                        title="Remove tag"
                        aria-label=${`Remove ${tag}`}
                        @click=${() => this.#removeTag(key, tagIndex)}
                      >
                        ✕
                      </button>`
                }
              </span>
            `,
          )}
          ${
            canType
              ? html`<input
                  type="text"
                  class="tag-input"
                  placeholder=${field.placeholder || (props.placeholder as string) || "Add tag + Enter..."}
                  ?disabled=${disabled}
                  @keydown=${(e: KeyboardEvent) => this.#onTagInputKeydown(key, e, maxTags)}
                />`
              : nothing
          }
        </div>
      </div>
    `;
  }

  #onTagInputKeydown = (fieldKey: string, e: KeyboardEvent, maxTags?: number) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      const input = e.target as HTMLInputElement;
      const val = input.value.trim();
      if (val) {
        const value = this.#host.valueOf(fieldKey);
        const current = Array.isArray(value) ? [...(value as unknown[])] : [];
        if (!current.includes(val) && (maxTags === undefined || current.length < maxTags)) {
          current.push(val);
          this.#host.setFieldValue(fieldKey, current);
        }
        input.value = "";
      }
    }
  };

  #removeTag = (fieldKey: string, tagIndex: number) => {
    const value = this.#host.valueOf(fieldKey);
    const current = Array.isArray(value) ? [...(value as unknown[])] : [];
    current.splice(tagIndex, 1);
    this.#host.setFieldValue(fieldKey, current);
  };

  #renderSliderWidget(field: StructFormField, valStr: string, props: Record<string, unknown>) {
    const { locked, readonly } = editState(field);
    const min = typeof props.min === "number" ? props.min : 0;
    const max = typeof props.max === "number" ? props.max : 100;
    const step = typeof props.step === "number" ? props.step : 1;
    const currentValue = valStr || String(min);
    return html`<ui-slider
      data-key=${fieldId(field)}
      label=${field.label || field.key}
      min=${min}
      max=${max}
      step=${step}
      value=${live(currentValue)}
      ?disabled=${locked}
      ?show-value=${Boolean(props.showValue)}
      aria-readonly=${readonly ? "true" : nothing}
    ></ui-slider>`;
  }

  #renderNumberWidget(field: StructFormField, valStr: string, props: Record<string, unknown>) {
    const currentValue = valStr !== "" ? valStr : nothing;
    const { locked, readonly } = editState(field);
    return html`<ui-number-input
      data-key=${fieldId(field)}
      label=${field.label || field.key}
      min=${attrIfDefined(props.min)}
      max=${attrIfDefined(props.max)}
      step=${attrIfDefined(props.step)}
      value=${live(currentValue)}
      ?invalid=${Boolean(this.#host.errorOf(fieldId(field)))}
      ?disabled=${locked}
      aria-readonly=${readonly ? "true" : nothing}
      ?required=${Boolean(field.required)}
    ></ui-number-input>`;
  }

  #renderSwitchWidget(field: StructFormField, value: unknown, _props: Record<string, unknown>) {
    const { locked, readonly } = editState(field);
    return html`<ui-switch
      data-key=${fieldId(field)}
      ?checked=${Boolean(value)}
      ?disabled=${locked}
      ?readonly=${readonly}
      aria-readonly=${readonly ? "true" : nothing}
      >${field.label || field.key}</ui-switch
    >`;
  }

  #renderComboboxWidget(
    field: StructFormField,
    value: unknown,
    props: Record<string, unknown>,
    forceMultiple = false,
  ) {
    const key = fieldId(field);
    const cached = this.#ds.get(key);
    const options = resolveFieldOptions(field, props, this.#ds.get(fieldId(field))?.items);
    const virtualConfig = virtualOf(field, props);
    const isRemote = Boolean(field.dataSource || props.remote);
    const isLoading = Boolean(cached?.loading || props.loading);
    const totalCount = cached?.total ?? (props.total as number | undefined);
    const { locked, readonly } = editState(field);
    const multiple = forceMultiple || Boolean(props.multiple);

    return html`<ui-combobox
      data-key=${key}
      label=${field.label || key}
      .value=${multiple ? (Array.isArray(value) ? value : []) : (value ?? "")}
      .options=${options}
      .placeholder=${field.placeholder || (props.placeholder as string) || "Select or search..."}
      .virtual=${virtualConfig}
      ?remote=${isRemote}
      ?loading=${isLoading}
      .total=${totalCount}
      .page=${cached?.page || 1}
      ?disabled=${locked}
      aria-readonly=${readonly ? "true" : nothing}
      ?required=${Boolean(field.required)}
      ?invalid=${Boolean(this.#host.errorOf(key))}
      ?multiple=${multiple}
      searchable=${props.searchable === false ? "false" : nothing}
      ?creatable=${Boolean(props.creatable || (field as any).descriptor?.metadata?.creatable)}
      @ui-change=${(e: UIComboboxChangeEvent) => {
        e.stopPropagation();
        this.#host.setFieldValue(key, e.detail.value);
      }}
      @ui-page-request=${(e: UIComboboxPageRequestEvent) => this.#ds.getPage(key, field, e.detail)}
    ></ui-combobox>`;
  }

  #renderSelectWidget(field: StructFormField, valStr: string, props: Record<string, unknown>) {
    const key = fieldId(field);
    const cached = this.#ds.get(key);
    const options = resolveFieldOptions(field, props, this.#ds.get(fieldId(field))?.items);
    const { locked, readonly } = editState(field);

    return html`<ui-select
      data-key=${key}
      label=${field.label || key}
      value=${live(valStr)}
      placeholder=${field.placeholder ?? (typeof props.placeholder === "string" ? props.placeholder : nothing)}
      .options=${options}
      ?invalid=${Boolean(this.#host.errorOf(key))}
      ?disabled=${locked || Boolean(cached?.loading)}
      aria-readonly=${readonly ? "true" : nothing}
      ?loading=${Boolean(cached?.loading || props.loading)}
      ?required=${Boolean(field.required)}
    >
      ${options.map(
        (option) =>
          html`<option value=${String(option.value)}>
            ${option.label ?? option.value}
          </option>`,
      )}
    </ui-select>`;
  }

  #renderTextareaWidget(
    field: StructFormField,
    valStr: string,
    props: Record<string, unknown>,
    code = false,
  ) {
    const isInvalid = Boolean(this.#host.errorOf(fieldId(field)));
    const placeholder = field.placeholder || (props.placeholder as string) || "";
    const rows = Number(props.rows) > 0 ? Number(props.rows) : code ? 8 : 3;
    return html`<textarea
      class="form-textarea ${code ? "form-code" : ""} ${isInvalid ? "invalid" : ""}"
      data-key=${fieldId(field)}
      rows=${rows}
      cols=${Number(props.cols) > 0 ? Number(props.cols) : nothing}
      spellcheck=${code ? "false" : nothing}
      data-language=${code && typeof props.language === "string" ? props.language : nothing}
      placeholder=${placeholder}
      aria-label=${field.label || field.key}
      ?disabled=${editState(field).disabled}
      ?readonly=${editState(field).readonly}
      ?required=${Boolean(field.required)}
      aria-invalid=${isInvalid ? "true" : nothing}
      .value=${live(valStr)}
      @input=${(e: Event) => this.#host.setFieldValue(fieldId(field), (e.target as HTMLTextAreaElement).value)}
    ></textarea>`;
  }

  #renderInputWidget(
    field: StructFormField,
    valStr: string,
    props: Record<string, unknown>,
    widget = "text",
  ) {
    const { disabled, readonly } = editState(field);
    const type = inputType(field, widget);
    // a colour picker has no readonly mode: it is disabled instead
    const noReadonly = type === "color";
    return html`<ui-input
      data-key=${fieldId(field)}
      label=${field.label || field.key}
      value=${live(valStr)}
      placeholder=${field.placeholder || (props.placeholder as string) || ""}
      type=${type}
      ?invalid=${Boolean(this.#host.errorOf(fieldId(field)))}
      ?disabled=${disabled || (noReadonly && readonly)}
      ?readonly=${readonly && !noReadonly}
      aria-readonly=${readonly && noReadonly ? "true" : nothing}
      ?required=${Boolean(field.required)}
    ></ui-input>`;
  }

  #renderCheckboxWidget(field: StructFormField, value: unknown) {
    const key = fieldId(field);
    const { locked, readonly } = editState(field);
    const invalid = Boolean(this.#host.errorOf(key));
    return html`<label class="form-check">
      <input
        type="checkbox"
        data-key=${key}
        .checked=${Boolean(value)}
        ?disabled=${locked}
        ?required=${Boolean(field.required)}
        aria-readonly=${readonly ? "true" : nothing}
        aria-invalid=${invalid ? "true" : nothing}
        @change=${(e: Event) => this.#host.setFieldValue(key, (e.target as HTMLInputElement).checked)}
      />
      <span class="form-check-label"
        >${field.label || field.key}${field.required ? html`<span class="required-star" aria-hidden="true"> *</span>` : nothing}</span
      >
    </label>`;
  }

  #renderRadioWidget(field: StructFormField, value: unknown, props: Record<string, unknown>) {
    const key = fieldId(field);
    const { locked, readonly } = editState(field);
    const invalid = Boolean(this.#host.errorOf(key));
    const options = resolveFieldOptions(field, props, this.#ds.get(fieldId(field))?.items);
    return html`<fieldset
      class="form-radio-group ${props.orientation === "horizontal" ? "horizontal" : ""} ${invalid ? "invalid" : ""}"
      role="radiogroup"
      data-key=${key}
      aria-label=${field.label || field.key}
      aria-required=${field.required ? "true" : nothing}
      aria-readonly=${readonly ? "true" : nothing}
      aria-invalid=${invalid ? "true" : nothing}
      ?disabled=${locked}
    >
      ${options.map(
        (option) =>
          html`<label class="form-radio">
            <input
              type="radio"
              name=${key}
              value=${String(option.value)}
              .checked=${value !== undefined && value !== null && String(value) === String(option.value)}
              @change=${() => this.#host.setFieldValue(key, option.value)}
            />
            <span>${option.label ?? option.value}</span>
          </label>`,
      )}
    </fieldset>`;
  }

  #renderFileWidget(field: StructFormField, value: unknown, props: Record<string, unknown>) {
    const key = fieldId(field);
    const { locked, readonly } = editState(field);
    const has = typeof value === "string" && value !== "";
    const name =
      this.#fileNames.get(key) ??
      (has ? (/^data:([^;,]+)/.exec(value as string)?.[1] ?? "file") : "");
    return html`<div class="form-file">
      <input
        type="file"
        data-key=${key}
        accept=${typeof props.accept === "string" ? props.accept : nothing}
        ?disabled=${locked}
        ?required=${Boolean(field.required) && !has}
        aria-readonly=${readonly ? "true" : nothing}
        aria-invalid=${this.#host.errorOf(key) ? "true" : nothing}
        @change=${(e: Event) => this.#onFileChosen(key, e.target as HTMLInputElement)}
      />
      ${
        has
          ? html`<span class="form-file-name">${name}</span> ${
              locked
                ? nothing
                : html`<button
                      type="button"
                      class="form-file-clear"
                      @click=${(e: Event) => {
                        const input = (e.target as HTMLElement)
                          .closest(".form-file")
                          ?.querySelector("input");
                        if (input) input.value = "";
                        this.#fileNames.delete(key);
                        this.#host.setFieldValue(key, undefined);
                      }}
                    >
                      Clear
                    </button>`
            }`
          : nothing
      }
    </div>`;
  }

  /** Display names of the files chosen in this session (a data URL does not carry one). */
  #fileNames = new Map<string, string>();

  #onFileChosen(key: string, input: HTMLInputElement): void {
    const file = input.files?.[0];
    if (!file) {
      this.#fileNames.delete(key);
      this.#host.setFieldValue(key, undefined);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      this.#fileNames.set(key, file.name);
      this.#host.setFieldValue(key, String(reader.result));
    };
    reader.readAsDataURL(file);
  }

  render(field: StructFormField, value: unknown): TemplateResult | typeof nothing {
    const widget = widgetKind(field);
    const props = (field.widgetProps || {}) as Record<string, unknown>;

    const customComp = this.#custom.resolve(field);
    if (customComp !== undefined) {
      return this.#custom.render(customComp, field, value, props);
    }

    if (widget === "custom" && props.default && typeof props.default === "object") {
      const fallback = props.default as {
        kind?: string;
        props?: Record<string, unknown>;
      };
      if (typeof fallback.kind === "string" && fallback.kind !== "custom") {
        return this.render(
          {
            ...field,
            widget: fallback.kind as StructFormField["widget"],
            widgetProps: { ...fallback.props },
          },
          value,
        );
      }
    }

    const valStr =
      typeof value === "string"
        ? value
        : typeof value === "number" || typeof value === "boolean"
          ? String(value)
          : "";

    switch (widget) {
      case "slider":
      case "range":
        return this.#renderSliderWidget(field, valStr, props);
      case "number":
      case "stepper":
        return this.#renderNumberWidget(field, valStr, props);
      case "switch":
        return this.#renderSwitchWidget(field, value, props);
      case "checkbox":
        return this.#renderCheckboxWidget(field, value);
      case "radio":
        return this.#renderRadioWidget(field, value, props);
      case "combobox":
        return this.#renderComboboxWidget(field, value, props);
      case "multiselect":
        return this.#renderComboboxWidget(field, value, props, true);
      case "select":
        return this.#renderSelectWidget(field, valStr, props);
      case "list":
      case "cards":
      case "tabs":
        return this.#collections.renderList(field, value, props, widget);
      case "tags":
        return this.#renderTagsWidget(field, value);
      case "keyvalue":
        return this.#records.renderRecord(field, value, props);
      case "textarea":
        return this.#renderTextareaWidget(field, valStr, props);
      case "code":
        return this.#renderTextareaWidget(field, valStr, props, true);
      case "file":
        return this.#renderFileWidget(field, value, props);
      case "date":
        return this.#renderInputWidget(field, toDateInput(value, false), props, widget);
      case "datetime":
        return this.#renderInputWidget(field, toDateInput(value, true), props, widget);
      default:
        // text, password, color, and anything unknown (a `custom` widget without children)
        return this.#renderInputWidget(field, valStr, props, widget);
    }
  }
}
