import "@collidor/ui/tokens.css";
import "../../src/index.ts";
import { s } from "@collidor/struct";
import { f, type FormSession } from "@collidor/struct/form";
import type { UIStructForm } from "../../src/index.ts";

// ---------------------------------------------------------------------------------------------
// Scenarios: real struct schemas, one per behaviour under test.
// ---------------------------------------------------------------------------------------------

const hazard = 'some($root.warehouses, "bins[].hazard", true)';

/** A nested object rendered as a labeled group. */
const nested = f.struct({
  name: s.string().nonempty("Name is required"),
  address: f.struct({
    street: s.string(),
    city: s.string(),
  }),
});

/** A table of struct rows edited through a dialog. */
const table = f.struct({
  items: f.field(
    s.array(
      f.struct({
        sku: s.string().nonempty("SKU is required"),
        qty: s.number(),
      }),
    ),
    { widget: f.table(), label: "Items" },
  ),
});

/** orders[] -> lines[] -> allocations[], each a table whose dialog is opened from the previous one. */
const deep = f.struct({
  orders: f.field(
    s.array(
      f.struct({
        ref: s.string(),
        lines: f.field(
          s.array(
            f.struct({
              sku: s.string(),
              allocations: f.field(
                s.array(
                  f.struct({
                    bin: s.string(),
                    qty: s.number(),
                  }),
                ),
                { widget: f.table(), label: "Allocations" },
              ),
            }),
          ),
          { widget: f.table(), label: "Lines" },
        ),
      }),
    ),
    { widget: f.table(), label: "Orders" },
  ),
});

/** Warehouses -> bins, shipments -> packages, with conditions that read the other list and the row. */
const logistics = f.struct({
  warehouses: f.field(
    s.array(
      f.struct({
        name: s.string(),
        bins: f.field(s.array(s.struct({ code: s.string(), hazard: s.boolean() })), {
          widget: f.table(),
          label: "Bins",
        }),
      }),
    ),
    { widget: f.table(), label: "Warehouses" },
  ),
  shipments: f.field(
    s.array(
      f.struct({
        priority: s.string(),
        // depends on ANOTHER list: any bin of any warehouse flagged hazardous
        certificate: f.when(hazard, { hazmatCert: s.string().nonempty("Certificate is required") }),
        // depends on the row itself
        rush: f.when('priority == "high"', { rushNote: s.string() }),
        packages: f.field(
          s.array(
            f.struct({
              label: s.string(),
              // two levels down: its parent's priority AND the other list
              express: f.when(`$parent.priority == "high" && ${hazard}`, { courier: s.string() }),
            }),
          ),
          { widget: f.table(), label: "Packages" },
        ),
      }),
    ),
    { widget: f.table(), label: "Shipments" },
  ),
});

/** Required fields on the form and in a row dialog. */
const validation = f.struct({
  name: s.string().nonempty("Name is required"),
  email: s.string().nonempty("Email is required"),
  contacts: f.field(
    s.array(
      f.struct({
        who: s.string().nonempty("Who is required"),
        phone: s.string(),
      }),
    ),
    { widget: f.table(), label: "Contacts" },
  ),
});

/** A three-step wizard. */
const wizard = f.struct({
  flow: f.steps({
    account: f.section("Account", { username: s.string().nonempty("Username is required") }),
    profile: f.section("Profile", { bio: s.string() }),
    confirm: f.section("Confirm", { nickname: s.string() }),
  }),
});

/** Two tab containers that use the SAME tab keys. */
const tabs = f.struct({
  left: f.tabs({
    general: f.section("General", { leftGeneral: s.string() }),
    advanced: f.section("Advanced", { leftAdvanced: s.string() }),
  }),
  right: f.tabs({
    general: f.section("General", { rightGeneral: s.string() }),
    advanced: f.section("Advanced", { rightAdvanced: s.string() }),
  }),
});

const cityByCountry = {
  type: "provider" as const,
  key: "cities",
  params: { country: "$values.country" },
  dependsOn: ["country"],
};

