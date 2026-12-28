<script setup lang="ts">
import CodeBlock from "../../components/CodeBlock.vue";
import Callout from "../../components/Callout.vue";

const unifiedFormSnippet = `import { s } from '@collidor/struct'
import { f } from '@collidor/struct/form'

// Unified Form Structure: UI layout, decorators, and data schemas unified.
// Data schemas come from s.*; f.* is exclusively for form concerns.
export const UserOnboardingForm = f.struct({
  banner: f.alert({
    title: 'Welcome',
    message: 'Please complete your profile to continue.',
    tone: 'info',
  }),

  // Spatial Layout Container: 2 inputs on the same line!
  // Raw s.* schemas are direct fields and get a default widget inferred;
  // f.field(schema, { label, ... }) adds presentation settings such as a label.
  nameRow: f.row({
    firstName: f.field(s.string().min(2), { label: 'Given Name' }),
    lastName: f.field(s.string().min(2), { label: 'Family Name' }),
  }, { gap: '1rem' }),

  accountType: s.enum(['personal', 'business'] as const).default('personal'),

  // Conditional rendering & validation coupling.
  // (.describe(text) on a schema sets the field's description, not its label.)
  businessDetails: f.when('accountType == "business"', {
    companyName: f.field(s.string(), { label: 'Company Legal Name' }),
    vatNumber: s.string().describe('Printed on your invoices'),
  }),

  // Explicit widget for a collection: f.field(schema, { widget })
  skills: f.field(s.array(s.string()), { widget: f.tags() }),

  divider: f.divider(),
  submitBtn: f.button({ label: 'Complete Sign Up', action: 'submit' }),
})

// Parsed / Inferred TypeScript output is completely flat:
// { firstName: string; lastName: string; accountType: 'personal' | 'business'; companyName?: string; vatNumber?: string; skills: string[] }
const data = UserOnboardingForm.parse({
  firstName: 'Ada',
  lastName: 'Lovelace',
  accountType: 'personal',
  skills: ['computing', 'logic'],
})`;

const spatialLayoutSnippet = `import { s } from '@collidor/struct'
import { f } from '@collidor/struct/form'

const LayoutsForm = f.struct({
  // Horizontal line grouping
  credentialsRow: f.row({
    username: s.string(),
    // a raw s.string() would render as a plain text input: pick the widget with f.field
    password: f.field(s.string(), { widget: f.passwordInput() }),
  }, { gap: '1rem' }),

  // Responsive Grid
  addressGrid: f.grid({
    street: s.string(),
    apartment: s.string().optional(),
    city: s.string(),
    postalCode: s.string(),
  }, { columns: 2, gap: '0.75rem', spans: { street: 2 } }),

  // Multi-tab layout; each child of the shape is one tab
  settingsTabs: f.tabs({
    profile: f.section('Public Profile', { displayName: s.string() }),
    security: f.section({ title: 'Security', description: 'Sign-in protection' }, {
      twoFactorEnabled: s.boolean(),
    }),
  }, { defaultTab: 'security' }),

  // Collapsible panels (open state lives in the controller)
  advanced: f.accordion({
    network: f.section('Network', { proxy: s.string().optional() }),
    logging: f.section('Logging', { verbose: s.boolean().optional() }),
  }, { defaultOpen: true }),

  // Two panes side by side, 1 : 2 of the width
  compare: f.split({
    left: f.section('Before', { oldName: s.string().optional() }),
    right: f.section('After', { newName: s.string().optional() }),
  }, { ratio: [1, 2], gap: '1rem' }),

  // Multi-step wizard (f.wizard is an alias); each step is validated before moving on
  onboarding: f.steps({
    account: f.section('Account', { email: s.string().email() }),
    shipping: f.section('Shipping', { address: s.string().min(5) }),
  }, { validateOnNext: true }),
})`;

const uiOnlySnippet = `import { s } from '@collidor/struct'
import { f } from '@collidor/struct/form'

const FormWithDecorators = f.struct({
  header: f.heading('Security Configuration', 2),
  intro: f.text('Rotate your keys at least once a year.'),
  alertBanner: f.alert({ title: 'Heads up', message: 'Keep your secret key safe', tone: 'warning' }),
  spacer: f.spacer('1.5rem'),
  apiKey: s.string(),
  subtotal: s.number().default(0),
  // a string formula is evaluated against the live values; a function works too
  taxCalculation: f.computedDisplay('subtotal * 0.2', { label: 'Estimated Tax' }),
  separator: f.divider(),
  // action 'submit' submits the form; a function is called with { values } by <ui-struct-form>
  save: f.button({ label: 'Save', action: 'submit', variant: 'primary' }),
  // rendered where the host element has children with slot="custom-actions"
  actionSlot: f.slot('custom-actions'),
})

// None of header, intro, alertBanner, spacer, taxCalculation, separator, save
// or actionSlot will appear in the parsed data payload!`;

const fieldWidgetSnippet = `import { s } from '@collidor/struct'
import { f } from '@collidor/struct/form'

const ProfileForm = f.struct({
  // Raw s.* schema as a direct field: the default widget is inferred.
  email: s.string().email(),

  // f.field(schema, { widget }) picks the widget explicitly.
  displayName: f.field(s.string().min(2), { widget: f.textInput() }),
  bio: f.field(s.string().max(500), { widget: f.textarea().rows(4) }),

  age: f.field(s.number().integer().min(0), { widget: f.numberInput() }),
  volume: f.field(s.number().min(0).max(100), { widget: f.slider() }),
  priceRange: f.field(s.number().min(0).max(1000), { widget: f.range() }),
})`;

