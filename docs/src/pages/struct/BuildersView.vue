<script setup lang="ts">
import CodeBlock from "../../components/CodeBlock.vue";
import Callout from "../../components/Callout.vue";

const primitivesSnippet = `import { s } from '@collidor/struct'

// Scalar primitives
const str = s.string()
const num = s.number()           // finite numbers only (NaN / ±Infinity are rejected)
const int = s.integer()          // same as s.number().integer()
const bool = s.boolean()
const date = s.date()            // validates Date objects (and rejects invalid dates)
const big = s.bigint()           // validates bigint primitives
const nil = s.null()
const anyVal = s.any()
const unk = s.unknown()          // alias of s.any()

// Optionality, nullability and defaults work on every schema
const a = s.string().optional()  // string | undefined
const b = s.string().nullable()  // string | null
const c = s.string().nullish()   // string | null | undefined
const d = s.number().default(10) // missing value becomes 10; default may be a function
const e = s.optional(s.number(), 5) // helper form: optional with a default
const f2 = s.nullable(s.number())   // helper forms: s.optional / s.nullable / s.nullish`;

const stringsSnippet = `// String validation rules and fluent sanitizers
const username = s.string()
  .trim()                   // sanitizer: trims whitespace before the rules run
  .toLowerCase()            // sanitizer: normalizes casing (also .toUpperCase())
  .min(3, 'Too short')      // min length with custom message
  .max(30, 'Too long')      // max length
  .regex(/^[a-z0-9_]+$/)    // pattern check (RegExp or string)

const code = s.string().length(6)         // exact length
const required = s.string().nonempty()    // at least one character

// Format shortcuts (each accepts an optional custom message)
const email = s.string().trim().email('Invalid email address')
const profileUrl = s.string().url('Must be a valid URL')   // anything new URL() accepts
const token = s.string().uuid('Must be a valid UUID')
const createdAt = s.string().datetime()                    // ISO 8601 date-time string

// Formats that mainly drive form widgets / JSON Schema \`format\`
const secret = s.string().password()
const upload = s.string().file()
const swatch = s.string().format('color')  // 'email' | 'url' | 'uuid' | 'datetime' | 'date' | 'password' | 'file' | 'color' | 'json' | any string`;

const numbersSnippet = `// Number constraints and precision rules
const score = s.number()
  .min(0)
  .max(100)
  .step(0.5) // value must be a multiple of step

const percent = s.number().between(0, 100)      // min + max in one call
const count = s.integer().positive()            // > 0
const index = s.integer().nonnegative()         // >= 0
const debt = s.number().negative()              // < 0

// BigInt and Date have their own bounds
const supply = s.bigint().nonnegative().max(1000n)
const startsAt = s.date().min('2026-01-01').max(new Date('2030-01-01'))

// Coercion: converts raw input before validating (the input type becomes unknown)
const coercedNum = s.coerce.number()   // "42" -> 42
const coercedDate = s.coerce.date()    // "2026-10-03" -> Date object
const coercedBool = s.coerce.boolean() // uses Boolean(): "true" | 1 -> true, but "false" -> false, any other non-empty string -> true
// also: s.coerce.string(), s.coerce.bigint()`;

const structsSnippet = `// Object structs with shape inheritance and manipulation
const BaseEntity = s.struct({
  id: s.string().uuid(),
  createdAt: s.date().default(() => new Date()),
  updatedAt: s.date().default(() => new Date())
})

// Extend creates a new schema with additional fields (refinements are kept)
const UserProfile = BaseEntity.extend({
  displayName: s.string().min(2),
  bio: s.optional(s.string().max(280))
})

// Pick / Omit subsets (return fresh structs: refinements and strictness are not carried over)
const PublicUser = UserProfile.pick('displayName', 'bio')
const CreateInput = UserProfile.omit('id', 'createdAt', 'updatedAt')

// Make all fields optional for PATCH endpoints (defaults are dropped)
const UpdatePatch = UserProfile.partial()

// Unknown keys are stripped by default; choose another policy explicitly
const Strict = UserProfile.strict()           // unknown keys are an error
const Loose = UserProfile.passthrough()       // unknown keys are kept

// Named structs identify a component (used by capabilities and DDL table names)
const Position = s.struct('Position', { x: s.number(), y: s.number() })
// equivalent: s.struct({ x: s.number(), y: s.number() }).named('Position')`;

