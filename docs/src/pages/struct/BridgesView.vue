<script setup lang="ts">
import CodeBlock from "../../components/CodeBlock.vue";
import Callout from "../../components/Callout.vue";
import { veeValidateSnippet } from "./veeValidateSnippet";

const standardSchemaSnippet = `import { s } from '@collidor/struct'

const schema = s.struct({
  apiKey: s.string().min(16),
  tier: s.enum(['free', 'pro', 'enterprise'])
})

// Access standard interface
const standard = schema['~standard']
console.log(standard.version) // 1
console.log(standard.vendor)  // 'collidor-struct'

// Execute standard validation (the spec allows a sync or async result, so await it)
const result = await standard.validate({ apiKey: 'abcdef1234567890', tier: 'pro' })
if (result.issues) {
  console.error('Errors:', result.issues) // [{ message, path }, ...]
} else {
  console.log('Passed:', result.value)
}`;

const zodBridgeSnippet = `import { s } from '@collidor/struct'
import { toZod, fromZod } from '@collidor/struct/bridges/zod'
import { z } from 'zod'

// 1. Convert @collidor/struct to Zod (including discriminated unions)
const EventSchema = s.oneOf(
  [
    s.struct({ type: s.literal('click'), x: s.number(), y: s.number() }),
    s.struct({ type: s.literal('keypress'), key: s.string() }),
  ],
  'type',
)

const zodEvent = toZod(EventSchema)
// Produces z.discriminatedUnion('type', [...]) preserving the supported constraints
zodEvent.parse({ type: 'click', x: 10, y: 20 })

// 2. Convert Zod back to @collidor/struct (Zod 4)
const originalZod = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), data: z.string() }),
  z.object({ status: z.literal('err'), message: z.string() }),
])

const convertedStruct = fromZod(originalZod)
// Preserves DiscriminatedUnionSchema (and falls back to UnionSchema if incompatible)
convertedStruct.parse({ status: 'ok', data: 'hello' })`;

const jsonSchemaSnippet = `import { s } from '@collidor/struct'
import { toJSONSchema, fromJSONSchema } from '@collidor/struct/bridges/jsonSchema'

const schema = s.oneOf(
  [
    s.struct({ kind: s.literal('email'), address: s.string().email() }),
    s.struct({ kind: s.literal('sms'), phone: s.string() }),
  ],
  'kind',
)

// Export to JSON Schema (emits oneOf + an OpenAPI-style discriminator)
const jsonSchema = toJSONSchema(schema)
/*
{
  "oneOf": [
    { "type": "object", "properties": { "kind": { "const": "email" }, "address": { "type": "string", "format": "email" } }, "required": ["kind", "address"] },
    { "type": "object", "properties": { "kind": { "const": "sms" }, "phone": { "type": "string" } }, "required": ["kind", "phone"] }
  ],
  "discriminator": { "propertyName": "kind" }
}
*/

// Import JSON Schema back into an executable DiscriminatedUnionSchema
const restoredSchema = fromJSONSchema(jsonSchema)
restoredSchema.parse({ kind: 'sms', phone: '+15551234567' })`;

const axonSnippet = `import { s } from '@collidor/struct'
import { isAssignable, toAxonPort, getAxonDataType } from '@collidor/struct/bridges/axon'

// Check semantic subtyping and port compatibility in Axon graph workflows.
// Kinds are compared, not value ranges: min/max/step on numbers are NOT part of the check.
console.log(isAssignable(s.integer(), s.number()))   // true  (integer widens to number)
console.log(isAssignable(s.number(), s.integer()))   // false (number cannot narrow to integer)
console.log(isAssignable(s.literal('a'), s.string()))// true  (literal widens to its primitive)

// Nullability and optionality must be accepted by the target:
console.log(isAssignable(s.string().nullable(), s.string()))   // false
console.log(isAssignable(s.string(), s.string().nullable()))   // true

// A formatted string only flows into a port with the same (or no) format:
console.log(isAssignable(s.string(), s.string().email()))      // false
console.log(isAssignable(s.string().email(), s.string()))      // true

// Complex structural subtyping:
const detailedUser = s.struct({ id: s.string(), name: s.string(), role: s.string() })
const basicUser = s.struct({ id: s.string(), name: s.string() })

console.log(isAssignable(detailedUser, basicUser)) // true (width subtyping)
console.log(isAssignable(basicUser, detailedUser)) // false

// Describe a port: stable data-type id, descriptor, default and a boolean validator
getAxonDataType(s.array(s.string().email())) // 'array:string:email'
const port = toAxonPort('amount', s.number().min(1), { id: 'node-1/amount' })
port.dataType     // 'number'
port.validate(0)  // false (runs schema.safeParse)`;
</script>

