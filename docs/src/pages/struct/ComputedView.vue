<script setup lang="ts">
import CodeBlock from "../../components/CodeBlock.vue";
import Callout from "../../components/Callout.vue";

const formulaSnippet = `import { parseExpression, evaluateAST, evaluateExpression } from '@collidor/struct'

// 1. Parse a formula string into a structured AST
const ast = parseExpression('items * unitPrice * (1 - discount)')

console.log(ast)
/*
{
  type: 'BinaryOp',
  operator: '*',
  left: {
    type: 'BinaryOp',
    operator: '*',
    left: { type: 'Identifier', name: 'items' },
    right: { type: 'Identifier', name: 'unitPrice' }
  },
  right: {
    type: 'BinaryOp',
    operator: '-',
    left: { type: 'Literal', value: 1 },
    right: { type: 'Identifier', name: 'discount' }
  }
}
*/

// 2. Evaluate the AST in-memory against a context object
const context = { items: 10, unitPrice: 25.5, discount: 0.15 }
console.log(evaluateAST(ast, context)) // => 216.75

// 3. Or parse + evaluate in one call
console.log(evaluateExpression('items * unitPrice', context)) // => 255`;

const functionsSnippet = `import { evaluateExpression } from '@collidor/struct'

// Math functions
evaluateExpression('round(max(baseFee, items * 2.5) + tax)', { baseFee: 15, items: 4, tax: 3.25 }) // => 18
evaluateExpression('clamp(hp, 0, maxHp)', { hp: 140, maxHp: 100 })                                 // => 100

// Ternary, comparison, logical operators and string literals
evaluateExpression('qty > 5 ? "bulk" : "single"', { qty: 7 })                                      // => 'bulk'
evaluateExpression('isActive && !isLocked', { isActive: true, isLocked: false })                   // => true

// Dotted identifiers read nested data
evaluateExpression('stats.str + stats.dex', { stats: { str: 8, dex: 5 } })                        // => 13

// List and string helpers
evaluateExpression('count(items, "done", true)', { items: [{ done: true }, { done: false }] })     // => 1
evaluateExpression('contains(tags, "vip") && len(name) > 2', { tags: ['vip'], name: 'Ada' })      // => true

// Your own functions: callable entries in the context win over built-ins
evaluateExpression('double(x) + 1', { x: 4, double: (n: number) => n * 2 })                        // => 9`;

const engineSnippet = `import { ComputedPropertiesEngine, extractDependencies, parseExpression } from '@collidor/struct'

const engine = new ComputedPropertiesEngine()

// Dependencies are extracted from the formula automatically
engine.defineComputed('subtotal', 'qty * price')
engine.defineComputed('total', 'subtotal * (1 + taxRate)') // may depend on other computed properties

// Results are ordered topologically; a dependency cycle throws
engine.computeAll({ qty: 3, price: 10, taxRate: 0.2 })
// => { subtotal: 30, total: 36 }

// Scope definitions per struct by passing a struct id first
engine.defineComputed('Order', 'discounted', 'price * 0.9')
engine.computeAll('Order', { price: 100 }) // => { discounted: 90 }

extractDependencies(parseExpression('a + stats.dex * max(b, 2)')) // => ['a', 'stats.dex', 'b']`;
</script>

<template>
  <section id="formula-parser" class="docs-section">
    <h2>Formula Parser (Text to AST)</h2>
    <p>
      <code>parseExpression</code> turns algebraic and logical expressions into a type-safe AST
      without <code>eval()</code>. It supports the operators <code>+ - * / % **</code>,
      <code>== != &lt; &lt;= &gt; &gt;=</code>, <code>&amp;&amp; || !</code>, unary minus, the
      ternary <code>a ? b : c</code>, number / string / <code>true</code> / <code>false</code> /
      <code>null</code> literals, function calls, dotted identifiers (<code>stats.dex</code>) and
      <code>//</code> or <code>/* */</code> comments. <code>tokenize</code> exposes the raw token
      stream.
    </p>
    <CodeBlock title="formula-parser.ts" language="typescript" :code="formulaSnippet" />
  </section>

  <section id="computed-evaluator" class="docs-section">
    <h2>In-Memory Evaluator</h2>
    <p>
      Execute ASTs (or formula strings) against a plain context object. Built-ins:
      <code>round</code>, <code>floor</code>, <code>ceil</code>, <code>trunc</code>,
      <code>abs</code>, <code>sign</code>, <code>min</code>, <code>max</code>, <code>sqrt</code>,
      <code>pow</code>, <code>clamp</code>; <code>len</code> / <code>length</code>,
      <code>lower</code>, <code>upper</code>, <code>startsWith</code>, <code>endsWith</code>,
      <code>contains</code> / <code>includes</code> / <code>not_contains</code>, <code>in</code> /
      <code>not_in</code>, <code>isEmpty</code> / <code>isNotEmpty</code>; and list helpers
      <code>pluck</code>, <code>some</code>, <code>every</code>, <code>count</code>.
    </p>
    <CodeBlock title="evaluator.ts" language="typescript" :code="functionsSnippet" />
    <Callout type="info" title="Evaluation semantics">
      <code>round</code> is <code>Math.round</code> and takes no precision argument.
      <code>==</code> / <code>!=</code> are strict (<code>===</code> / <code>!==</code>),
      <code>+</code> concatenates when either side is a string, division by zero yields
      <code>0</code>, and unknown identifiers evaluate to <code>undefined</code>. Calling an unknown
      function throws.
    </Callout>
    <Callout type="tip" title="No eval, no globals">
      Formulas are parsed to an AST and interpreted node by node: they cannot reach
      <code>globalThis</code>, prototypes or DOM APIs. The only code they can call is the built-in
      function table plus any functions <em>you</em> put in the context.
    </Callout>
  </section>

  <section id="computed-engine" class="docs-section">
    <h2>Computed Properties Engine</h2>
    <p>
      <code>ComputedPropertiesEngine</code> registers named formulas (optionally scoped to a struct
      id), orders them by dependency and evaluates them in memory, so derived values never touch
      persistence. A formula that throws is logged and reported as <code>null</code>. The same
      expression language also drives <code>f.when(...)</code>-style conditions in
      <code>@collidor/struct/form</code>.
    </p>
    <CodeBlock title="computed-engine.ts" language="typescript" :code="engineSnippet" />
  </section>
</template>

<style scoped>
.docs-section {
  margin-bottom: 3.236em;
}
</style>