const collectionsSnippet = `// Arrays with length constraints
const tags = s.array(s.string().toLowerCase())
  .min(1, 'At least 1 tag required')
  .max(10, 'At most 10 tags allowed')

// Positional typed Tuples
const coordinates = s.tuple([
  s.number().min(-90).max(90),   // Latitude
  s.number().min(-180).max(180)  // Longitude
])

// Key-Value Dictionary Records: s.record(valueSchema, keySchema?)
const scores = s.record(s.number())                       // Record<string, number>
const shortKeys = s.record(s.number(), s.string().min(2)) // keys are validated too`;

const unionsSnippet = `// Strict enums (accepts primitives or LiteralSchema items)
const Status = s.enum(['draft', 'published', 'archived'] as const)
const Labelled = Status.labels({ draft: 'Draft', published: 'Live' }) // display labels for forms

// Interop between enums and literals
const DraftLiteral = Status.literals.draft        // LiteralSchema<'draft'>
const PublishedLiteral = Status.literal('published')
const allLiterals = Status.toLiterals()           // tuple of LiteralSchema
const SingleEnum = s.literal('ACTIVE').toEnum()   // EnumSchema<readonly ['ACTIVE']>

// Discriminated union: 2nd arg is typesafe & autocompletes shared Literal/Enum keys
const Event = s.oneOf(
  [
    s.struct({ type: s.literal('click'), x: s.number(), y: s.number() }),
    s.struct({ type: s.literal('keypress'), key: s.string() }),
  ],
  'type',
)
const clickVariant = Event.getVariant('click')
Event.discriminatorValues // ['click', 'keypress']

// Same thing with s.discriminatedUnion(discriminator, variants)
const Event2 = s.discriminatedUnion('type', [
  s.struct({ type: s.literal('click'), x: s.number() }),
  s.struct({ type: s.literal('keypress'), key: s.string() }),
])

// Exhaustive enum-driven discriminated union (auto-injects missing discriminator literals)
const EventType = s.enum(['click', 'keypress'] as const)
const ExhaustiveEvent = EventType.discriminatedUnion('type', {
  click: { x: s.number(), y: s.number() },
  keypress: s.struct({ key: s.string() }),
})

// Untagged union (omit 2nd arg — tries variants in order)
const StringOrNumber = s.oneOf([s.string(), s.number()])`;

const modifiersSnippet = `// Custom Business Rules (.refine)
// The check may return boolean | string (message) | { message, path } | an array of those, or a Promise of them
const PasswordForm = s.struct({
  password: s.string().min(8),
  confirmPassword: s.string()
}).refine(
  (data) => data.password === data.confirmPassword,
  { message: 'Passwords do not match', path: ['confirmPassword'] } // or just a message string
)

// Data Transformation (.transform) — may be async
const PriceWithTax = s.number().transform((price) => ({
  subtotal: price,
  tax: Math.round(price * 0.2 * 100) / 100,
  total: Math.round(price * 1.2 * 100) / 100
}))

// Chain schemas: the output of the first feeds the input of the second
const TrimmedLength = s.string().transform((v) => v.trim()).pipe(s.string().min(3))
// also: s.pipe(a, b)

// Rich Metadata Annotation
const TitleField = s.string()
  .label('Title')                                   // short display name
  .describe('Blog post headline')                   // description (alias of .description())
  .meta({ widget: 'textarea', placeholder: 'Enter an engaging title...' })`;

const parsingSnippet = `import { s, type Infer, type InferInput } from '@collidor/struct'

const Signup = s.struct({
  email: s.string().email(),
  age: s.coerce.number().integer().min(18),
})

type SignupOutput = Infer<typeof Signup>      // { email: string; age: number }
type SignupInput = InferInput<typeof Signup>  // { email: string; age: unknown }

// parse() returns the typed output or throws StructValidationError
const ok = Signup.parse({ email: 'ada@example.com', age: '21' }) // age -> 21

// safeParse() never throws
const res = Signup.safeParse({ email: 'nope', age: 12 })
if (!res.success) {
  res.issues           // [{ path: ['email'], message, code }, ...]
  res.error.flatten()  // { formErrors: [], fieldErrors: { email: [...], age: [...] } }
  res.error.format()   // { _errors: [], email: { _errors: [...] }, age: { _errors: [...] } }
}

// Async variants are required when a refinement or transform returns a Promise
const checked = await Signup.safeParseAsync({ email: 'ada@example.com', age: 30 })

// Defaults, serialization and AST round-trips
Signup.createDefault()                       // a fully populated starting value
const json = Signup.serialize({ email: 'ada@example.com', age: 30 }) // validated JSON string
Signup.deserialize(json)                     // JSON string -> validated value
const descriptor = Signup.toJSON()           // plain, serializable AST descriptor
const rebuilt = s.fromDescriptor(descriptor) // descriptor -> executable schema again`;