<template>
  <section id="standard-schema" class="docs-section">
    <h2>Standard Schema V1</h2>
    <p>
      <code>@collidor/struct</code> was designed from the ground up to be fully compliant with the
      <a
        href="https://github.com/standard-schema/standard-schema"
        target="_blank"
        rel="noopener noreferrer"
        >Standard Schema V1</a
      >
      specification. This lets any library that accepts a Standard Schema validator consume struct
      schemas without adapter layers (Vee-Validate also has a dedicated adapter, see below):
    </p>
    <CodeBlock title="standard-schema.ts" language="typescript" :code="standardSchemaSnippet" />
  </section>

  <section id="zod-bridge" class="docs-section">
    <h2>Zod Bridge</h2>
    <p>
      Seamlessly interoperate with existing codebases using Zod. The bridge converts in both
      directions:
      <code>toZod</code> builds Zod 4 schemas and <code>fromZod</code> reads them. Zod 3 is not
      supported. <code>zod</code> (<code>^4.6</code>) is an optional peer dependency, needed only
      when you use this bridge.
    </p>
    <CodeBlock title="zod-bridge.ts" language="typescript" :code="zodBridgeSnippet" />
    <Callout type="warning" title="Not every construct round-trips">
      Conversion is best-effort in both directions. Custom <code>.refine()</code> /
      <code>.transform()</code> callbacks, async logic and Zod constructs with no struct equivalent
      cannot be represented exactly. Check the result of <code>fromZod</code> with
      <code>safeParse</code> against your fixtures if you rely on edge cases.
    </Callout>
  </section>

  <section id="json-schema" class="docs-section">
    <h2>JSON Schema Bridge</h2>
    <p>
      <code>toJSONSchema</code> emits plain JSON Schema (no <code>$schema</code> keyword) for
      OpenAPI / Swagger specifications, client generators, or external validation engines;
      <code>fromJSONSchema</code> reads it back into an executable schema:
    </p>
    <CodeBlock title="json-schema.ts" language="typescript" :code="jsonSchemaSnippet" />
    <Callout type="info" title="Output details">
      Tuples are emitted as <code>items: [...]</code> with <code>minItems</code>/<code
        >maxItems</code
      >
      (draft-07 style), dates become <code>{ "type": "string", "format": "date-time" }</code>, and
      <code>.meta()</code> / UI hints land under the custom <code>x-ui</code> keyword. The export is
      lossy: custom refinements and transforms are not representable, and sign helpers such as
      <code>.positive()</code> are not emitted as <code>exclusiveMinimum</code>.
    </Callout>
  </section>

  <section id="axon-bridge" class="docs-section">
    <h2>Axon Graph Subtyping &amp; Lattice</h2>
    <p>
      For distributed computational graphs and Axon node ports, <code>isAssignable</code> calculates
      semantic type lattice compatibility and subtyping:
    </p>
    <CodeBlock title="axon-bridge.ts" language="typescript" :code="axonSnippet" />
    <Callout type="tip" title="Width & Depth Subtyping">
      The Axon bridge checks nullability/optionality, union variance, enum inclusion, array element,
      record value, tuple positional and struct field assignability automatically. Number bounds are
      not compared.
    </Callout>
  </section>

  <section id="vee-validate" class="docs-section">
    <h2>Vee-Validate Adapter</h2>
    <p>
      <code>toVeeValidateSchema</code> wraps any struct as an explicit Vee-Validate typed schema
      (async <code>validate()</code>). It is exported from the package root (there is no separate
      subpath), and <code>vee-validate</code> is an optional peer dependency:
    </p>
    <CodeBlock title="vee-validate.ts" language="typescript" :code="veeValidateSnippet" />
  </section>
</template>

<style scoped>
.docs-section {
  margin-bottom: 3.236em;
}
</style>
