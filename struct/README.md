# @collidor/struct

Modular data structure builder with Standard Schema compliance, JSON Schema / Zod bidirectional bridges, Axon graph port typing, and Vee-Validate form generation.

## Features

- 📐 **Standard Schema V1 Compliant**: Works directly with modern form, validation, and API libraries.
- 🔄 **Bidirectional Bridges**: Interop with **Zod 4** (`toZod`, `fromZod`) and **JSON Schema** (`toJSONSchema`, `fromJSONSchema`).
- ⚡ **Axon Port Subtyping**: Complete graph data type descriptor mapping and subtype compatibility checker (`isAssignable`).
- 📝 **Dynamic UI Form Generation**: Automated field layout and widget inference (`f.*` and `descriptorToFormTree` from `@collidor/struct/form`), plus a runtime schema editor (`StructBuilder`) and a Vee-Validate adapter (`toVeeValidateSchema`).
- 🗄️ **Storage & DDL Migrations**: SQLite/PostgreSQL DDL generation (including normalized main + leaf tables for discriminated unions via `generateDiscriminatedUnionDDL` and `generateSchemaDDL`), SQLite migration scripts with version-path resolution (`SchemaMigrationEngine`), an in-memory entity store and universal edges (`UniversalEdgeEngine`).
- 🧮 **Computed Properties**: Safe in-memory formula evaluation (`parseExpression`, `evaluateExpression`, `ComputedPropertiesEngine`) with AST dependency topological resolution.
- 🧩 **Structural Capabilities**: Named struct components resolved from objects, schemas or descriptors (`hasComponent`, `satisfies`, `extractComponents`).

## Installation

### npm / pnpm / Bun

```bash
npm install @collidor/struct
# or
pnpm add @collidor/struct
# or
bun add @collidor/struct
```

`zod` (^4.6.6) and `vee-validate` (^4) are optional peer dependencies, only needed for the Zod bridge and Vee-Validate usage.

### Deno / JSR

```bash
deno add jsr:@collidor/struct
```

### Node via JSR

```bash
npx jsr add @collidor/struct
# or
pnpm dlx jsr add @collidor/struct
# or
bunx jsr add @collidor/struct
```

