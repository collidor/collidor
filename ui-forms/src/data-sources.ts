import { formatPath, getAt, type PathScope } from "@collidor/struct/form";
import { FORM_EVENTS } from "./events.ts";
import type { StructFormHost } from "./host.ts";
import { fieldId, type StructFormField } from "./sources.ts";

/** What a field's data source holds right now. */
export interface DataSourceEntry {
  items: unknown[];
  total?: number;
  nextCursor?: string;
  loading?: boolean;
  page?: number;
}

/**
 * Fetching for fields with a `dataSource`: a provider function or an HTTP endpoint, cached per
 * field, cancelled when superseded, and re-run when a field it `dependsOn` changes.
 */
export class DataSourceController {
  #host: StructFormHost;
  #cache = new Map<string, DataSourceEntry>();
  #abortControllers = new Map<string, AbortController>();
  /** Absolute path of a field -> ids of the fields whose data source depends on it. */
  #dependentFields = new Map<string, Set<string>>();

  constructor(host: StructFormHost) {
    this.#host = host;
  }

  get(fieldKey: string): DataSourceEntry | undefined {
    return this.#cache.get(fieldKey);
  }

  /** True while any field is fetching. */
  get isFetching(): boolean {
    for (const entry of this.#cache.values()) {
      if (entry.loading) return true;
    }
    return false;
  }

  /** Cancels every request in flight (the form left the document). */
  abortAll(): void {
    for (const controller of this.#abortControllers.values()) {
      controller.abort();
    }
    this.#abortControllers.clear();
  }

  init(): void {
    this.#dependentFields.clear();
    const fieldsToInspect = this.#host.fields;
    for (const field of fieldsToInspect) {
      if (field.dataSource) {
        const deps: string[] = field.dataSource.dependsOn || [];
        const scope = this.#host.scopeFor(field);
        for (const dep of deps) {
          // `dependsOn` names are relative to the object holding the field, so the same
          // name in two rows or two nested objects refers to different values.
          const target = formatPath(scope.resolve(dep));
          if (!this.#dependentFields.has(target)) {
            this.#dependentFields.set(target, new Set());
          }
          this.#dependentFields.get(target)!.add(fieldId(field));
        }

        // Trigger initial fetch if not cached
        if (!this.#cache.has(fieldId(field))) {
          void this.fetch(fieldId(field), field.dataSource, {
            page: 1,
            append: false,
            field,
          });
        }
      }
    }
  }

  handleDependencies(parentKey: string, visited = new Set<string>()): void {
    const absParent = this.#host.absolute(parentKey);
    if (visited.has(absParent)) return;
    visited.add(absParent);

    const dependents = this.#dependentFields.get(absParent);
    if (!dependents || dependents.size === 0) return;

    for (const depKey of dependents) {
      const depField = this.#host.fields.find((f) => fieldId(f) === depKey);
      if (!depField || !depField.dataSource) continue;

      // Reset dependent value in form values
      if (this.#host.valueOf(depKey) !== undefined) {
        this.#host.quietly(() => this.#host.session?.setValue(depKey, undefined));
      }

      // Invalidate cache
      this.#cache.delete(depKey);

      // Cascading dependency invalidation if another field depends on this one
      this.handleDependencies(depKey, visited);

      // Fresh fetch with new parent values
      void this.fetch(depKey, depField.dataSource, {
        page: 1,
        append: false,
        field: depField,
      });
    }
  }