/** Same field names in two nested objects, and in table rows: their data sources must not mix. */
const datasource = f.struct({
  shipFrom: f.struct({
    country: s.string(),
    city: f.field(s.string(), { widget: f.combobox(), dataSource: cityByCountry }),
  }),
  shipTo: f.struct({
    country: s.string(),
    city: f.field(s.string(), { widget: f.combobox(), dataSource: cityByCountry }),
  }),
});

const datasourceRows = f.struct({
  stops: f.field(
    s.array(
      f.struct({
        country: s.string(),
        city: f.field(s.string(), { widget: f.combobox(), dataSource: cityByCountry }),
      }),
    ),
    { widget: f.table(), label: "Stops" },
  ),
});

/**
 * Field settings that follow the values: `mode` drives disabled / readonly / hidden / required,
 * `country` drives the choices of `city` (combobox) and `shipping` (select), and `total` is
 * derived from `qty * price`. Everything is optional, so a refused submit is always a setting at work.
 */
const reactive = f.struct({
  mode: f.field(s.string().optional(), { label: "Mode" }),
  note: f.field(s.string().optional(), { label: "Note", disabledWhen: 'mode == "locked"' }),
  memo: f.field(s.string().optional(), {
    label: "Memo",
    widget: f.textarea(),
    readonlyWhen: 'mode == "review"',
  }),
  secret: f.field(s.string().optional(), { label: "Secret", hiddenWhen: 'mode == "hide"' }),
  vat: f.field(s.string().optional(), {
    label: "VAT id",
    requiredWhen: 'mode == "business"',
    helpText: "Needed for business customers",
    description: "Tax number",
  }),
  country: f.field(s.string().optional(), { label: "Country" }),
  city: f.field(s.string().optional(), {
    label: "City",
    widget: f.combobox(),
    options: {
      by: "country",
      map: { DE: ["Berlin", "Munich"], FR: [{ value: "PAR", label: "Paris" }] },
    },
  }),
  shipping: f.field(s.enum(["post", "courier", "pickup"]).optional(), {
    label: "Shipping",
    options: { by: "country", map: { DE: ["post", "courier"], FR: ["pickup"] } },
  }),
  qty: f.field(s.number().optional(), { label: "Qty" }),
  price: f.field(s.number().optional(), { label: "Price" }),
  total: f.field(s.number().optional(), { label: "Total", derive: "qty * price" }),
});

/** Every widget, locked in each way the node can say it. */
const locked = f.struct({
  textFree: f.field(s.string().optional(), { label: "Text free" }),
  textDisabled: f.field(s.string().optional(), { label: "Text disabled", disabled: true }),
  textReadonly: f.field(s.string().optional(), { label: "Text readonly", readonly: true }),
  areaDisabled: f.field(s.string().optional(), {
    label: "Area disabled",
    widget: f.textarea(),
    disabled: true,
  }),
  areaReadonly: f.field(s.string().optional(), {
    label: "Area readonly",
    widget: f.textarea(),
    readonly: true,
  }),
  numDisabled: f.field(s.number().optional(), { label: "Num disabled", disabled: true }),
  numReadonly: f.field(s.number().optional(), { label: "Num readonly", readonly: true }),
  sliderDisabled: f.field(s.number().min(0).max(10).optional(), {
    label: "Slider disabled",
    widget: f.slider(),
    disabled: true,
  }),
  sliderReadonly: f.field(s.number().min(0).max(10).optional(), {
    label: "Slider readonly",
    widget: f.slider(),
    readonly: true,
  }),
  flagDisabled: f.field(s.boolean().optional(), { label: "Flag disabled", disabled: true }),
  flagReadonly: f.field(s.boolean().optional(), { label: "Flag readonly", readonly: true }),
  pickDisabled: f.field(s.enum(["a", "b"]).optional(), { label: "Pick disabled", disabled: true }),
  pickReadonly: f.field(s.enum(["a", "b"]).optional(), { label: "Pick readonly", readonly: true }),
  comboDisabled: f.field(s.string().optional(), {
    label: "Combo disabled",
    widget: f.combobox(),
    options: ["x", "y"],
    disabled: true,
  }),
  comboReadonly: f.field(s.string().optional(), {
    label: "Combo readonly",
    widget: f.combobox(),
    options: ["x", "y"],
    readonly: true,
  }),
  tagsFree: f.field(s.array(s.string()).optional(), { label: "Tags free", widget: f.tags() }),
  tagsDisabled: f.field(s.array(s.string()).optional(), {
    label: "Tags disabled",
    widget: f.tags(),
    disabled: true,
  }),
  tagsReadonly: f.field(s.array(s.string()).optional(), {
    label: "Tags readonly",
    widget: f.tags(),
    readonly: true,
  }),
  rowsFree: f.field(s.array(f.struct({ sku: s.string() })).optional(), {
    label: "Rows free",
    widget: f.table(),
  }),
  rowsDisabled: f.field(s.array(f.struct({ sku: s.string() })).optional(), {
    label: "Rows disabled",
    widget: f.table(),
    disabled: true,
  }),
  rowsReadonly: f.field(s.array(f.struct({ sku: s.string() })).optional(), {
    label: "Rows readonly",
    widget: f.table(),
    readonly: true,
  }),
  hiddenText: f.field(s.string().optional(), { label: "Hidden text", hidden: true }),
  hiddenRows: f.field(s.array(f.struct({ sku: s.string() })).optional(), {
    label: "Hidden rows",
    widget: f.table(),
    hidden: true,
  }),
  helped: f.field(s.string().optional(), {
    label: "Helped",
    description: "The description",
    helpText: "The help text",
    placeholder: "type here",
  }),
  requiredPlain: f.field(s.string(), { label: "Required plain" }),
});

