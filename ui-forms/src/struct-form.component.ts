import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { UIElement, adoptLightStyles, bool } from "@collidor/ui";
import {
  HeadlessFormController,
  flattenFieldNodes,
  getAt,
  setAt,
  formatPath,
  parsePath,
  type FormSession,
} from "@collidor/struct/form";
import { fieldId, fieldsToSource, toFormSource, type StructFormField } from "./sources.ts";
import {
  FORM_EVENTS,
  STRUCT_FORM_TAG,
  type StructFormChangeEventDetail,
  type StructFormSubmitEventDetail,
  type UIStructFormEventMap,
} from "./events.ts";
import type { StructFormComponents } from "./components.ts";
import { containsStepsLayout, sameValue } from "./form-helpers.ts";
import { toModel } from "./field-helpers.ts";
import { CollectionWidgets } from "./collection-widgets.ts";
import { CustomWidgets } from "./custom-widget.ts";
import { DataSourceController } from "./data-sources.ts";
import { ErrorPlacement } from "./error-placement.ts";
import { FieldWidgets } from "./field-widgets.ts";
import type { StructFormHost } from "./host.ts";
import { LightSlots } from "./light-slots.ts";
import { RecordsEditor } from "./records-editor.ts";
import { RowDialog } from "./row-dialog.ts";
import { STRUCT_FORM_LIGHT_STYLES } from "./styles.ts";
import { TreeRenderer } from "./tree-renderer.ts";
import { UiNodes } from "./ui-nodes.ts";

export type {
  StructFormComponent,
  StructFormComponentContext,
  StructFormComponents,
} from "./components.ts";

export type { StructFormWidgetType, StructFormField } from "./sources.ts";
export type { StructFormChangeEventDetail, StructFormSubmitEventDetail };

export class UIStructForm<TValues = Record<string, unknown>> extends UIElement<
  UIStructFormEventMap<TValues>