const dynamicSnippet = `import { s, StructBuilder, inferWidget } from '@collidor/struct'

// A mutable editor for schemas assembled at runtime (e.g. a visual form designer)
const builder = new StructBuilder('Survey')
  .addField('name', s.string().min(2), { label: 'Your name', placeholder: 'Ada' })
  .addField('rating', s.number().integer().min(1).max(5), { default: 3 })
  .addField('comment', s.string(), { required: false })
  .reorderFields(['rating', 'name'])   // listed fields first, the rest keep their order

builder.renameField('comment', 'notes')
builder.setFieldDefault('rating', 4)
builder.removeField('notes')

const Survey = builder.build()           // immutable StructSchema
const descriptor = builder.toJSON()      // AST descriptor, storable as JSON
const jsonSchema = builder.toJSONSchema()

// Start from an existing schema or a stored descriptor
const editable = Survey.toBuilder()
const restored = StructBuilder.fromJSON(descriptor)

// Suggested widget + props for any field descriptor (what form renderers use)
inferWidget(Survey.shape.rating.descriptor)  // { widget: 'number', props: { min: 1, max: 5 } }`;

const capabilitiesSnippet = `import {
  s, hasComponent, satisfies, extractComponents, StandardComponents,
} from '@collidor/struct'

// A component is a named struct. Objects carry it under a property with the same name
// (lower- or upper-case first letter: \`position\` or \`Position\`).
const Position = s.struct('Position', { x: s.number(), y: s.number() })
const Health = s.struct('Health', { hp: s.number() })

const entity = { position: { x: 1, y: 2 }, health: { hp: 10 } }

hasComponent(entity, Position)            // true  (non-throwing check)
satisfies(entity, Position, Health)       // true  (all components present and valid)
extractComponents(entity, Position)       // { x: 1, y: 2 } — validated, throws ComponentResolutionError otherwise
extractComponents(entity, Position, Health) // { position: { x: 1, y: 2 }, health: { hp: 10 } }

// The same checks work on schemas / descriptors, not only on runtime objects
const Hero = s.struct({ position: Position, health: Health })
hasComponent(Hero, Position)              // true

// Ready-made components: Position, Health, Velocity, Combatant
StandardComponents.Velocity               // s.struct('Velocity', { vx, vy })`;

const utilitiesSnippet = `import { generateDefaultValue, cloneDescriptor, s } from '@collidor/struct'

// Default value for any descriptor (honours .default(), .optional(), min bounds, first enum value...)
generateDefaultValue(s.number().min(5).descriptor) // 5

// Deep-clone a descriptor, preserving functions (default factories), RegExp and Date
const copy = cloneDescriptor(s.string().regex(/^a/).descriptor)`;
</script>