/** Layout options: grid columns / gap / align / spans / colSpan, split, accordion, tabs. */
const layout = f.struct({
  fields: f.grid(
    {
      a: f.field(s.string().optional(), { label: "Alpha" }),
      b: f.field(s.string().optional(), { label: "Beta" }),
      c: f.field(s.string().optional(), { label: "Gamma", colSpan: 2 }),
      d: f.field(s.string().optional(), { label: "Delta" }),
      e: f.field(s.string().optional(), { label: "Epsilon", colSpan: 3 }),
    },
    { columns: 4, gap: "8px", align: "start", spans: { a: 2, b: 2, e: 1 } },
  ),
  halves: f.split(
    {
      left: f.section("Left", { leftText: f.field(s.string().optional(), { label: "Left text" }) }),
      right: f.section("Right", {
        rightText: f.field(s.string().optional(), { label: "Right text" }),
      }),
    },
    { ratio: [1, 3], gap: "0px" },
  ),
  stacked: f.split(
    {
      top: f.section("Top", { topText: f.field(s.string().optional(), { label: "Top text" }) }),
      bottom: f.section("Bottom", {
        bottomText: f.field(s.string().optional(), { label: "Bottom text" }),
      }),
    },
    { orientation: "vertical" },
  ),
  panels: f.accordion({
    one: f.section("Panel one", { oneText: f.field(s.string().optional(), { label: "One text" }) }),
    two: f.section(
      { title: "Panel two", description: "Second panel", defaultOpen: true },
      { twoText: f.field(s.string().optional(), { label: "Two text" }) },
    ),
    three: f.section("Panel three", {
      threeText: f.field(s.string().optional(), { label: "Three text" }),
    }),
  }),
  pages: f.tabs(
    {
      general: f.section("General", {
        generalText: f.field(s.string().optional(), { label: "General text" }),
      }),
      advanced: f.section("Advanced", {
        advancedText: f.field(s.string().optional(), { label: "Advanced text" }),
      }),
    },
    { defaultTab: "advanced" },
  ),
});