const reactiveFieldSnippet = `import { s } from '@collidor/struct'
import { f } from '@collidor/struct/form'

const OrderForm = f.struct({
  plan: s.enum(['free', 'team', 'enterprise']),
  country: s.string(),
  qty: s.number().min(1),
  price: s.number(),

  // evaluated against the current values, scoped like f.when (a bare name is a sibling)
  seats: f.field(s.number(), { disabledWhen: 'plan == "free"' }),
  coupon: f.field(s.string().optional(), { hiddenWhen: 'plan == "free"', readonlyWhen: 'qty > 100' }),

  // requiredWhen decides whether empty is acceptable (and exports as optional)
  vat: f.field(s.string().min(3), { requiredWhen: 'plan == "enterprise"' }),

  // choices that follow another field; a value from another country fails validation
  city: f.field(s.string().optional(), {
    widget: f.combobox(),
    options: { by: 'country', map: { DE: ['Berlin', 'Munich'], FR: [{ value: 'PAR', label: 'Paris' }] } },
  }),

  // a computed value: the parsed output always holds it, whatever was sent
  total: f.field(s.number().optional(), { derive: 'qty * price' }),
})`;

const conditionalSnippet = `import { s } from '@collidor/struct'
import { f } from '@collidor/struct/form'

const ShippingForm = f.struct({
  method: s.enum(['pickup', 'courier'] as const),
  total: s.number().default(0),

  // an else branch: shown while the condition is false
  details: f.when(
    'method == "courier"',
    { address: s.string().min(5) },
    { store: s.string() },
  ),

  // f.unless(condition, shape) is f.when with the condition inverted
  gift: f.unless('total > 100', { giftNote: s.string().optional() }),

  // a condition can also be an object rule (and / or / not, or field + op + value) or a function
  express: f.when({ field: 'total', op: '>=', value: 50 }, { expressFee: s.number().default(5) }),
  insured: f.when((values) => values.method === 'courier', { insuredValue: s.number().optional() }),

  // keepHidden: the inactive branch is not validated, but its values stay in the parsed output
  notes: f.when('method == "courier"', { courierNotes: s.string().optional() }, undefined, {
    keepHidden: true,
  }),
})`;

const collectionViewSnippet = `import { s } from '@collidor/struct'
import { f } from '@collidor/struct/form'

const OrderForm = f.struct({
  orderNumber: s.string(),

  // s.array(...) rendered as an interactive table with column definitions & summary
  items: f.field(
    s.array(
      s.struct({
        description: s.string(),
        quantity: s.number().integer().min(1),
        unitPrice: s.number().positive(),
      }),
    ),
    {
      widget: f.table({
        sortable: true,
        columns: [
          { key: 'description', label: 'Item Description', width: '50%' },
          { key: 'quantity', label: 'Qty', width: '20%', align: 'center' },
          { key: 'unitPrice', label: 'Unit Price', width: '30%', align: 'right' },
        ],
        aggregations: [{ column: 'unitPrice', op: 'sum', label: 'Order Subtotal' }],
      }),
    },
  ),

  // Primitive array rendered as tags
  tags: f.field(s.array(s.string()), { widget: f.tags({ maxTags: 5 }) }),
})`;

const controllerSnippet = `import { s } from '@collidor/struct'
import { f } from '@collidor/struct/form'

const CheckoutWizard = f.struct({
  steps: f.steps({
    step1: f.section('Account', { email: s.string().email() }),
    step2: f.section('Shipping', { address: s.string().min(5) }),
  }),
  items: s.array(s.struct({ description: s.string(), qty: s.number(), price: s.number() })).optional(),
})

// Create framework-agnostic headless controller
const controller = f.createController(CheckoutWizard, {
  initialValues: { email: 'user@example.com' },
  onSubmit: (values) => console.log('Checkout completed:', values),
})

// Navigation with per-step validation gating
console.log('Current Step:', controller.getCurrentStep()) // 0
const ok = controller.nextStep() // Validates Step 1 only; advances if valid

// Path mutations & array operations
controller.setValue('address', 'Main Street 1')
controller.arrayPush('items', { description: 'Book', qty: 1, price: 20 })

// Subscribe to reactive state updates (the listener is also called once, right away)
const unsubscribe = controller.subscribe((state) => {
  console.log('Dirty:', state.dirty, 'Valid:', state.isValid, 'Errors:', state.errors)
})

// submit() validates the whole form, calls onSubmit with the parsed output and
// returns it; it throws a FormValidationError (with .errors) when invalid.
const values = await controller.submit()`;

const dataSourceSnippet = `import { s } from '@collidor/struct'
import { f } from '@collidor/struct/form'

export const AddressForm = f.struct({
  // choices from an HTTP endpoint; the combobox fills $search and $page as the user types and scrolls
  country: f.field(s.string(), {
    widget: f.combobox({ searchable: true }),
    dataSource: {
      type: 'http',
      url: '/countries',
      query: { q: '$search', page: '$page', size: '$pageSize' },
      responseItemsPath: 'data.items',
      responseTotalPath: 'data.total',
      valueKey: 'code',
      labelKey: 'name',
    },
    pagination: { mode: 'pages', pageSize: 25 },
  }),

  // $values.country makes city depend on country: when country changes, city is cleared and refetched
  city: f.field(s.string().optional(), {
    widget: f.combobox(),
    dataSource: { type: 'provider', key: 'cities', params: { country: '$values.country' } },
  }),
})

// On the <ui-struct-form> element (see @collidor/ui-forms):
const form = document.querySelector('ui-struct-form')!
form.schema = AddressForm
form.baseUrl = 'https://api.example.com'              // prepended to relative urls
form.fetchInterceptor = (url, init) => ({             // return a RequestInit (or a Response) to change the request
  ...init,
  headers: { ...init.headers, Authorization: 'Bearer ' + token },
})
form.dataProviders = {                                // type: 'provider' sources, by key
  cities: async ({ country, search, page, pageSize }) => ({
    items: await loadCities(country, search, page, pageSize), // { value, label } items
    total: 120,
  }),
}
form.addEventListener('ui-form-loading', (e) => console.log(e.detail.fieldKey, e.detail.loading))`;