> {
  static override properties: PropertyDeclarations = {
    submitLabel: { type: String, attribute: "submit-label", reflect: true },
    bordered: bool(),
    dense: bool(),
    loading: bool(),
    layout: { type: String, reflect: true },
    baseUrl: { type: String, attribute: "base-url" },
    fetchInterceptor: { attribute: false },
    dataProviders: { attribute: false },
    controller: { attribute: false },
    fields: { attribute: false },
    values: { attribute: false },
    schema: { attribute: false },
    ariaLabel: { type: String, attribute: "aria-label" },
    components: { attribute: false },
  };

  protected override createRenderRoot(): HTMLElement {
    return this;
  }

  submitLabel = "Submit";
  bordered = false;
  dense = false;
  loading = false;
  layout: "stacked" | "grid" = "stacked";
  ariaLabel = "";
  components?: StructFormComponents;

  get isFetching(): boolean {
    return this.loading || this.#ds.isFetching;
  }
  baseUrl?: string;
  fetchInterceptor?: (
    url: string,
    init: RequestInit,
  ) => Promise<Response | RequestInit | void> | Response | RequestInit | void;
  dataProviders?: Record<
    string,
    (
      params: Record<string, unknown>,
    ) => Promise<{ items: unknown[]; total?: number; nextCursor?: string }>
  >;

  /** Fields currently in the tree, for data sources and the signature check in willUpdate. */
  #fields: StructFormField[] = [];
  #schema: unknown = null;
  #controller: FormSession<any> | null = null;
  /** The controller this element created itself (not one handed in with `.controller`). */
  #owned: HeadlessFormController<any> | null = null;
  #unwatch: (() => void) | null = null;
  #unlisten: (() => void) | null = null;
  /** Values assigned before there was a schema to hold them. */
  #pendingValues: Record<string, unknown> = {};
  #pendingErrors: Record<string, string> | null = null;

  // --- composition ---------------------------------------------------------------------------
  // The element binds a controller and owns the public API. Everything else is composed from
  // focused parts that reach the form only through `#host`; fields are initialised in order.

  /** What the composed parts may use of this form. */
  #host: StructFormHost = this.#makeHost();
  #slots = new LightSlots(this, () => this.requestUpdate());
  /** Where this render put error text; what no field shows goes in the form-level summary. */
  #placement = new ErrorPlacement();
  #ds = new DataSourceController(this.#host);
  #rowDialog = new RowDialog(this.#host);
  #records = new RecordsEditor(this.#host, this.#placement);
  #collections = new CollectionWidgets(this.#host, this.#ds, this.#rowDialog, this.#records);
  #custom = new CustomWidgets(this.#host, this.#ds);
  #widgets = new FieldWidgets(this.#host, this.#ds, this.#collections, this.#records, this.#custom);
  #renderer = new TreeRenderer({
    host: this.#host,
    ds: this.#ds,
    placement: this.#placement,
    widgets: this.#widgets,
    collections: this.#collections,
    custom: this.#custom,
    ui: new UiNodes(this.#host, this.#slots),
  });

  #makeHost(): StructFormHost {
    // eslint-disable-next-line typescript/no-this-alias -- the getters below rebind `this`
    const el = this;
    return {
      element: el as UIStructForm<any>,
      get session() {
        return el.#controller;
      },
      get fields() {
        return el.#fields;
      },
      valueOf: (path) => el.#valueOf(path),
      errorOf: (path) => el.#errorOf(path),
      setFieldValue: (key, value) => el.setFieldValue(key, value),
      scopeFor: (field) => el.#scopeFor(field),
      absolute: (path) => el.#absolute(path),
      syncFields: () => el.#syncFields(),
      requestUpdate: () => el.requestUpdate(),
      emit: (name, detail) => el.emit(name as never, detail as never),
      quietly: (fn) => {
        el.#quiet = true;
        try {
          fn();
        } finally {
          el.#quiet = false;
        }
      },
    };
  }

  override connectedCallback(): void {
    adoptLightStyles(this, "ui-struct-form", STRUCT_FORM_LIGHT_STYLES);
    this.#slots.capture();
    if (this.#controller && !this.#unwatch) {
      this.#bind(this.#controller);
    }
    super.connectedCallback();
    this.#ds.init();
    this.#slots.observe();
  }

  override disconnectedCallback(): void {
    this.#slots.disconnect();
    this.#unwatch?.();
    this.#unwatch = null;
    this.#unlisten?.();
    this.#unlisten = null;
    super.disconnectedCallback();
    this.#ds.abortAll();
  }

  get errors(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [path, messages] of Object.entries(this.#controller?.getErrors() ?? {})) {
      if (messages[0] !== undefined) out[path] = messages[0];
    }
    return out;
  }

  set errors(errs: Record<string, string>) {
    if (this.#controller) {
      this.#controller.setErrors(
        Object.fromEntries(Object.entries(errs ?? {}).map(([k, v]) => [k, [v]])),
      );
    } else {
      this.#pendingErrors = errs ? { ...errs } : null;
    }
    this.requestUpdate("errors", null);
  }

  get fields(): StructFormField[] {
    return this.#fields;
  }

  set fields(f: StructFormField[]) {
    this.#schema = null;
    this.#useSource(fieldsToSource(Array.isArray(f) ? f : []));
    this.requestUpdate("fields", null);
  }

  get values(): TValues {
    return (
      this.#controller ? this.#controller.getValues() : { ...this.#pendingValues }
    ) as TValues;
  }

  set values(v: Partial<TValues>) {
    const next = typeof v === "object" && v !== null ? { ...(v as Record<string, unknown>) } : {};
    this.#pendingValues = next;
    if (this.#owned) this.#owned.reset(this.#withDefaults(this.#owned.source, next));
    this.#syncFields(true);
    this.requestUpdate("values", null);
  }

  get schema(): unknown {
    return this.#schema;
  }

  set schema(s: unknown) {
    this.#schema = s;
    const source = toFormSource(s);
    if (source) this.#useSource(source);
    this.requestUpdate("schema", null);
  }

  /**
   * A controller to render, instead of building one from `.schema`. Row dialogs use this to
   * edit a draft; pass a ScopedFormController (or any FormSession) to drive the form yourself.
   */
  get controller(): FormSession<any> | null {
    return this.#controller;
  }

  set controller(c: FormSession<any> | null) {
    this.#owned = null;
    if (c && this.#pendingErrors) {
      c.setErrors(
        Object.fromEntries(Object.entries(this.#pendingErrors).map(([k, v]) => [k, [v]])),
      );
      this.#pendingErrors = null;
    }
    this.#collections.clearCache();
    this.#bind(c);
    this.#syncFields(true);
    this.requestUpdate("controller", null);
  }

  /** Builds this element's own controller for a source, keeping the values assigned so far. */
  #useSource(source: import("@collidor/struct/form").FormSource): void {
    const values = this.#owned ? this.#owned.getValues() : this.#pendingValues;
    const controller = new HeadlessFormController<any>(source, {
      initialValues: this.#withDefaults(source, values),
      validateOnChange: false,
      onChange: (all, path) => this.#onControllerChange(all, path),
      onStepError: (_container, stepKey, errors) =>
        this.emit(FORM_EVENTS.STEP_ERROR, { stepKey, errors }),
    });
    if (this.#pendingErrors) {
      controller.setErrors(
        Object.fromEntries(Object.entries(this.#pendingErrors).map(([k, v]) => [k, [v]])),
      );
      this.#pendingErrors = null;
    }
    this.#owned = controller;
    this.#collections.clearCache();
    this.#bind(controller);
    this.#syncFields(true);
  }

  #bind(controller: FormSession<any> | null): void {
    this.#unwatch?.();
    this.#unlisten?.();
    this.#controller = controller;
    this.#unwatch = controller ? controller.watch(() => this.requestUpdate()) : null;
    // A field that depends on another reloads when that one changes. This must hold for a
    // controller handed in from outside too (a row dialog's draft), so it is not left to onChange.
    this.#unlisten = controller
      ? controller.onValueChange((path) => {
          if (!this.#quiet) this.#ds.handleDependencies(path);
        })
      : null;
  }

  /** Fills in declared defaults for fields that have no value yet. Only fields outside lists. */
  #withDefaults(
    source: import("@collidor/struct/form").FormSource,
    values: Record<string, unknown>,
  ): Record<string, unknown> {
    let out = values;
    try {
      for (const field of flattenFieldNodes(source.toFormTree(values).nodes)) {
        if (field.defaultValue === undefined || field.path.includes("[")) continue;
        if (getAt(out, field.path) === undefined) out = setAt(out, field.path, field.defaultValue);
      }
    } catch (err) {
      console.error("Error applying field defaults:", err);
    }
    return out;
  }

  /** The fields in the current tree. The tree changes with the values (a `when`), so check it. */
  #fieldSignature = "";

  /** The tree whose fields were last compared, so an unchanged tree is not walked again. */
  #syncedTree: { nodes: any[] } | null = null;

  #syncFields(force = false): void {
    const tree = this.#tree();
    if (!force && tree !== null && tree === this.#syncedTree) return;
    this.#syncedTree = tree;
    const fields = tree ? (flattenFieldNodes(tree.nodes) as unknown as StructFormField[]) : [];
    const signature = fields.map(fieldId).join("|");
    if (!force && signature === this.#fieldSignature) return;
    this.#fieldSignature = signature;
    this.#fields = fields;
    this.#ds.init();
  }

  /** The tree for the current values, so one keystroke builds it once, not once per reader. */
  #cachedTree: { nodes: any[] } | null = null;

  /**
   * What `#cachedTree` was built from. A write replaces the controller's root values, so while
   * both are unchanged the tree is still current and the update a write schedules can reuse it
   * instead of building the same tree again. (A session that returns a new root on every read
   * never matches, and simply rebuilds.)
   */
  #treeSource: { controller: FormSession<any>; root: unknown } | null = null;

  #isTreeCurrent(): boolean {
    const source = this.#treeSource;
    return (
      this.#cachedTree !== null &&
      source !== null &&
      source.controller === this.#controller &&
      source.root === this.#controller?.readRoot()
    );
  }

  /** Builds the tree and remembers what it was built from. */
  #cacheTree(): void {
    this.#cachedTree = this.#buildTree();
    this.#treeSource = this.#controller
      ? { controller: this.#controller, root: this.#controller.readRoot() }
      : null;
  }

  #tree(): { nodes: any[] } | null {
    if (!this.#isTreeCurrent()) this.#cacheTree();
    return this.#cachedTree;
  }

  #buildTree(): { nodes: any[] } | null {
    if (!this.#controller) return null;
    try {
      return this.#controller.getTree();
    } catch (err) {
      console.error("Error generating form tree in UIStructForm:", err);
      return null;
    }
  }

  #onControllerChange(all: Record<string, unknown>, path: string): void {
    if (this.#quiet) return;
    // Writing a whole row (`items[0]`, as a committed dialog does) changes the list it is in.
    const key = path.replace(/\[\d+\]$/, "");
    const detail: StructFormChangeEventDetail<TValues> = {
      values: { ...all } as TValues,
      fieldKey: key,
      fieldValue: getAt(all, key),
    };
    this.emit(FORM_EVENTS.CHANGE, detail);
  }

  /** While true, controller writes are bookkeeping (resetting a dependent field), not user edits. */
  #quiet = false;

  #valueOf(path: string): unknown {
    return this.#controller?.getValue(path);
  }

  #errorOf(path: string): string | undefined {
    return this.#controller?.getFieldError(path);
  }

  public getFieldValue<K extends keyof TValues & string>(key: K): TValues[K];
  public getFieldValue(key: string): unknown;
  public getFieldValue(key: string): unknown {
    return this.#valueOf(key);
  }

  public setFieldValue<K extends keyof TValues & string>(key: K, value: TValues[K]): void;
  public setFieldValue(key: string, value: unknown): void;
  public setFieldValue(key: string, value: unknown): void {
    if (!this.#controller) {
      this.#pendingValues = setAt(this.#pendingValues, key, value);
      return;
    }
    // Writing what is already there changes nothing, so it must not look like a change: no
    // `ui-form-change`, and no refetch of the fields that depend on this one. (A widget reports
    // the same value more than once: on input, then again on blur.)
    if (sameValue(this.#valueOf(key), value)) return;
    this.#controller.setValue(key, value);
    this.#syncFields();
  }

  /** Scope of the object that holds `field`, so sibling and `$root`/`$parent` references resolve. */
  #scopeFor(field?: { key: string; path?: string }) {
    const own = field ? parsePath(fieldId(field)).slice(0, -1) : [];
    return this.#controller!.scope(formatPath(own));
  }

  /** Path from the outermost form of a path inside this one. */
  #absolute(path: string): string {
    return formatPath([...(this.#controller?.base ?? []), ...parsePath(path)]);
  }

  /** The container id a caller means: an id, or a key or path of a steps container. */
  #containerId(key?: string): string | undefined {
    if (key === undefined || !this.#controller) return key;
    const walk = (nodes: any[]): string | undefined => {
      for (const node of nodes) {
        if (node.kind === "layout") {
          if (node.id === key || node.path === key || node.key === key) return node.id;
          const inner = walk(node.children ?? []);
          if (inner) return inner;
        }
      }
      return undefined;
    };
    return walk(this.#tree()?.nodes ?? []) ?? key;
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    this.#syncFields();
  }

  public validate(): boolean {
    const ok = this.#controller ? this.#controller.validate() : true;
    this.requestUpdate();
    return ok;
  }

  public validateStep(stepIndexOrNode: any, containerKey?: string): boolean {
    if (!this.#controller) return true;
    const id = this.#containerId(containerKey);
    let index = stepIndexOrNode;
    if (typeof stepIndexOrNode === "object" && stepIndexOrNode) {
      const container = id ? this.#controller.findContainer(id) : undefined;
      index = container
        ? container.children.findIndex(
            (c: any) => c === stepIndexOrNode || c.id === stepIndexOrNode.id,
          )
        : -1;
      if (index < 0) return true;
    }
    return this.#controller.validateStep(index, id);
  }

  #focusFirstInvalid(): void {
    const formEl = this.querySelector(":scope > form.struct-form-root");
    if (!formEl) return;
    const invalid = formEl.querySelector<HTMLElement>('[aria-invalid="true"], [invalid], .invalid');
    if (!invalid) {
      // nothing on screen to blame: the summary of unplaced errors is where the user is sent
      formEl.querySelector<HTMLElement>(".form-error-summary")?.focus();
      return;
    }
    const focusTarget = invalid.matches(".tags-container")
      ? invalid.querySelector<HTMLElement>("input")
      : invalid;
    focusTarget?.focus();
  }

  public submit(): boolean {
    const isValid = this.validate();
    if (!isValid) {
      this.#focusFirstInvalid();
      // the controls and the summary only show their errors after the next render
      void this.updateComplete.then(() => this.#focusFirstInvalid());
      this.emit(FORM_EVENTS.INVALID, {
        errors: this.errors,
        values: this.values,
      });
      return false;
    }
    // Hand over what the schema makes of the values (defaults applied, inactive fields dropped).
    const raw = this.values;
    const parsed = this.#controller?.source.safeParse(this.#controller.readRoot());
    const detail: StructFormSubmitEventDetail<TValues> = {
      values: (this.#controller?.base.length === 0 && parsed?.success
        ? parsed.data
        : raw) as TValues,
    };
    this.emit(FORM_EVENTS.SUBMIT, detail);
    return true;
  }

  /**
   * Enter in a text field submits, as in a native form. The real `<input>` sits in the shadow
   * root of `<ui-input>`, so the browser's implicit submission never sees it. Selects and
   * comboboxes keep Enter for choosing an option, and the tag editor handles its own.
   */
  #onKeydown = (event: KeyboardEvent): void => {
    if (event.key !== "Enter" || event.shiftKey || event.isComposing || event.defaultPrevented)
      return;
    const target = event
      .composedPath()
      .find(
        (node): node is HTMLElement => node instanceof HTMLElement && node.hasAttribute("data-key"),
      );
    const tag = target?.tagName.toLowerCase();
    if (tag !== "ui-input" && tag !== "ui-number-input") return;
    event.preventDefault();
    this.submit();
  };

  #onSubmit = (event: Event): void => {
    event.preventDefault();
    this.submit();
  };

  #onWidgetEvent = (event: Event): void => {
    const path = event.composedPath();
    const widget = path.find(
      (node): node is HTMLElement => node instanceof HTMLElement && node.hasAttribute("data-key"),
    );
    if (!widget) return;
    const key = widget.getAttribute("data-key");
    if (!key) return;

    const detail = (event as CustomEvent<{ value?: unknown; checked?: boolean }>).detail;
    const tag = widget.tagName.toLowerCase();
    const withValue = widget as HTMLElement & {
      value?: unknown;
      checked?: boolean;
    };
    let value: unknown;
    if (tag === "ui-switch") {
      if (detail && typeof detail === "object" && "checked" in detail) value = detail.checked;
      else value = withValue.checked ?? widget.hasAttribute("checked");
    } else if (detail && typeof detail === "object" && "value" in detail) {
      value = detail.value;
    } else if ("value" in withValue && withValue.value !== undefined) {
      value = withValue.value;
    } else {
      value = widget.getAttribute("value");
    }
    this.setFieldValue(
      key,
      toModel(
        this.#fields.find((f) => fieldId(f) === key),
        value,
      ),
    );
  };

  // --- row dialog --------------------------------------------------------------------------

  protected override render(): unknown {
    const layout = this.layout || "stacked";
    const tree = this.#tree();
    const hasSteps = tree ? containsStepsLayout(tree.nodes) : false;

    this.#placement.reset();
    // rendered first: it is what records which errors found a place
    const body = tree ? this.#renderer.renderChildren(tree.nodes) : nothing;
    const unplaced = this.#placement.unplaced(this.#controller);

    return html`
      <form
        novalidate
        class="struct-form-root ${this.bordered ? "bordered" : ""} ${this.dense ? "dense" : ""} ${this.isFetching ? "fetching" : ""}"
        aria-label=${this.ariaLabel || nothing}
        aria-busy=${this.isFetching ? "true" : nothing}
        @submit=${this.#onSubmit}
        @keydown=${this.#onKeydown}
        @ui-input=${this.#onWidgetEvent}
        @ui-change=${this.#onWidgetEvent}
      >
        ${
          this.isFetching
            ? html`<div
                class="form-loader-bar"
                role="progressbar"
                aria-label="Loading form data"
              >
                <div class="form-loader-bar-indicator"></div>
              </div>`
            : nothing
        }
        ${this.#slots.get("header").length > 0 ? this.#slots.get("header") : nothing}
        ${
          unplaced.length > 0
            ? html`<ui-alert
                variant="danger"
                role="alert"
                tabindex="-1"
                title="Please correct the form"
                class="form-error-summary"
              >
                <ul class="step-error-list">
                  ${unplaced.map((message) => html`<li>${message}</li>`)}
                </ul>
              </ui-alert>`
            : nothing
        }
        <div class="form-fields-container layout-${layout}">${body}</div>
        ${
          !hasSteps && (this.submitLabel || this.#slots.get("actions").length > 0)
            ? html`
                <div class="form-actions">
                  ${
                    this.#slots.get("actions").length > 0
                      ? this.#slots.get("actions")
                      : html`
                          <ui-button
                            type="submit"
                            variant="primary"
                            size="md"
                            class="btn-submit"
                            >${this.submitLabel}</ui-button
                          >
                        `
                  }
                </div>
              `
            : nothing
        }
      </form>
      ${this.#rowDialog.render()}
    `;
  }
}

if (!customElements.get(STRUCT_FORM_TAG)) {
  customElements.define(STRUCT_FORM_TAG, UIStructForm);
}