/** One field per widget, each chosen with its real `f.*` builder and holding a typed value. */
const widgets = f.struct({
  email: f.field(s.string().email().optional(), { label: "Email" }),
  password: f.field(s.string().optional(), { label: "Password", widget: f.passwordInput() }),
  born: f.field(s.date().optional(), { label: "Born", widget: f.dateInput() }),
  dueDate: f.field(s.string().optional(), { label: "Due date", widget: f.dateInput() }),
  startsAt: f.field(s.string().datetime().optional(), {
    label: "Starts at",
    widget: f.datetimeInput(),
  }),
  tint: f.field(s.string().optional(), { label: "Tint", widget: f.colorInput() }),
  size: f.field(s.number().min(0).max(10).optional(), {
    label: "Size",
    widget: f.slider({ showValue: true }),
  }),
  count: f.field(s.number().optional(), { label: "Count" }),
  agree: f.field(s.boolean().optional(), { label: "Agree", widget: f.checkbox() }),
  mode: f.field(s.enum(["fast", "slow"]).optional(), {
    label: "Mode",
    widget: f.radio(),
    options: [
      { value: "fast", label: "Fast" },
      { value: "slow", label: "Slow" },
    ],
  }),
  level: f.field(s.number().optional(), {
    label: "Level",
    widget: f.radio(),
    options: [
      { value: 1, label: "One" },
      { value: 2, label: "Two" },
    ],
  }),
  snippet: f.field(s.string().optional(), {
    label: "Snippet",
    widget: f.codeInput({ rows: 4 }).language("json"),
  }),
  upload: f.field(s.string().optional(), {
    label: "Upload",
    widget: f.fileInput().accept(".txt,text/*"),
  }),
  colors: f.field(s.array(s.enum(["red", "green", "blue"])).optional(), {
    label: "Colors",
    widget: f.multiselect(),
  }),
  labels: f.field(s.array(s.string()).optional(), {
    label: "Labels",
    widget: f.tags({ maxTags: 2 }),
  }),
  notes: f.field(s.string().optional(), {
    label: "Notes",
    widget: f.textarea({ rows: 5, cols: 30 }),
  }),
  items: f.field(s.array(f.struct({ name: s.string() })).optional(), {
    label: "Items",
    widget: f.list({ maxItems: 2, minItems: 1, addLabel: "Add an item", itemTitle: "name" }),
  }),
  cards: f.field(s.array(f.struct({ name: s.string() })).optional(), {
    label: "Cards",
    widget: f.cards({ allowAdd: false, allowRemove: false }),
  }),
  lines: f.field(s.array(f.struct({ name: s.string() })).optional(), {
    label: "Lines",
    widget: f.table({ allowAdd: false, allowRemove: false }),
  }),
  more: f.field(s.array(f.struct({ name: s.string() })).optional(), {
    label: "More rows",
    widget: f.table({ addLabel: "Add more" }),
  }),
});

/** A checkbox the schema insists on. */
const consent = f.struct({
  must: f.field(
    s.boolean().refine((v) => v === true, "You must accept"),
    { label: "Must accept", widget: f.checkbox() },
  ),
});

/** Required / invalid fields that are hidden must not block anything. */
const hiddenRules = f.struct({
  kind: f.field(s.string().optional(), { label: "Kind" }),
  coupon: f.field(s.string().nonempty("Coupon is required"), {
    label: "Coupon",
    hiddenWhen: 'kind != "promo"',
  }),
  fixed: f.field(s.string().nonempty("Fixed is required"), { label: "Fixed", hidden: true }),
  count: f.field(s.number(), { label: "Count", hidden: true }),
  ghost: f.field(f.struct({ inner: s.string().nonempty("Inner is required") }), {
    label: "Ghost",
    hidden: true,
  }),
  rows: f.field(s.array(f.struct({ sku: s.string().nonempty("SKU is required") })).optional(), {
    label: "Hidden rows",
    widget: f.table(),
    hidden: true,
  }),
});

/** A hidden required field inside a row dialog, and inside a wizard step. */
const hiddenInside = f.struct({
  items: f.field(
    s.array(
      f.struct({
        sku: s.string().nonempty("SKU is required"),
        secret: f.field(s.string().nonempty("Secret is required"), {
          label: "Secret",
          hidden: true,
        }),
      }),
    ),
    { widget: f.table(), label: "Items" },
  ),
  flow: f.steps({
    first: f.section("First", {
      a: f.field(s.string().optional(), { label: "A" }),
      h: f.field(s.string().nonempty("H is required"), { label: "H", hidden: true }),
    }),
    second: f.section("Second", { b: f.field(s.string().optional(), { label: "B" }) }),
  }),
});