<template>
  <section id="primitives" class="docs-section">
    <h2>Primitives &amp; Scalar Types</h2>
    <p>
      Construct primitive validators with built-in type inference. Every schema can be made
      optional, nullable or defaulted:
    </p>
    <CodeBlock title="primitives.ts" language="typescript" :code="primitivesSnippet" />
  </section>

  <section id="strings" class="docs-section">
    <h2>String Rules &amp; Sanitizers</h2>
    <p>
      Strings support both validation rules (length, format) and seamless data sanitizers (trimming,
      casing normalization):
    </p>
    <CodeBlock title="strings.ts" language="typescript" :code="stringsSnippet" />
  </section>

  <section id="numbers" class="docs-section">
    <h2>Number Rules &amp; Coercions</h2>
    <p>
      Validate numerical bounds, integer precision, bigint and date ranges, and coerce raw input via
      <code>s.coerce.*</code>:
    </p>
    <CodeBlock title="numbers.ts" language="typescript" :code="numbersSnippet" />
  </section>

  <section id="structs" class="docs-section">
    <h2>Structs &amp; Objects</h2>
    <p>
      Define object structures with descriptors, defaults, and composable operations like
      <code>extend</code>, <code>pick</code>, <code>omit</code>, <code>partial</code>,
      <code>strict</code> and <code>passthrough</code>:
    </p>
    <CodeBlock title="structs.ts" language="typescript" :code="structsSnippet" />
  </section>

  <section id="collections" class="docs-section">
    <h2>Arrays, Tuples &amp; Records</h2>
    <p>
      Type-safe collections with element validation, array length bounds, fixed-length positional
      tuples, and string-keyed records (<code>s.record(valueSchema, keySchema?)</code>):
    </p>
    <CodeBlock title="collections.ts" language="typescript" :code="collectionsSnippet" />
  </section>

  <section id="unions" class="docs-section">
    <h2>Enums, Literals &amp; Unions</h2>
    <p>
      Represent strict enumerations, literal constants, O(1) discriminated unions (from variant
      arrays or exhaustively from an <code>EnumSchema</code>), and untagged unions:
    </p>
    <CodeBlock title="unions.ts" language="typescript" :code="unionsSnippet" />
  </section>

  <section id="modifiers" class="docs-section">
    <h2>Refinements &amp; Transforms</h2>
    <p>
      Apply custom multi-field validations with <code>.refine()</code>, data pipelines with
      <code>.transform()</code> / <code>.pipe()</code>, and UI metadata annotations with
      <code>.meta()</code>:
    </p>
    <CodeBlock title="modifiers.ts" language="typescript" :code="modifiersSnippet" />
    <Callout type="tip" title="InferInput vs Infer">
      When using <code>.transform()</code> or <code>s.coerce.*</code>, the
      <code>InferInput&lt;T&gt;</code> type represents the accepted raw input shape, while
      <code>Infer&lt;T&gt;</code> represents the transformed output type. Both are type exports of
      <code>@collidor/struct</code> (<code
        >import { type Infer, type InferInput } from '@collidor/struct'</code
      >); there is no <code>s.infer</code>.
    </Callout>
  </section>

  <section id="parsing" class="docs-section">
    <h2>Parsing, Errors &amp; Serialization</h2>
    <p>
      Every schema offers sync and async parsing, structured errors, default-value generation and an
      AST round-trip (<code>toJSON()</code> / <code>s.fromDescriptor()</code>):
    </p>
    <CodeBlock title="parsing.ts" language="typescript" :code="parsingSnippet" />
    <Callout type="info" title="Sync vs async">
      <code>parse</code> / <code>safeParse</code> are synchronous; use <code>parseAsync</code> /
      <code>safeParseAsync</code> when a <code>.refine()</code> or
      <code>.transform()</code> callback returns a Promise.
    </Callout>
  </section>

  <section id="dynamic" class="docs-section">
    <h2>Dynamic Schemas (<code>StructBuilder</code>)</h2>
    <p>
      <code>StructBuilder</code> is a mutable editor for schemas composed at runtime, such as a
      visual form designer. It compiles to an immutable <code>StructSchema</code>, serializes to an
      AST descriptor or JSON Schema, and <code>inferWidget()</code> reports the widget a field would
      render with:
    </p>
    <CodeBlock title="dynamic.ts" language="typescript" :code="dynamicSnippet" />
  </section>

  <section id="capabilities" class="docs-section">
    <h2>Structural Capabilities (Components)</h2>
    <p>
      A <em>named</em> struct acts as a reusable component. <code>hasComponent</code>,
      <code>satisfies</code> and <code>extractComponents</code> test and resolve components on
      runtime objects, struct schemas and descriptors, so entities can be matched by what they carry
      instead of by class:
    </p>
    <CodeBlock title="capabilities.ts" language="typescript" :code="capabilitiesSnippet" />
    <Callout type="info" title="Resolution rules">
      A component is found under its lower- or upper-case-first property name. Finding both is an
      error (<code>ComponentResolutionError</code>), as is finding neither or an invalid payload
      (the validation messages are included).
      <code>CapabilityValidator</code> is deprecated; use <code>hasComponent</code> /
      <code>satisfies</code>.
    </Callout>
  </section>

  <section id="utilities" class="docs-section">
    <h2>Utilities</h2>
    <CodeBlock title="utilities.ts" language="typescript" :code="utilitiesSnippet" />
  </section>
</template>

<style scoped>
.docs-section {
  margin-bottom: 3.236em;
}
</style>