const customComponentSnippet = `import { s } from '@collidor/struct'
import { f } from '@collidor/struct/form'
import '@collidor/ui-forms'

// Struct side: only a name and plain-data config, plus the widget to fall back on
const Review = f.struct({
  rating: f.field(s.number().min(1).max(5), {
    widget: f.custom({ name: 'rating', config: { max: 5 }, default: f.numberInput() }),
  }),
})

// Renderer side: components are keyed by that name, by a widget's "as" prop, or by a
// widget kind such as 'text' (which replaces that built-in widget everywhere)
const form = document.querySelector('ui-struct-form')!
form.components = {
  // a function mounts into the container (the same one on every render: update it in
  // place) and may return a cleanup, called when the field is removed
  rating: (container, ctx) => {
    let input = container.querySelector('input')
    if (!input) {
      input = document.createElement('input')
      input.type = 'range'
      input.oninput = () => ctx.onChange(Number(input!.value))
      container.replaceChildren(input)
    }
    input.max = String(ctx.config?.max ?? 5)
    input.value = String(ctx.value ?? 0)
    input.disabled = ctx.disabled
  },
  // for f.custom({ name: 'color-field' }): a string is the tag of a custom element, which
  // gets .value, .field, .props, .config,
  // .options and .error, the invalid / disabled / readonly / required / loading
  // attributes, and its 'change' event (detail.value, or its .value) updates the field
  'color-field': 'my-color-picker',
}
form.schema = Review`;

const collidorUiSnippet = `<script setup lang="ts">
import { SettingsSchema } from './schemas'

function onFormSubmit(event: CustomEvent<{ values: Record<string, unknown> }>) {
  console.log('Submitted values:', event.detail.values)
}

function onFieldChange(event: CustomEvent<{ fieldKey: string; fieldValue: unknown }>) {
  console.log('Field updated:', event.detail.fieldKey, event.detail.fieldValue)
}
<\/script>

<template>
  <!-- ".schema" binds the DOM property (object values cannot be HTML attributes) -->
  <ui-struct-form
    .schema="SettingsSchema"
    bordered
    submit-label="Save Preferences"
    @ui-form-submit="onFormSubmit"
    @ui-form-change="onFieldChange"
  />
</template>`;
</script>