/** Errors that belong to no field: a refinement of the whole form, and of a row. */
const summary = f
  .struct({
    a: f.field(s.string().optional(), { label: "A" }),
    b: f.field(s.string().optional(), { label: "B" }),
    needed: f.field(s.string().nonempty("Needed is required"), { label: "Needed" }),
    tabs: f.tabs({
      one: f.section("One", { x: f.field(s.string().optional(), { label: "X" }) }),
      two: f.section("Two", { y: f.field(s.string().nonempty("Y is required"), { label: "Y" }) }),
    }),
    rows: f.field(
      s.array(
        f
          .struct({ low: s.number(), high: s.number() })
          .refine((r: any) => r.low <= r.high || "Low must not exceed high"),
      ),
      { widget: f.table(), label: "Ranges" },
    ),
  })
  .refine((v: any) => v.a === v.b || "A and B must match");

/** Records: a key / value editor, and a list whose rows are records. */
const records = f.struct({
  headers: f.field(s.record(s.string().min(2, "Too short")).optional(), {
    label: "Headers",
    widget: f.keyValue().addLabel("Add header").keyPlaceholder("Header").valuePlaceholder("Value"),
    helpText: "Sent with every request",
  }),
  limits: f.field(s.record(s.number()).optional(), { label: "Limits" }),
  flags: f.field(s.record(s.boolean()).optional(), { label: "Flags" }),
  extra: f.field(s.record(s.unknown()).optional(), { label: "Extra" }),
  locked: f.field(s.record(s.string()).optional(), { label: "Locked", readonly: true }),
  off: f.field(s.record(s.string()).optional(), { label: "Off", disabled: true }),
  rows: f.field(s.array(s.record(s.string())).min(1).max(3).optional(), { label: "Rows" }),
  note: f.field(s.string().optional(), { label: "Note" }),
});

/** UI-only nodes. */
const content = f.struct({
  title: f.heading("Big title", 1),
  sub: f.heading("Small title", 4),
  intro: f.text("Some intro text"),
  warn: f.alert({ message: "Careful", tone: "warning", title: "Heads up" }),
  oops: f.alert({ message: "Broken", tone: "error" }),
  rule: f.divider(),
  gap: f.spacer(40),
  qty: f.field(s.number().optional(), { label: "Qty" }),
  price: f.field(s.number().optional(), { label: "Price" }),
  total: f.computedDisplay("qty * price", { label: "Total" }),
  summary: f.computedDisplay((values) => `q=${String(values.qty ?? 0)}`, { label: "Summary" }),
  go: f.button({ label: "Send it", action: "submit" }),
  note: f.button({
    label: "Note it",
    action: (ctx) => void ((window as any).lastAction = ctx.values),
  }),
  extra: f.slot("extra"),
});

/** HTTP data sources: the form's own fetch, with a deterministic `fetchInterceptor`. */
const httpCities = (path: string) => ({
  type: "http" as const,
  url: path,
  query: { country: "$values.country", page: "$page", pageSize: "$pageSize", q: "$search" },
  responseItemsPath: "data.items",
  responseTotalPath: "data.total",
  valueKey: "code",
  labelKey: "name",
  dependsOn: ["country"],
});

const httpScenario = (path: string) =>
  f.struct({
    country: f.field(s.string().optional(), { label: "Country" }),
    city: f.field(s.string().optional(), {
      label: "City",
      widget: f.combobox(),
      dataSource: httpCities(path),
    }),
  });

/** One combobox per way a request can go wrong, next to a plain field that must stay usable. */
const httpFail = f.struct({
  country: f.field(s.string().optional(), { label: "Country" }),
  broken: f.field(s.string().optional(), {
    label: "Broken",
    widget: f.combobox(),
    dataSource: httpCities("/api/status/cities"),
  }),
  thrown: f.field(s.string().optional(), {
    label: "Thrown",
    widget: f.combobox(),
    dataSource: httpCities("/api/throw/cities"),
  }),
  fine: f.field(s.string().optional(), {
    label: "Fine",
    widget: f.combobox(),
    dataSource: httpCities("/api/cities"),
  }),
  note: f.field(s.string().optional(), { label: "Note" }),
});