  #interpolateString(str: string, context: Record<string, any>): string {
    const scope: PathScope = context.scope ?? this.#host.scopeFor();
    return str
      .replace(/\$(values|root|parent|item)((?:\.[a-zA-Z0-9_$-]+|\[\d+\])*)/g, (_, kind, rest) => {
        const ref = kind === "values" ? rest.replace(/^\./, "") : "$" + kind + rest;
        const val = scope.get(ref);
        return val !== undefined && val !== null ? String(val) : "";
      })
      .replace(/\$index/g, scope.index !== undefined ? String(scope.index) : "")
      .replace(/\$search/g, context.search ?? "")
      .replace(/\$page/g, String(context.page ?? 1))
      .replace(/\$pageSize/g, String(context.pageSize ?? 20))
      .replace(/\$cursor/g, context.cursor ?? "");
  }

  #interpolateValue(val: unknown, context: Record<string, any>): unknown {
    if (typeof val === "string") {
      if (val === "$page") return context.page ?? 1;
      if (val === "$pageSize") return context.pageSize ?? 20;
      if (val === "$search") return context.search ?? "";
      if (val === "$cursor") return context.cursor ?? "";
      const whole = /^\$(values|root|parent|item)((?:\.[a-zA-Z0-9_$-]+|\[\d+\])*)$/.exec(val);
      if (whole) {
        const scope: PathScope = context.scope ?? this.#host.scopeFor();
        const ref = whole[1] === "values" ? whole[2].replace(/^\./, "") : "$" + whole[1] + whole[2];
        const direct = scope.get(ref);
        if (direct !== undefined) return direct;
      }
      return this.#interpolateString(val, context);
    }
    if (Array.isArray(val)) {
      return val.map((item) => this.#interpolateValue(item, context));
    }
    if (typeof val === "object" && val !== null) {
      const res: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val)) {
        res[k] = this.#interpolateValue(v, context);
      }
      return res;
    }
    return val;
  }

  async fetch(
    fieldKey: string,
    ds: any,
    options: {
      page?: number;
      search?: string;
      cursor?: string;
      append?: boolean;
      field?: StructFormField;
    } = {},
  ): Promise<void> {
    if (!ds || typeof ds !== "object") return;

    const deps = ds.dependsOn || [];
    const fieldScope = this.#host.scopeFor(
      options.field || this.#host.fields.find((f) => fieldId(f) === fieldKey),
    );
    const hasUnsatisfiedDep = deps.some((depKey: string) => {
      const val = fieldScope.get(depKey);
      return val === undefined || val === null || val === "";
    });

    if (hasUnsatisfiedDep) {
      this.#cache.set(fieldKey, {
        items: [],
        loading: false,
        page: 1,
      });
      this.#host.requestUpdate();
      return;
    }

    const field = options.field || this.#host.fields.find((f) => fieldId(f) === fieldKey);
    const pageSize = field?.pagination?.pageSize || 20;
    const page = options.page ?? 1;
    const search = options.search ?? "";
    const cursor = options.cursor;
    const append = Boolean(options.append);

    const context: Record<string, any> = {
      page,
      pageSize,
      search,
      cursor,
      values: this.#host.session?.getValues() ?? {},
      scope: fieldScope,
    };

    const prevCache = this.#cache.get(fieldKey);
    this.#cache.set(fieldKey, {
      items: prevCache?.items || [],
      total: prevCache?.total,
      loading: true,
      page,
    });
    this.#host.emit(FORM_EVENTS.LOADING, { loading: true, fieldKey });
    this.#host.requestUpdate();

    const prevController = this.#abortControllers.get(fieldKey);
    if (prevController) {
      prevController.abort();
    }
    const controller = new AbortController();
    this.#abortControllers.set(fieldKey, controller);

    try {
      let payload: { items: any[]; total?: number; nextCursor?: string };
      if (ds.type === "provider") {
        payload = await this.#executeProviderFetch(ds, context);
        if (controller.signal.aborted) return;
        if (!this.#host.element.dataProviders?.[ds.key]) {
          this.#cache.set(fieldKey, {
            items: prevCache?.items || [],
            total: prevCache?.total,
            loading: false,
            page,
          });
          this.#host.emit(FORM_EVENTS.LOADING, { loading: false, fieldKey });
          this.#host.requestUpdate();
          return;
        }
      } else {
        const url = this.#buildHttpUrl(ds.url, ds.query, context);
        const responseData = await this.#executeHttpFetch(url, ds, context, controller.signal);
        if (controller.signal.aborted) return;
        payload = this.#extractDataPayload(responseData, ds);
      }

      const widget = field?.collectionView?.mode === "combobox" ? "combobox" : field?.widget;
      const isOptionPicker =
        widget === "combobox" ||
        widget === "select" ||
        widget === "tags" ||
        !widget ||
        widget === "text";

      const mappedItems =
        isOptionPicker && widget !== "table" && widget !== "list"
          ? this.#normalizeOptionPickerItems(payload.items, ds)
          : payload.items;

      const existingItems = (append && this.#cache.get(fieldKey)?.items) || [];
      const combinedItems = append ? [...existingItems, ...mappedItems] : mappedItems;

      this.#cache.set(fieldKey, {
        items: combinedItems,
        total: payload.total,
        nextCursor: payload.nextCursor,
        loading: false,
        page,
      });
      this.#host.emit(FORM_EVENTS.LOADING, { loading: false, fieldKey });
      this.#host.requestUpdate();
    } catch (err: any) {
      if (err?.name === "AbortError" || controller.signal.aborted) {
        return;
      }
      console.error(`Error fetching data source for field "${fieldKey}":`, err);
      const prev = this.#cache.get(fieldKey);
      this.#cache.set(fieldKey, {
        items: prev?.items || [],
        total: prev?.total,
        loading: false,
        page: prev?.page || 1,
      });
      this.#host.emit(FORM_EVENTS.LOADING, { loading: false, fieldKey });
      this.#host.requestUpdate();
    }
  }

  async #executeProviderFetch(
    dataSource: any,
    context: Record<string, any>,
  ): Promise<{ items: any[]; total?: number; nextCursor?: string }> {
    const provider = this.#host.element.dataProviders?.[dataSource.key];
    if (!provider) {
      console.warn(`[UIStructForm] Data provider "${dataSource.key}" not found on form`);
      return { items: [] };
    }

    const params =
      (this.#interpolateValue(dataSource.params || {}, context) as Record<string, unknown>) || {};
    const result = await provider({
      ...params,
      page: context.page,
      pageSize: context.pageSize,
      search: context.search,
      cursor: context.cursor,
    });

    return {
      items: Array.isArray(result?.items) ? result.items : [],
      total: typeof result?.total === "number" ? result.total : undefined,
      nextCursor: result?.nextCursor,
    };
  }

  #buildHttpUrl(rawUrl: string, queryConfig: any, context: Record<string, any>): string {
    let finalUrl = this.#interpolateString(rawUrl || "", context);
    if (
      this.#host.element.baseUrl &&
      !finalUrl.startsWith("http://") &&
      !finalUrl.startsWith("https://")
    ) {
      const base = this.#host.element.baseUrl.endsWith("/")
        ? this.#host.element.baseUrl.slice(0, -1)
        : this.#host.element.baseUrl;
      const path = finalUrl.startsWith("/") ? finalUrl : `/${finalUrl}`;
      finalUrl = `${base}${path}`;
    }

    if (queryConfig) {
      const interpolatedQuery = this.#interpolateValue(queryConfig, context) as Record<string, any>;
      const isAbsolute = finalUrl.startsWith("http://") || finalUrl.startsWith("https://");
      const urlObj = new URL(finalUrl, isAbsolute ? undefined : "http://dummy.local");
      for (const [key, value] of Object.entries(interpolatedQuery)) {
        if (value !== undefined && value !== null && value !== "") {
          urlObj.searchParams.set(key, String(value));
        }
      }
      finalUrl = isAbsolute ? urlObj.toString() : urlObj.pathname + urlObj.search;
    }

    return finalUrl;
  }

  async #executeHttpFetch(
    url: string,
    dataSource: any,
    context: Record<string, any>,
    signal: AbortSignal,
  ): Promise<any> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      ...(this.#interpolateValue(dataSource.headers || {}, context) as Record<string, string>),
    };

    const method = (dataSource.method || "GET").toUpperCase();
    let body: string | undefined = undefined;
    if (method === "POST" && dataSource.body) {
      headers["Content-Type"] = headers["Content-Type"] || "application/json";
      body = JSON.stringify(this.#interpolateValue(dataSource.body, context));
    }

    let fetchInit: RequestInit = {
      method,
      headers,
      signal,
      ...(body ? { body } : {}),
    };

    let response: Response;
    if (this.#host.element.fetchInterceptor) {
      const intercepted = await this.#host.element.fetchInterceptor(url, fetchInit);
      if (
        intercepted instanceof Response ||
        (intercepted && typeof (intercepted as any).json === "function")
      ) {
        response = intercepted as Response;
      } else if (intercepted && typeof intercepted === "object") {
        fetchInit = { ...fetchInit, ...(intercepted as RequestInit) };
        response = await fetch(url, fetchInit);
      } else {
        response = await fetch(url, fetchInit);
      }
    } else {
      response = await fetch(url, fetchInit);
    }

    if (!response.ok) {
      throw new Error(`HTTP error ${response.status}: ${response.statusText}`);
    }

    return response.json();
  }

  #extractDataPayload(
    data: any,
    dataSource: any,
  ): { items: any[]; total?: number; nextCursor?: string } {
    let items: any[] = [];
    let total: number | undefined = undefined;
    let nextCursor: string | undefined = undefined;

    if (dataSource.responseItemsPath) {
      items = (getAt(data, dataSource.responseItemsPath) as any[] | undefined) || [];
    } else if (Array.isArray(data)) {
      items = data;
    } else if (Array.isArray(data?.items)) {
      items = data.items;
    } else if (Array.isArray(data?.data)) {
      items = data.data;
    }

    if (dataSource.responseTotalPath) {
      const totalCount = getAt(data, dataSource.responseTotalPath);
      if (typeof totalCount === "number") total = totalCount;
    } else if (typeof data?.total === "number") {
      total = data.total;
    } else if (typeof data?.count === "number") {
      total = data.count;
    }

    if (dataSource.responseNextCursorPath) {
      nextCursor = getAt(data, dataSource.responseNextCursorPath) as string | undefined;
    } else if (data?.nextCursor) {
      nextCursor = String(data.nextCursor);
    }

    return { items, total, nextCursor };
  }

  #normalizeOptionPickerItems(rawItems: any[], dataSource: any): any[] {
    const valueKey = dataSource.valueKey || "value";
    const labelKey = dataSource.labelKey || "label";
    const descKey = dataSource.descriptionKey || "description";

    return rawItems.map((item: any) => {
      if (typeof item === "string" || typeof item === "number" || typeof item === "boolean") {
        return { value: item, label: String(item) };
      }
      if (item && typeof item === "object") {
        const value =
          item[valueKey] !== undefined
            ? item[valueKey]
            : item.id !== undefined
              ? item.id
              : item.key;
        const label =
          item[labelKey] !== undefined
            ? item[labelKey]
            : item.title !== undefined
              ? item.title
              : item.name !== undefined
                ? item.name
                : String(value);
        const description = item[descKey] !== undefined ? item[descKey] : item.description;
        return {
          value,
          label: String(label ?? value),
          ...(description ? { description: String(description) } : {}),
          ...item,
        };
      }
      return { value: String(item), label: String(item) };
    });
  }

  async getPage(
    fieldKey: string,
    field: StructFormField,
    detail: {
      page?: number;
      search?: string;
      cursor?: string;
      append?: boolean;
    },
  ): Promise<void> {
    if (!field.dataSource) return;
    await this.fetch(fieldKey, field.dataSource, {
      page: detail.page,
      search: detail.search,
      cursor: detail.cursor,
      append: detail.append,
      field,
    });
  }
}