<template>
  <!-- 1. Unified Form Builder -->
  <section id="unified-form-builder" class="docs-section">
    <div class="section-badge">New Subpath Export</div>
    <h2>Unified Form Builder (<code>@collidor/struct/form</code>)</h2>
    <p>
      <code>@collidor/struct/form</code> allows you to unify UI form building directly with your
      data structures. By using the <code>f</code> builder namespace, you can declare spatial
      layouts, non-data UI elements, conditional branches, and collection presentation modes in a
      single keyed structure without polluting your parsed data models or TypeScript types.
    </p>

    <Callout type="tip" title="Pure Core Separation">
      Core <code>@collidor/struct</code> remains 100% focused on pure schema validation and data
      inference. Import from <code>@collidor/struct/form</code> when you need UI layout trees,
      decorators, or form controllers.
    </Callout>

    <Callout type="warning" title="Since 3.0: f.* is form-only">
      Since <code>@collidor/struct</code> 3.0, <code>f.*</code> is exclusively for form concerns.
      The data-schema builders on <code>f</code> (<code>f.string()</code>, <code>f.number()</code>,
      <code>f.enum()</code>, <code>f.optional()</code>, <code>f.coerce</code>, ...) are removed: use
      <code>s.*</code> data schemas, which are valid direct <code>f.struct</code> fields. The fluent
      array presentation methods (<code>.asTable()</code>, <code>.asTags()</code>, ...) are replaced
      by collection widgets, see <a href="#form-inspector">Fields &amp; Widgets</a> and
      <a href="#collection-views">Collection Widgets</a>.
    </Callout>

    <CodeBlock title="unified-form.ts" language="typescript" :code="unifiedFormSnippet" />
  </section>

  <!-- 1b. Fields & Widgets -->
  <!-- id kept as "form-inspector" so the existing sidebar entry in navigation.ts still resolves -->
  <section id="form-inspector" class="docs-section">
    <h2>Fields &amp; Widgets (<code>f.field</code>)</h2>
    <p>
      A raw <code>s.*</code> schema used directly as an <code>f.struct</code> field gets a default
      widget inferred from its type. To choose the widget yourself, wrap the schema:
      <code>f.field(schema, &#123; widget &#125;)</code>.
    </p>

    <div class="widget-table-wrapper">
      <table class="widget-table">
        <thead>
          <tr>
            <th>Widget factory</th>
            <th>Intended schema</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><code>f.textInput()</code></td>
            <td><code>s.string()</code></td>
          </tr>
          <tr>
            <td><code>f.textarea().rows(n)</code></td>
            <td><code>s.string()</code></td>
          </tr>
          <tr>
            <td><code>f.numberInput()</code></td>
            <td><code>s.number()</code></td>
          </tr>
          <tr>
            <td><code>f.slider()</code></td>
            <td><code>s.number()</code></td>
          </tr>
          <tr>
            <td><code>f.range()</code></td>
            <td><code>s.number()</code></td>
          </tr>
          <tr>
            <td>
              <code>f.passwordInput()</code>, <code>f.colorInput()</code>,
              <code>f.fileInput().accept(types)</code>,
              <code>f.codeInput().rows(n).language(name)</code>
            </td>
            <td><code>s.string()</code></td>
          </tr>
          <tr>
            <td>
              <code>f.dateInput()</code>,
              <code>f.datetimeInput()</code>
            </td>
            <td><code>s.date()</code>, or a string holding a date</td>
          </tr>
          <tr>
            <td>
              <code>f.checkbox()</code>,
              <code>f.switchInput()</code>
            </td>
            <td><code>s.boolean()</code></td>
          </tr>
          <tr>
            <td><code>f.select()</code>, <code>f.radio()</code></td>
            <td>
              <code>s.enum([...])</code>, or any string or number with <code>f.field</code>'s
              <code>options</code>
            </td>
          </tr>
          <tr>
            <td><code>f.keyValue()</code></td>
            <td>
              <code>s.record(...)</code> (the default for a record; each row is a key and a value
              typed by <code>valueKind</code>)
            </td>
          </tr>
          <tr>
            <td><code>f.multiselect()</code></td>
            <td><code>s.array(...)</code> with <code>options</code></td>
          </tr>
          <tr>
            <td>
              <code>f.table(config)</code>, <code>f.tags(config)</code>,
              <code>f.list(config)</code>, <code>f.cards(config)</code>,
              <code>f.tabsWidget(config)</code>
            </td>
            <td>
              <code>s.array(...)</code> (see <a href="#collection-views">Collection Widgets</a>)
            </td>
          </tr>
          <tr>
            <td><code>f.combobox(config)</code></td>
            <td>
              <code>s.string()</code> (single choice) or
              <code>s.array(...)</code> (<code>multiple</code>), with <code>options</code> or a
              <a href="#data-sources">data source</a>
            </td>
          </tr>
          <tr>
            <td>
              <code>f.custom(&#123; name, default?, config? &#125;)</code>
            </td>
            <td>
              Any schema. <code>name</code> selects a component registered on the renderer,
              <code>config</code> is passed to it, and <code>default</code> is the widget used when
              no component is registered under that name. See
              <a href="#custom-components">Custom components</a>.
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <CodeBlock title="field-widgets.ts" language="typescript" :code="fieldWidgetSnippet" />

    <Callout type="info" title="Display text vs. text input">
      <code>f.text(content)</code> remains a display-only informational node. It is not an input:
      use <code>f.textInput()</code> or <code>f.textarea()</code> as a widget for editable strings.
    </Callout>

    <p>
      Widgets are immutable and JSON-serializable: every builder returns a new widget
      (<code>f.textarea().rows(4).placeholder("...")</code>), and collection widgets take a plain
      config object (or
      <code>.configure(patch)</code>) that is frozen at creation and refuses functions: a column's
      <code>computed</code>, an <code>itemTitle</code> or a <code>tabTitle</code> can only be a
      string, and the <code>custom</code> aggregation op is not available.
      <code>widget.toJSON()</code> gives <code>&#123; kind, props &#125;</code>.
      <code>f.field(schema, options)</code> also takes these static options:
    </p>
    <div class="widget-table-wrapper">
      <table class="widget-table">
        <thead>
          <tr>
            <th>Option</th>
            <th>What it does</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <code>label</code>, <code>description</code>, <code>placeholder</code>,
              <code>helpText</code>
            </td>
            <td>
              Display text. Without a <code>label</code> the key is shown;
              <code>s.x().describe(text)</code> is the same as a <code>description</code>.
            </td>
          </tr>
          <tr>
            <td>
              <code>disabled</code>, <code>readonly</code>,
              <code>colSpan</code>
            </td>
            <td>
              Fixed presentation flags (see the
              <code>*When</code> variants below); <code>colSpan</code>
              sets the width in a grid.
            </td>
          </tr>
          <tr>
            <td>
              <code>dataSource</code>, <code>virtual</code>,
              <code>pagination</code>
            </td>
            <td>
              Remote choices or rows, see
              <a href="#data-sources">Data sources</a>.
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <h3>Reactive field options</h3>
    <p>
      <code>f.field</code> also takes options that depend on the other values. They use the same
      expression language and scoping as <code>f.when</code>: a bare name is a sibling, and
      <code>$root</code>, <code>$parent</code>, <code>$item</code> and <code>$index</code> reach
      outward.
    </p>
    <CodeBlock title="reactive-fields.ts" language="typescript" :code="reactiveFieldSnippet" />

    <div class="widget-table-wrapper">
      <table class="widget-table">
        <thead>
          <tr>
            <th>Option</th>
            <th>What it does</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><code>disabledWhen</code>, <code>readonlyWhen</code></td>
            <td>Presentation only. The field keeps its value and still obeys its schema.</td>
          </tr>
          <tr>
            <td><code>hidden</code>, <code>hiddenWhen</code></td>
            <td>
              A hidden field takes no part in validation: it never blocks a submit and reports
              neither missing nor invalid data, and whatever value it holds passes through
              unchecked. This covers a hidden group or table too. The moment it is shown, its schema
              applies again.
            </td>
          </tr>
          <tr>
            <td><code>requiredWhen</code></td>
            <td>
              Decides requiredness, replacing the schema's: while true an empty value is an error,
              while false it is accepted. Exported as optional.
            </td>
          </tr>
          <tr>
            <td><code>options</code></td>
            <td>
              A list, a function, or
              <code>&#123; by, map, otherwise &#125;</code> that follows another field. A value
              outside the current choices is invalid.
            </td>
          </tr>
          <tr>
            <td><code>derive</code></td>
            <td>
              An expression or function. The parsed output always holds the computed value and the
              field is shown read-only.
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <Callout type="info" title="Rows">
      Inside a list, these are judged against the row. The shared row template has no values, so use
      a list field's
      <code>resolveItem(root, rowPath)</code> (the renderer does) to get one real row's settings. A
      consumer that cannot call a function, such as a tree sent as JSON, can ask for
      <code>form.toFormTree(values, &#123; expandRows: true &#125;)</code>: each list field then
      carries <code>rows</code>, one resolved subtree per existing row, with its concrete
      <code>rowPath</code>.
    </Callout>

    <Callout type="warning" title="Renderer support">
      This page describes the form-builder API, which is UI-agnostic. Not every setting is applied
      by every renderer: for what
      <code>&lt;ui-struct-form&gt;</code> renders for each widget and which settings it ignores (for
      example a list's <code>reorderable</code> and <code>collapsible</code>), see the
      <router-link to="/ui-forms"><code>@collidor/ui-forms</code></router-link>
      documentation.
    </Callout>
  </section>

  <!-- 2. Spatial Layouts -->
  <section id="spatial-layouts" class="docs-section">
    <h2>Spatial Layout Containers</h2>
    <p>
      Arrange fields visually on the same line, in multi-column grids, tabs, accordions, or split
      panes. Layout containers are
      <strong>transparent</strong> in the data shape: their child fields are flattened directly to
      the parent object.
    </p>

    <div class="features-grid">
      <div class="feature-card">
        <h3><code>f.row(shape, options)</code></h3>
        <p>
          Places multiple inputs side-by-side on the same horizontal row with customizable
          <code>gap</code> and <code>align</code>.
        </p>
      </div>
      <div class="feature-card">
        <h3><code>f.grid(shape, options)</code></h3>
        <p>
          Responsive CSS grid layout specifying
          <code>columns</code> (e.g. <code>2</code>, <code>repeat(3, 1fr)</code>), <code>gap</code>,
          <code>align</code>, and per-child <code>spans</code> keyed by child key (<code
            >&#123; notes: 2 &#125;</code
          >).
        </p>
      </div>
      <div class="feature-card">
        <h3><code>f.tabs(shape, options)</code></h3>
        <p>
          Organizes fields into tabbed panels without nesting data keys.
          <code>defaultTab</code> picks the tab shown first.
        </p>
      </div>
      <div class="feature-card">
        <h3><code>f.section(title, shape)</code></h3>
        <p>
          Groups fields under a visual fieldset or section header. Pass
          <code>&#123; title, description &#125;</code> instead of the title to add a description.
          Also the way to name a tab, a panel or a step.
        </p>
      </div>
      <div class="feature-card">
        <h3><code>f.accordion(shape, options)</code></h3>
        <p>
          Collapsible panels, one per child.
          <code>defaultOpen</code> sets whether they start open (a panel's own
          <code>defaultOpen</code> wins). The open panels live in the controller.
        </p>
      </div>
      <div class="feature-card">
        <h3><code>f.split(shape, options)</code></h3>
        <p>
          Panes side by side (or stacked) with
          <code>ratio: [a, b]</code>, <code>orientation: 'horizontal' | 'vertical'</code> and
          <code>gap</code>.
        </p>
      </div>
      <div class="feature-card">
        <h3><code>f.steps(shape, options)</code></h3>
        <p>
          A multi-step wizard (<code>f.wizard</code> is an alias), one step per child.
          <code>validateOnNext</code> (default <code>true</code>) checks a step before moving past
          it.
        </p>
      </div>
    </div>
    <p>
      Every layout container also accepts <code>label</code>, <code>title</code> and
      <code>description</code> in its options. A container can hold fields, other containers,
      <code>f.when</code> branches and UI-only nodes.
    </p>

    <CodeBlock title="spatial-layouts.ts" language="typescript" :code="spatialLayoutSnippet" />
  </section>

  <!-- 3. UI-Only Nodes -->
  <section id="ui-only-nodes" class="docs-section">
    <h2>UI-Only Nodes (Non-Data Elements)</h2>
    <p>
      Include titles, callouts, spacers, computed displays, and trigger buttons inside the form
      tree. These nodes are rendered in the UI tree (<code>toFormTree()</code>) but are
      <strong>automatically stripped</strong> from validation and output types.
    </p>

    <div class="widget-table-wrapper">
      <table class="widget-table">
        <thead>
          <tr>
            <th>Helper Function</th>
            <th>Node Kind</th>
            <th>Description</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><code>f.heading(text, level?)</code></td>
            <td><code>heading</code></td>
            <td>
              Typography heading; <code>level</code> defaults to 2 (<code
                >&lt;ui-struct-form&gt;</code
              >
              renders levels 1, 2 and 4 as <code>h1</code>, <code>h2</code> and <code>h4</code>, any
              other as <code>h3</code>)
            </td>
          </tr>
          <tr>
            <td><code>f.text(content)</code></td>
            <td><code>text</code></td>
            <td>Informational paragraphs or notes</td>
          </tr>
          <tr>
            <td><code>f.alert({ title, message, tone })</code></td>
            <td><code>alert</code></td>
            <td>
              Callout banner with
              <code>info | warning | error | success | neutral</code>
              (default <code>info</code>)
            </td>
          </tr>
          <tr>
            <td><code>f.divider()</code></td>
            <td><code>divider</code></td>
            <td>Horizontal visual separator</td>
          </tr>
          <tr>
            <td><code>f.spacer(size?)</code></td>
            <td><code>spacer</code></td>
            <td>
              Blank space; a number is pixels, a string any CSS length (default <code>1em</code>)
            </td>
          </tr>
          <tr>
            <td>
              <code>f.computedDisplay(formulaOrFn, &#123; label? &#125;)</code>
            </td>
            <td><code>computedDisplay</code></td>
            <td>
              Reactive read-only computed value evaluated against live form values (a formula string
              or a function of the values)
            </td>
          </tr>
          <tr>
            <td>
              <code>f.button(&#123; label, action, variant? &#125;)</code>
            </td>
            <td><code>button</code></td>
            <td>
              Action or submit trigger button: <code>action</code> is <code>'submit'</code> or a
              function. <code>variant</code> defaults to <code>secondary</code>.
            </td>
          </tr>
          <tr>
            <td><code>f.slot(name)</code></td>
            <td><code>slot</code></td>
            <td>
              A named place for your own markup: the renderer puts the host element's children with
              <code>slot="name"</code> there
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <CodeBlock title="ui-only-nodes.ts" language="typescript" :code="uiOnlySnippet" />
  </section>

  <!-- 4. Conditional Rendering -->
  <section id="conditional-rendering" class="docs-section">
    <h2>Conditional Rendering &amp; Validation Coupling</h2>
    <p>
      Use
      <code>f.when(condition, branchShape, elseShape?, options?)</code> to mount or unmount form
      fields based on other field values.
      <code>f.unless(condition, branchShape, elseShape?, options?)</code> is the same with the
      condition inverted:
    </p>
    <ul>
      <li>
        <strong>Formula String</strong>: e.g.
        <code>f.when('accountType == "business"', { ... })</code> using the built-in AST expression
        evaluator. A bare name is a sibling; <code>$root</code>, <code>$parent</code>,
        <code>$item</code>, <code>$index</code> and <code>$values</code> reach outward. Besides
        operators it has list functions over a list field's rows: <code>pluck(list, "path")</code>,
        <code>some(list, "path", value?)</code>, <code>every(...)</code> and
        <code>count(list, "path"?, value?)</code> (<code>"bins[].hazard"</code> fans out over nested
        lists).
      </li>
      <li>
        <strong>Typed Predicate</strong>: e.g.
        <code>f.when((values) => values.score &lt; 5, { ... })</code>. A predicate that throws
        counts as false.
      </li>
      <li>
        <strong>Rule object</strong>: serializable, e.g.
        <code>&#123; field: 'total', op: '&gt;=', value: 50 &#125;</code>
        (ops:
        <code
          >== != &gt; &gt;= &lt; &lt;= contains not_contains in not_in startsWith endsWith isEmpty
          isNotEmpty</code
        >), or <code>&#123; and: [...] &#125;</code>, <code>&#123; or: [...] &#125;</code>,
        <code>&#123; not: cond &#125;</code>. A boolean works too.
      </li>
      <li>
        <strong>Coupled Validation</strong>: Inactive fields skip validation automatically. When
        hidden, they are not required and are omitted from parsed results, unless the
        <code>keepHidden: true</code> option asks to carry their values along (still unvalidated).
        Fields of a conditional are exported as optional.
      </li>
      <li>
        <strong>Unique keys</strong>: layouts and conditional branches share their struct's keys, so
        declaring the same key twice in one <code>f.struct</code> throws. The one exception is a key
        repeated in the <code>when</code> and the <code>else</code> of the same conditional.
      </li>
    </ul>
    <CodeBlock title="conditional-branches.ts" language="typescript" :code="conditionalSnippet" />
  </section>

  <!-- 5. Collection Views -->
  <section id="collection-views" class="docs-section">
    <h2>Collection Widgets (Table, List, Cards, Tags, Tabs, Combobox)</h2>
    <p>
      An array's UI presentation is a widget, passed to
      <code>f.field(s.array(...), &#123; widget &#125;)</code> by one of the collection builders.
      These replace the removed <code>f.array(...).asTable()</code> / <code>.asTags()</code> family.
    </p>
    <div class="features-grid">
      <div class="feature-card">
        <h3><code>f.table(config)</code></h3>
        <p>
          Renders items as a data table: <code>columns</code> (<code
            >key, label, width, sortable, align, computed</code
          >), <code>sortable</code>, footer <code>aggregations</code> (<code
            >sum, avg, min, max, count</code
          >), <code>allowAdd</code>, <code>allowRemove</code>, <code>addLabel</code>,
          <code>virtual</code>.
        </p>
      </div>
      <div class="feature-card">
        <h3><code>f.list(config)</code></h3>
        <p>
          Repeater list with item headers (<code>itemTitle</code>, <code>itemSubtitle</code>, a
          property name or a <code>&#123;name&#125;</code> template), <code>allowAdd</code>,
          <code>allowRemove</code>, <code>minItems</code>, <code>maxItems</code>. The config also
          has <code>reorderable</code> and <code>collapsible</code>, which
          <code>&lt;ui-struct-form&gt;</code> does not apply.
        </p>
      </div>
      <div class="feature-card">
        <h3><code>f.cards(config)</code></h3>
        <p>
          Responsive card grid for complex item structs: the list options plus
          <code>columns</code> and <code>gap</code>.
        </p>
      </div>
      <div class="feature-card">
        <h3><code>f.tags(config)</code></h3>
        <p>
          Compact tag or chip collection for primitive arrays:
          <code>creatable</code>, <code>maxTags</code>.
        </p>
      </div>
      <div class="feature-card">
        <h3><code>f.tabsWidget(config)</code></h3>
        <p>
          Presents array items as tabbed panels (<code>tabTitle</code>, <code>allowAdd</code>,
          <code>allowRemove</code>). Named <code>tabsWidget</code> so it does not clash with the
          <code>f.tabs</code> layout.
        </p>
      </div>
      <div class="feature-card">
        <h3><code>f.combobox(config)</code></h3>
        <p>
          Searchable selection control (<code>searchable</code>,
          <code>creatable</code>, <code>multiple</code>, <code>placeholder</code>,
          <code>virtual</code>) for a string or an array of values.
        </p>
      </div>
    </div>
    <p>
      Table and list rows are edited through a row dialog that works on a draft of the row (<code
        >controller.scoped(listPath, index)</code
      >), so a <code>f.when</code> inside a row reacts live. <code>virtual</code> and
      <code>pagination</code> on <code>f.field</code> pair with a
      <a href="#data-sources">data source</a> for large or remote lists.
    </p>
    <CodeBlock title="collection-widgets.ts" language="typescript" :code="collectionViewSnippet" />
  </section>

  <!-- 6. Headless Form Controller -->
  <section id="headless-controller" class="docs-section">
    <h2>Headless Form Controller</h2>
    <p>
      A framework-agnostic reactive controller that manages path-based mutations, dirty/touched
      states, multi-step wizards, and collection array helpers:
    </p>
    <CodeBlock title="form-controller.ts" language="typescript" :code="controllerSnippet" />
    <div class="widget-table-wrapper">
      <table class="widget-table">
        <thead>
          <tr>
            <th>Area</th>
            <th>API</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Options</td>
            <td>
              <code>initialValues</code>, <code>onSubmit</code>,
              <code>onChange(values, path)</code>,
              <code>onStepError(containerId, stepKey, errors)</code>,
              <code>validateOnChange</code> (set it to <code>false</code> to only clear a field's
              error on write and validate on demand)
            </td>
          </tr>
          <tr>
            <td>Values</td>
            <td>
              <code>getValues()</code>, <code>getValue(path)</code>,
              <code>setValue(path, value)</code>, <code>setValues(patch)</code>,
              <code>reset(values?)</code> (also forgets errors and touched fields, and makes the
              values the new baseline for <code>dirty</code>). Paths accept
              <code>orders[1].sku</code> and <code>orders.1.sku</code>.
            </td>
          </tr>
          <tr>
            <td>Validation</td>
            <td>
              <code>validate()</code>, <code>validatePath(path)</code>,
              <code>validateStep(index, containerId?)</code>, <code>getErrors()</code>,
              <code>getFieldError(path)</code>,
              <code>setErrors(&#123; path: [messages] &#125;)</code>
              (e.g. from a server), <code>isValid()</code>, <code>isFieldTouched(path)</code>.
              Form-level messages are under the <code>_root</code> key.
            </td>
          </tr>
          <tr>
            <td>Steps</td>
            <td>
              <code>getCurrentStep()</code>, <code>getStep(id?)</code>,
              <code>getTotalSteps(id?)</code>, <code>nextStep(id?)</code>,
              <code>prevStep(id?)</code>, <code>setStep(i, id?)</code> /
              <code>goToStep(i, id?)</code>, <code>getStepErrors(id)</code>. The step methods take
              an optional container id; without it they address the first <code>f.steps</code>. They
              return whether the move happened. A move forward checks every step on the way unless
              <code>validateOnNext: false</code>.
            </td>
          </tr>
          <tr>
            <td>Tabs &amp; accordions</td>
            <td>
              <code>getTab(id)</code>, <code>setTab(id, key)</code>, <code>isOpen(id, panel)</code>,
              <code>setOpen(id, panel, open)</code>,
              <code>toggleOpen(id, panel)</code>
            </td>
          </tr>
          <tr>
            <td>Lists</td>
            <td>
              <code>arrayPush</code>, <code>arrayRemove</code>, <code>arrayMove</code>,
              <code>arrayDuplicate</code>
            </td>
          </tr>
          <tr>
            <td>Row drafts</td>
            <td>
              <code>scoped(listPath, index?)</code> returns a controller for one row (a new row when
              <code>index</code> is omitted). Edits stay in the draft until
              <code>commit()</code> validates the row and writes it back;
              <code>discard()</code> drops it. Conditions and <code>$root</code> references see the
              whole form.
            </td>
          </tr>
          <tr>
            <td>State</td>
            <td>
              <code>getState()</code> (values, errors, touched, dirty, isValid, isSubmitting,
              currentStep, totalSteps, activeSteps, activeTabs, openPanels, stepErrors, tree),
              <code>subscribe(fn)</code>
              (called once straight away, then on every change),
              <code>watch(fn)</code> (every change, without building the state) and
              <code>onValueChange(fn)</code> (the path of each <code>setValue</code>); these three
              return an unsubscribe function. Also <code>getTree()</code>.
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p>
      Without a controller,
      <code>f.resolveState(schema, values?, context?)</code> (the same as
      <code>schema.toFormTree(values)</code>) gives the resolved tree for a set of values, and
      <code>schema.parse(values)</code> / <code>safeParse</code> validate it.
      <code>f.struct('Name', shape)</code> names a form struct. <code>form</code> is exported as an
      alias of <code>f</code>.
    </p>
  </section>

  <!-- 6b. Data sources -->
  <section id="data-sources" class="docs-section">
    <h2>Data Sources (HTTP &amp; Provider)</h2>
    <p>
      A field's <code>dataSource</code> option makes its choices (a combobox, select or tags) or its
      rows (a table or list) come from a request instead of the schema. The config is plain data, so
      it survives serialization; the renderer does the fetching.
    </p>
    <ul>
      <li>
        <strong>HTTP</strong>:
        <code
          >&#123; type: 'http', url, method?: 'GET' | 'POST', headers?, query?, body?,
          responseItemsPath?, responseTotalPath?, responseNextCursorPath?, valueKey?, labelKey?,
          descriptionKey? &#125;</code
        >
      </li>
      <li>
        <strong>Provider</strong>:
        <code>&#123; type: 'provider', key, params? &#125;</code>
        calls a function you register by <code>key</code> (see
        <a href="#collidor-ui-form">the element</a>).
      </li>
      <li>
        <strong>Tokens</strong>: strings in <code>url</code>, <code>query</code>,
        <code>headers</code>, <code>body</code> and <code>params</code> may use
        <code>$values.field</code> (also <code>$root</code>, <code>$parent</code>,
        <code>$item</code>, <code>$index</code>) and the paging tokens <code>$search</code>,
        <code>$page</code>, <code>$pageSize</code>, <code>$cursor</code>.
      </li>
      <li>
        <strong>Cascading</strong>: every <code>$values.x</code> token becomes an entry in
        <code>dependsOn</code> (you can also list them yourself). When such a field changes, the
        dependent field's value is cleared and its source is fetched again.
      </li>
      <li>
        <strong>Paging</strong>: <code>pagination</code> is
        <code>&#123; mode: 'pages' | 'infinite' | 'cursor', pageSize? &#125;</code>
        (a number is the page size in <code>pages</code> mode; <code>pageSize</code> defaults to 50)
        and <code>virtual</code> is <code>true</code> or
        <code>&#123; enabled, itemHeight?, overscan?, viewportHeight?, threshold? &#125;</code>
        (defaults: <code>40</code>, <code>5</code>, <code>'320px'</code>, <code>100</code>).
      </li>
    </ul>
    <CodeBlock title="data-sources.ts" language="typescript" :code="dataSourceSnippet" />
    <Callout type="info" title="Static cascading choices">
      For choices that depend on another field but need no request, use the
      <code>options</code> option's <code>&#123; by, map &#125;</code>
      form shown under Reactive field options.
    </Callout>
  </section>

  <!-- 7. Native UI Form Component -->
  <section id="collidor-ui-form" class="docs-section">
    <h2>Native <code>&lt;ui-struct-form&gt;</code> Integration</h2>
    <p>
      The <code>&lt;ui-struct-form&gt;</code> Web Component is provided by
      <router-link to="/ui-forms"><code>@collidor/ui-forms</code></router-link
      >, which renders <code>@collidor/struct</code> form trees with
      <router-link to="/ui"><code>@collidor/ui</code></router-link> components. Import
      <code>@collidor/ui-forms</code> once to register the element.
    </p>
    <CodeBlock title="SettingsForm.vue" language="vue" :code="collidorUiSnippet" />
    <div class="widget-table-wrapper">
      <table class="widget-table">
        <thead>
          <tr>
            <th>Member</th>
            <th>What it does</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <code>schema</code> (property),
              <code>fields</code>
            </td>
            <td>
              A <code>f.struct</code> (or anything with <code>toFormTree</code>), or a plain
              <code>StructFormField[]</code>.
            </td>
          </tr>
          <tr>
            <td><code>values</code>, <code>errors</code></td>
            <td>
              Read / write the current values, and the error message per field path (set it to show
              server-side errors).
            </td>
          </tr>
          <tr>
            <td>
              <code>controller</code>
            </td>
            <td>
              Hand over a controller from
              <code>f.createController</code> to drive the form yourself (or read the one the
              element created).
            </td>
          </tr>
          <tr>
            <td>
              <code>submit-label</code>, <code>bordered</code>, <code>dense</code>,
              <code>loading</code>, <code>layout</code> (<code>stacked</code> | <code>grid</code>),
              <code>aria-label</code>
            </td>
            <td>
              Attributes. <code>submit-label</code> defaults to <code>Submit</code>; an empty one
              hides the button.
            </td>
          </tr>
          <tr>
            <td>
              <code>baseUrl</code>, <code>fetchInterceptor</code>,
              <code>dataProviders</code>
            </td>
            <td>Properties for <a href="#data-sources">data sources</a>.</td>
          </tr>
          <tr>
            <td><code>components</code></td>
            <td><a href="#custom-components">Custom components</a>.</td>
          </tr>
          <tr>
            <td>
              <code>submit()</code>, <code>validate()</code>, <code>validateStep(index)</code>,
              <code>getFieldValue(key)</code>,
              <code>setFieldValue(key, value)</code>
            </td>
            <td>
              Imperative API. <code>submit()</code> validates and fires
              <code>ui-form-submit</code> or <code>ui-form-invalid</code>.
            </td>
          </tr>
          <tr>
            <td>Events</td>
            <td>
              <code>ui-form-change</code>
              (<code>&#123; fieldKey, fieldValue, values &#125;</code>),
              <code>ui-form-submit</code>
              (<code>&#123; values &#125;</code>, the parsed output),
              <code>ui-form-invalid</code>
              (<code>&#123; errors, values &#125;</code>), <code>ui-form-loading</code> (a data
              source starts or ends a request), <code>ui-form-step-error</code> (a step was
              refused).
            </td>
          </tr>
          <tr>
            <td>Light DOM slots</td>
            <td>
              Children with <code>slot="header"</code> and <code>slot="actions"</code> have fixed
              places; any other name fills the matching <code>f.slot(name)</code>.
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p>
      Event names and types are exported (<code>FORM_EVENTS</code>,
      <code>UIStructFormEventMap</code>). Which settings each widget and layout honours, how errors
      are placed and how rows are edited is in the
      <router-link to="/ui-forms"><code>@collidor/ui-forms</code></router-link>
      documentation.
    </p>
    <Callout type="info" title="Live Workbench">
      The <router-link to="/struct/playground">Live Workbench</router-link> lets you inspect the
      form tree for any schema.
    </Callout>
  </section>

  <!-- 8. Custom components -->
  <section id="custom-components" class="docs-section">
    <h2>Custom Components</h2>
    <p>
      <code>f.custom(&#123; name, default?, config? &#125;)</code> only names a widget and carries
      plain-data <code>config</code>; the renderer decides what it looks like. Register components
      on <code>&lt;ui-struct-form&gt;.components</code>: a component is picked by the widget's
      <code>as</code> prop, by the <code>name</code> of a <code>custom</code> widget, or by the name
      of any built-in widget kind (which then replaces it). A component is a function that mounts
      into a container (and may return a cleanup), or the tag of a custom element. Without a
      registered component the <code>default</code> widget is rendered, or a plain text input.
    </p>
    <CodeBlock title="custom-components.ts" language="typescript" :code="customComponentSnippet" />
  </section>
</template>

<style scoped>
.docs-section {
  margin-bottom: 3.236em;
}

.section-badge {
  display: inline-block;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 0.25em 0.75em;
  border-radius: var(--ui-radius-sm, 4px);
  background: var(--ui-color-primary, oklch(0.65 0.18 150));
  color: #000;
  margin-bottom: 0.8em;
}

.features-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 1.236em;
  margin: 1.618em 0;
}

.feature-card {
  background: var(--ui-color-surface-elevated, oklch(0.18 0.02 260));
  border: 1px solid var(--ui-color-border, oklch(0.26 0.02 260));
  border-radius: var(--ui-radius-md, 8px);
  padding: 1.236em;
}

.feature-card h3 {
  margin-top: 0;
  font-size: 1rem;
  color: var(--ui-color-primary-light, oklch(0.8 0.15 150));
}

.feature-card p {
  margin-bottom: 0;
  font-size: 0.88rem;
  color: var(--ui-color-text-muted, oklch(0.7 0.02 260));
  line-height: 1.5;
}

.widget-table-wrapper {
  margin: 1.618em 0;
  overflow-x: auto;
}

.widget-table {
  width: 100%;
  border-collapse: collapse;
  background: var(--ui-color-surface-elevated, oklch(0.16 0.02 260));
  border-radius: var(--ui-radius-md, 8px);
  overflow: hidden;
  font-size: 0.9rem;
}

.widget-table th,
.widget-table td {
  padding: 0.618em 1em;
  text-align: left;
  border-bottom: 1px solid var(--ui-color-border, oklch(0.25 0.02 260));
}

.widget-table th {
  background: var(--ui-card-header-bg, oklch(0.2 0.02 260));
  font-weight: 600;
  color: var(--ui-color-text, #ffffff);
}
</style>