/** Thousands of rows and options, to see that the DOM stays small and the form responsive. */
const LARGE = 5000;
const large = f.struct({
  note: f.field(s.string().optional(), { label: "Note" }),
  pick: f.field(s.string().optional(), {
    label: "Pick",
    widget: f.combobox(),
    options: Array.from({ length: LARGE }, (_, i) => ({ value: `v${i}`, label: `Option ${i}` })),
    virtual: { enabled: true, itemHeight: 36, viewportHeight: "240px" },
  }),
  rows: f.field(
    s.array(
      f.struct({ id: s.number(), name: s.string().nonempty("Name is required"), qty: s.number() }),
    ),
    { label: "Big", widget: f.table(), virtual: { enabled: true, itemHeight: 40 } },
  ),
});

const scenarios = {
  records,
  httpCities: httpScenario("/api/cities"),
  httpInit: httpScenario("/api/init/cities"),
  httpFail,
  large,
  hiddenRules,
  hiddenInside,
  summary,
  consent,
  widgets,
  content,
  reactive,
  locked,
  layout,
  nested,
  table,
  deep,
  logistics,
  validation,
  wizard,
  tabs,
  datasource,
  datasourceRows,
} as const;

export type ScenarioName = keyof typeof scenarios;

// ---------------------------------------------------------------------------------------------
// Deterministic data providers (small delay, so loading states are real).
// ---------------------------------------------------------------------------------------------

const CITIES: Record<string, string[]> = {
  DE: ["Berlin", "Munich"],
  FR: ["Paris", "Lyon"],
  IT: ["Rome", "Milan"],
};

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface ProviderCall {
  key: string;
  params: Record<string, unknown>;
}

const providerCalls: ProviderCall[] = [];

const dataProviders = {
  cities: async (params: Record<string, unknown>) => {
    providerCalls.push({ key: "cities", params: { ...params } });
    await delay(40);
    const cities = CITIES[String(params.country)] ?? [];
    return {
      items: cities.map((label) => ({ value: label.toLowerCase(), label })),
      total: cities.length,
    };
  },
};

// ---------------------------------------------------------------------------------------------
// window API used by the specs
// ---------------------------------------------------------------------------------------------

interface LoggedEvent {
  type: string;
  detail: unknown;
}

declare global {
  interface Window {
    mountScenario: (name: ScenarioName, values?: Record<string, unknown>) => Promise<void>;
    form: UIStructForm;
    events: LoggedEvent[];
    providerCalls: ProviderCall[];
    httpCalls: HttpCall[];
    /** The controller driving the form, when the page created it (`mountWithController`). */
    controller: FormSession<any> | null;
    mountWithController: (name: ScenarioName, values?: Record<string, unknown>) => Promise<void>;
    /** Hands the mounted form a different controller (`replaceController`) or a schema again. */
    replaceController: (name: ScenarioName, values?: Record<string, unknown>) => Promise<void>;
    useSchema: (name: ScenarioName) => Promise<void>;
  }
}

const LOGGED = [
  "ui-form-change",
  "ui-form-submit",
  "ui-form-invalid",
  "ui-form-step-error",
] as const;

interface HttpCall {
  url: string;
  country: string | null;
  page: number | null;
  q: string | null;
}
const httpCalls: HttpCall[] = [];

/** 45 German cities (to page through), two French ones, nothing else. */
const CITY_DATA: Record<string, string[]> = {
  DE: Array.from({ length: 45 }, (_, i) => `Stadt ${String(i + 1).padStart(2, "0")}`),
  FR: ["Paris", "Lyon"],
};