Pin the `1.x` line (`jsr:@collidor/struct@^1`) if you are not ready for the form API changes described in
[Upgrading to the next major release](#upgrading-to-the-next-major-release).

## Quick Start

```typescript
import { s, type Infer } from "@collidor/struct";

// Define a schema
const UserSchema = s.struct({
  id: s.string().uuid(),
  name: s.string().min(2).max(50),
  email: s.string().email(),
  age: s.number().positive().optional(),
  tags: s.array(s.string()).default([]),
});

// Validate synchronous or asynchronous
const result = UserSchema.safeParse({
  id: "123e4567-e89b-12d3-a456-426614174000",
  name: "Alykam",
  email: "alykam@example.com",
});

type User = Infer<typeof UserSchema>; // inferred output type (there is no `s.infer`)

if (result.success) {
  console.log("Validated user:", result.data);
} else {
  console.error("Validation issues:", result.issues);
}
```

## Enums, Literals & Discriminated Unions

`EnumSchema` and `LiteralSchema` interoperate seamlessly, and `s.oneOf` supports both untagged unions and O(1) discriminated unions with a typesafe discriminator key as the second argument (round-tripped through Zod, JSON Schema, and SQL DDL):

```typescript
import { s, generateDiscriminatedUnionDDL } from "@collidor/struct";

// Enums accept primitives or literals and expose literal helpers
const Status = s.enum(["draft", "published", "archived"] as const);
const DraftLiteral = Status.literals.draft; // LiteralSchema<"draft">
const SingleEnum = s.literal("ACTIVE").toEnum(); // EnumSchema<readonly ["ACTIVE"]>

// Discriminated union — 2nd argument autocompletes only valid shared Literal/Enum keys
const Event = s.oneOf(
  [
    s.struct({ type: s.literal("click"), x: s.number(), y: s.number() }),
    s.struct({ type: s.literal("keypress"), key: s.string() }),
  ],
  "type",
);

// Exhaustive enum-driven discriminated union (auto-injects discriminator literals)
const EventType = s.enum(["click", "keypress"] as const);
const ExhaustiveEvent = EventType.discriminatedUnion("type", {
  click: { x: s.number(), y: s.number() },
  keypress: s.struct({ key: s.string() }),
});

// Untagged union (omit the discriminator)
const StringOrNumber = s.oneOf([s.string(), s.number()]);

// Normalized SQL DDL (main table + per-variant leaf tables with composite FK)
const ddlStatements = generateDiscriminatedUnionDDL("events", Event, { dialect: "postgres" });
```

## Unified Form Builder (`@collidor/struct/form`)

The `@collidor/struct/form` secondary export unifies spatial layout containers, non-data UI decorators, conditional rendering, and
collection widgets directly inside structure definitions.

`f.*` is exclusively for form concerns (layout, decorators, widgets, controllers). **Data schemas always come from `s.*`**: a raw `s.*`
schema can be used directly as an `f.struct` field and gets a default widget inferred from its type. When you want a specific widget,
wrap the schema with `f.field(schema, { widget })`.

```typescript
import { s } from "@collidor/struct";
import { f } from "@collidor/struct/form";

const OnboardingForm = f.struct({
  banner: f.alert({
    title: "Welcome",
    message: "Fill in your details below",
    tone: "info",
  }),

  // Put two inputs on the same line. Raw s.* schemas use their inferred default widget.
  nameRow: f.row(
    {
      firstName: s.string().min(2),
      lastName: s.string().min(2),
    },
    { gap: "1rem" },
  ),

  accountType: s.enum(["personal", "business"] as const).default("personal"),

  // Conditional branch (validation bypassed when hidden)
  companyInfo: f.when('accountType == "business"', {
    companyName: s.string(),
    vatId: s.string(),
  }),

  // Explicit widget: f.field(schema, { widget })
  bio: f.field(s.string().max(500), { widget: f.textarea().rows(4) }),
  volume: f.field(s.number().min(0).max(100), { widget: f.slider() }),

  // Collections: a collection widget wraps an s.array(...)
  skills: f.field(s.array(s.string()), { widget: f.tags() }),

  submitBtn: f.button({ label: "Create Account", action: "submit" }),
});

// Flat data model: UI-only nodes stripped, layout containers flattened!
const validated = OnboardingForm.parse({
  firstName: "Ada",
  lastName: "Lovelace",
  accountType: "personal",
  bio: "Mathematician",
  volume: 80,
  skills: ["computing", "math"],
});

// Framework-agnostic Headless Form Controller
const controller = f.createController(OnboardingForm, {
  initialValues: validated,
  onSubmit: (values) => console.log("Submitted:", values),
});
```

### Widgets

| Widget factory                                                           | Use with       |
| ------------------------------------------------------------------------ | -------------- |
| `f.textInput()`, `f.textarea().rows(n)`                                  | `s.string()`   |
| `f.numberInput()`, `f.slider()`, `f.range()`                             | `s.number()`   |
| `f.table(config)`, `f.tags(config)`, `f.list(config)`, `f.cards(config)` | `s.array(...)` |
| `f.tabsWidget(config)`, `f.combobox(config)`                             | `s.array(...)` |

`f.text(content)` is unrelated to `f.textInput()`: it stays a display-only informational node.

## Upgrading to the next major release

The form API is being reworked in the next major release. `f.*` becomes form-only, so the data-schema builders that used to live on `f`
are removed, and collection presentation moves from fluent array methods to widgets. If you depend on the current form API, pin
`@collidor/struct` to the `1.x` line until you have migrated.

| Before (1.x)                                   | After                                                                                          |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `f.string()`, `f.number()`, `f.boolean()`, ... | `s.string()`, `s.number()`, `s.boolean()`, ... (raw `s.*` schemas are valid `f.struct` fields) |
| `f.enum([...])`                                | `s.enum([...])`                                                                                |
| `f.optional(x)`                                | `s.optional(x)`                                                                                |
| `f.coerce`                                     | `s.coerce`                                                                                     |
| `f.string().meta({ widget: 'textarea' })`      | `f.field(s.string(), { widget: f.textarea().rows(4) })`                                        |
| `f.array(x).asTable(config)`                   | `f.field(s.array(x), { widget: f.table(config) })`                                             |
| `f.array(x).asTags(config)`                    | `f.field(s.array(x), { widget: f.tags(config) })`                                              |
| `f.array(x).asList(config)`                    | `f.field(s.array(x), { widget: f.list(config) })`                                              |
| `f.array(x).asCards(config)`                   | `f.field(s.array(x), { widget: f.cards(config) })`                                             |

`f.text`, `f.heading`, `f.alert`, `f.divider`, `f.spacer`, `f.button`, `f.row`, `f.grid`, `f.tabs`, `f.section`, `f.steps`, `f.when`
and `f.createController` are unchanged. See the [docs site](https://collidor.github.io/) for the full form guide.

## Computed Properties

Formulas are parsed to an AST and interpreted in memory (no `eval`), so derived values never touch persistence:

```typescript
import { evaluateExpression, ComputedPropertiesEngine } from "@collidor/struct";

evaluateExpression('qty > 5 ? "bulk" : "single"', { qty: 7 }); // "bulk"

const engine = new ComputedPropertiesEngine();
engine.defineComputed("subtotal", "qty * price");
engine.defineComputed("total", "subtotal * (1 + taxRate)"); // dependencies are ordered automatically
engine.computeAll({ qty: 3, price: 10, taxRate: 0.2 }); // { subtotal: 30, total: 36 }
```

## SQL DDL & Migrations

```typescript
import { s, generateStructDDL, SchemaMigrationEngine } from "@collidor/struct";

const V1 = s.struct({ name: s.string() });
const V2 = s.struct({ name: s.string(), active: s.boolean().default(true) });

// Do not declare an `id` field: every table already has `id TEXT PRIMARY KEY`.
generateStructDDL(V2, { tableName: "users", dialect: "postgres" });

// Static engine over descriptors; removed or retyped fields trigger a table-recreation script
const migration = SchemaMigrationEngine.generateMigration(
  "users",
  V1.descriptor,
  V2.descriptor,
  1,
  2,
);
migration.upSql; // ["ALTER TABLE struct_users ADD COLUMN active INTEGER NOT NULL DEFAULT 1;"]
```

## Zod & JSON Schema Interop

```typescript
import { s, toZod, fromZod, toJSONSchema, fromJSONSchema } from "@collidor/struct";
import { z } from "zod"; // Zod 4 (`zod/v4` and `zod/mini` work too)

// Convert struct to a Zod 4 schema
const zodUser = toZod(UserSchema);

// Convert a Zod 4 schema to struct
const zodSchema = z.object({ count: z.number().int().positive() });
const structFromZod = fromZod(zodSchema);

// JSON Schema export and import
const jsonSchema = toJSONSchema(UserSchema);
const structFromJson = fromJSONSchema(jsonSchema);
```

The same functions are also available from the `@collidor/struct/bridges/zod` and `@collidor/struct/bridges/jsonSchema` subpaths, and
`@collidor/struct/bridges/axon` exposes `isAssignable`, `toAxonPort` and `getAxonDataType`. `toJSONSchema` emits plain JSON Schema without a
`$schema` keyword; it is lossy for constructs JSON Schema cannot express (refinements, transforms, sign helpers such as `.positive()`).

### Zod 4 only

`toZod` builds Zod 4 schemas and `fromZod` reads `schema._zod.def`, so both need `zod` 4.6.6 or later. Zod 3 is not supported: `fromZod` throws a
`TypeError` for a Zod 3 schema instead of converting it wrongly.

> **Upgrading (breaking):** `fromZodV3` is removed and `toZod` now returns Zod 4 schemas (the `zod` dependency is `^4.6.7`, the optional peer
> `^4.6.6`). Upgrade `zod` to 4.x, and replace `fromZodV3(schema)` with `fromZod(schema)` after migrating the schema to Zod 4.

What the struct cannot express is dropped rather than guessed: a tuple's rest element, an intersection of anything but two objects (the
left side is kept), the type of a `catchall` (any catchall becomes `passthrough`), and a function default (evaluated once, at conversion).
A struct also has a single `min` and `max`, so when a schema states several (`.min(5).min(1)`), the strictest one is kept, as in Zod.

Where a struct and Zod 4 could differ, they match: a number is finite (`NaN` and `±Infinity` are invalid), an optional field that was not
given is left out of the output instead of being returned as `key: undefined`, and a literal has no default of its own (a missing value is
invalid, and `.default(value)` is how to fill one in).

## License

MIT © [Alykam Burdzaki](https://alykam.com)