const fetchInterceptor = async (
  url: string,
  init: RequestInit,
): Promise<Response | RequestInit | void> => {
  const parsed = new URL(url, location.origin);
  httpCalls.push({
    url: parsed.pathname,
    country: parsed.searchParams.get("country"),
    page: parsed.searchParams.has("page") ? Number(parsed.searchParams.get("page")) : null,
    q: parsed.searchParams.get("q"),
  });
  if (parsed.pathname === "/api/status/cities")
    return new Response("nope", { status: 500, statusText: "Boom" });
  if (parsed.pathname === "/api/throw/cities") throw new Error("network down");
  if (parsed.pathname === "/api/init/cities") {
    // not a response: changes to the request, which the form then sends on its own
    return { headers: { ...(init.headers as Record<string, string>), "X-Token": "secret" } };
  }
  if (parsed.pathname === "/api/cities") {
    const country = parsed.searchParams.get("country") ?? "";
    const q = (parsed.searchParams.get("q") ?? "").toLowerCase();
    const page = Number(parsed.searchParams.get("page") ?? 1);
    const size = Number(parsed.searchParams.get("pageSize") ?? 20);
    const all = (CITY_DATA[country] ?? []).filter((name) => name.toLowerCase().includes(q));
    const items = all
      .slice((page - 1) * size, page * size)
      .map((name) => ({ code: name.toLowerCase().replace(/\s+/g, "-"), name }));
    await delay(30);
    return new Response(JSON.stringify({ data: { items, total: all.length } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }
  return undefined;
};

const settle = async (form: UIStructForm) => {
  await form.updateComplete;
  // let data sources finish and nested dialogs/tables render
  for (let i = 0; i < 100 && form.isFetching; i++) await delay(20);
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  await form.updateComplete;
};

window.events = [];
window.providerCalls = providerCalls;
window.httpCalls = httpCalls;

window.mountScenario = async (name, values) => {
  const schema = scenarios[name];
  if (!schema) throw new Error(`unknown scenario "${name}"`);

  const app = document.getElementById("app")!;
  app.replaceChildren();
  window.events = [];
  providerCalls.length = 0;

  const form = document.createElement("ui-struct-form") as UIStructForm;
  for (const type of LOGGED) {
    form.addEventListener(type, (event) => {
      // clone: later edits must not rewrite what an earlier event reported
      const detail = JSON.parse(JSON.stringify((event as CustomEvent).detail ?? null));
      window.events.push({ type, detail });
    });
  }
  form.dataProviders = dataProviders;
  form.fetchInterceptor = fetchInterceptor;
  httpCalls.length = 0;
  if (name === "content") {
    // light DOM children the `slot` node (f.slot('extra')) renders where it sits
    const slotted = document.createElement("div");
    slotted.id = "slotted";
    slotted.setAttribute("slot", "extra");
    slotted.textContent = "Slotted content";
    form.append(slotted);
  }
  if (values) form.values = values;
  form.schema = schema;
  window.form = form;
  app.append(form);
  await settle(form);
};

// ---------------------------------------------------------------------------------------------
// A controller created by the page and handed to the element (instead of `.schema`)
// ---------------------------------------------------------------------------------------------

function mountElement(): UIStructForm {
  const app = document.getElementById("app")!;
  app.replaceChildren();
  window.events = [];
  providerCalls.length = 0;
  httpCalls.length = 0;
  const form = document.createElement("ui-struct-form") as UIStructForm;
  for (const type of LOGGED) {
    form.addEventListener(type, (event) => {
      const detail = JSON.parse(JSON.stringify((event as CustomEvent).detail ?? null));
      window.events.push({ type, detail });
    });
  }
  form.dataProviders = dataProviders;
  form.fetchInterceptor = fetchInterceptor;
  window.form = form;
  app.append(form);
  return form;
}

const controllerFor = (name: ScenarioName, values?: Record<string, unknown>) =>
  f.createController(scenarios[name] as any, { initialValues: values ?? {} }) as FormSession<any>;

window.controller = null;

window.mountWithController = async (name, values) => {
  const form = mountElement();
  window.controller = controllerFor(name, values);
  form.controller = window.controller;
  await settle(form);
};

window.replaceController = async (name, values) => {
  window.controller = controllerFor(name, values);
  window.form.controller = window.controller;
  await settle(window.form);
};

window.useSchema = async (name) => {
  window.form.schema = scenarios[name];
  await settle(window.form);
};
