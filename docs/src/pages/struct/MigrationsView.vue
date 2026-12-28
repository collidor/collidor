<script setup lang="ts">
import CodeBlock from "../../components/CodeBlock.vue";
import Callout from "../../components/Callout.vue";

const ddlSnippet = `import { s, generateStructDDL, generateBaseTablesDDL } from '@collidor/struct'

// Every table gets its own "id TEXT PRIMARY KEY" column: do not declare an \`id\` field
const ArticleSchema = s.struct({
  title: s.string().min(1).max(255),
  views: s.number().integer().min(0).default(0),
  published: s.boolean().default(false),
  rating: s.optional(s.number()),
  content: s.string()
})

// Generate SQLite DDL (the default dialect)
const sqliteDDL = generateStructDDL(ArticleSchema, {
  tableName: 'articles',
  dialect: 'sqlite'
})
/*
CREATE TABLE IF NOT EXISTS articles (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    views INTEGER NOT NULL DEFAULT 0,
    published INTEGER NOT NULL DEFAULT 0,
    rating REAL DEFAULT NULL,
    content TEXT NOT NULL
);
*/

// Generate PostgreSQL DDL (BOOLEAN, DOUBLE PRECISION, BIGINT, TIMESTAMPTZ ...)
const pgDDL = generateStructDDL(ArticleSchema, {
  tableName: 'articles',
  dialect: 'postgres'
})

// Alternative: name the struct instead of passing tableName.
// The table becomes struct_<name> and links to the entities catalog table.
generateStructDDL('Article', ArticleSchema)
// CREATE TABLE IF NOT EXISTS struct_article ( id TEXT PRIMARY KEY, ..., FOREIGN KEY(id) REFERENCES entities(id) ON DELETE CASCADE );

// The catalog tables themselves (entities, entity_edges + indexes)
const baseStatements = generateBaseTablesDDL()`;

const discriminatedUnionDDLSnippet = `import {
  s,
  generateDiscriminatedUnionDDL,
  generateSchemaDDL,
} from '@collidor/struct'

const PaymentMethod = s.oneOf(
  [
    s.struct({ kind: s.literal('card'), last4: s.string(), brand: s.string() }),
    s.struct({ kind: s.literal('bank'), iban: s.string() }),
  ],
  'kind',
)

// Generates a main table (CHECK (kind IN (...)) + UNIQUE (id, kind)) and one leaf table per variant
// linked via composite FOREIGN KEY (id, kind) REFERENCES main(id, kind) ON DELETE CASCADE
const statements = generateDiscriminatedUnionDDL('payment_methods', PaymentMethod, {
  dialect: 'postgres',
})
// => struct_payment_methods, struct_payment_methods_card, struct_payment_methods_bank (+ an index on kind)

// generateSchemaDDL also expands discriminated-union fields (1-to-1: payment_id + payment_kind columns)
// and arrays of discriminated unions (1-to-N) into their own tables
const OrderSchema = s.struct({
  total: s.number(),
  payment: PaymentMethod,
})
const allOrderStatements = generateSchemaDDL('orders', OrderSchema, { dialect: 'sqlite' })`;

const migrationsSnippet = `import { s, SchemaMigrationEngine } from '@collidor/struct'

// Version 1 Schema
const V1 = s.struct({
  name: s.string()
})

// Version 2 Schema: added email and active, constrained name
const V2 = s.struct({
  name: s.string().max(100),
  email: s.string().email().default('user@example.com'),
  active: s.boolean().default(true)
})

// The engine is static and works on descriptors (schema.descriptor); "users" is the struct name
const diff = SchemaMigrationEngine.diff('users', V1.descriptor, V2.descriptor)
console.log(diff)
// {
//   structName: 'users',
//   addedFields: ['email', 'active'],
//   removedFields: [],
//   typeChangedFields: [],          // [{ field, oldType, newType }] on SQL type changes
//   requiresTableRecreation: false  // true when fields are removed or change SQL type
// }

const migration = SchemaMigrationEngine.generateMigration('users', V1.descriptor, V2.descriptor, 1, 2)
console.log(migration.upSql)
// [
//   "ALTER TABLE struct_users ADD COLUMN email TEXT NOT NULL DEFAULT 'user@example.com';",
//   'ALTER TABLE struct_users ADD COLUMN active INTEGER NOT NULL DEFAULT 1;'
// ]`;

const migrationChainSnippet = `import { s, SchemaMigrationEngine, clearMigrations } from '@collidor/struct'

const V1 = s.struct({ name: s.string() })
const V2 = s.struct({ name: s.string(), active: s.boolean().default(true) })
const V3 = s.struct({ name: s.string(), active: s.boolean().default(true), nickname: s.optional(s.string()) })

// Optional 6th argument: a dataMigrator stored on the script for you to apply to existing rows
const v2 = SchemaMigrationEngine.generateMigration('users', V1.descriptor, V2.descriptor, 1, 2,
  (row) => ({ ...row, active: true }))
const v3 = SchemaMigrationEngine.generateMigration('users', V2.descriptor, V3.descriptor, 2, 3)

// Register steps in a global registry, then resolve a multi-step path between versions
SchemaMigrationEngine.registerMigration(v2)
SchemaMigrationEngine.registerMigration(v3)

const steps = SchemaMigrationEngine.resolveMigrationPath('users', 1, 3) // [v2, v3]
// throws "Cannot resolve migration path ... missing step from vN" when a step is absent

for (const step of steps) {
  console.log(step.upSql) // run these statements with your own database driver
}

clearMigrations() // reset the registry (useful in tests)`;

const storageSnippet = `import { SQLiteEntityStoreAdapter, UniversalEdgeEngine } from '@collidor/struct'

// In-memory entity store modelled on the generated tables (entities + struct_<name>)
const store = new SQLiteEntityStoreAdapter()
store.beginTransaction()
store.saveEntity('user-1', 'User', 1, { name: 'Ada' }, 'REPLICATED') // id, struct id, sequence id, data, storage class
store.commitTransaction()  // or store.rollbackTransaction()
store.getEntity('user-1')  // { id, struct_id, storage_class, sequence_id, created_at, data }
store.deleteEntity('user-1')

// Poly-relational links between entities without schema churn
const edges = new UniversalEdgeEngine()
edges.link('alice', 'follows', 'bob', { since: 2020 })   // or link({ sourceId, relationName, targetId }, meta)
edges.getTargetIds('alice', 'follows')                   // ['bob']
edges.getSourceIds('bob')                                // ['alice']
edges.hasRelation('alice', 'follows', 'bob')             // true
edges.getOutgoing('alice')                               // UniversalEdge[]
edges.getIncoming('bob', 'follows')
edges.unlink('alice', 'follows', 'bob')                  // boolean
edges.cascadeEntityDelete('bob')                         // removes every edge touching 'bob', returns the count
const snapshot = edges.exportEdges(); edges.importEdges(snapshot)`;
</script>

<template>
  <section id="sql-ddl" class="docs-section">
    <h2>SQL DDL Generation</h2>
    <p>
      Export struct schemas directly into SQL DDL for SQLite and PostgreSQL. Scalars map to columns
      (<code>integer</code> / <code>boolean</code> / <code>bigint</code> &rarr;
      <code>INTEGER</code> on SQLite, <code>number</code> &rarr; <code>REAL</code>); every other
      kind, including arrays and nested structs, is stored as <code>TEXT</code>. Two-argument and
      three-argument forms are accepted: <code>generateStructDDL(schema, options)</code> and
      <code>generateStructDDL(name, schema, options)</code>.
    </p>
    <CodeBlock title="ddl.ts" language="typescript" :code="ddlSnippet" />
    <Callout type="warning" title="Do not declare an id field">
      The generated table always starts with <code>id TEXT PRIMARY KEY</code>. A struct field also
      called <code>id</code> would emit a second <code>id</code> column, which is invalid SQL, so
      key your records through the table's own <code>id</code>.
    </Callout>
    <p>
      For discriminated unions (<code>s.oneOf(variants, discriminator)</code>),
      <code>generateDiscriminatedUnionDDL</code> and <code>generateSchemaDDL</code> emit normalized
      main + per-variant leaf tables with composite
      <code>FOREIGN KEY (id, discriminator)</code> constraints and <code>CHECK</code> guards:
    </p>
    <CodeBlock
      title="discriminated-union-ddl.ts"
      language="typescript"
      :code="discriminatedUnionDDLSnippet"
    />
    <p>
      Lower-level helpers are exported as well: <code>getStructTableName</code>,
      <code>getStructColumnMappings</code>, <code>typeDescriptorToSQLType</code> and
      <code>formatColumnDefinition</code>. Column names are emitted unquoted.
    </p>
  </section>

  <section id="migrations" class="docs-section">
    <h2>Schema Migration Engine</h2>
    <p>
      <code>SchemaMigrationEngine</code> is a static utility: diff two struct descriptors, then
      generate the SQLite statements that move a table from one version to the next:
    </p>
    <CodeBlock title="migrations.ts" language="typescript" :code="migrationsSnippet" />
    <p>
      When columns are removed or change SQL type, <code>requiresTableRecreation</code> is
      <code>true</code> and the generated <code>upSql</code> follows SQLite's recreate strategy:
      create <code>&lt;table&gt;_new</code>, copy the shared columns, drop the old table, rename.
      Migrations can be registered and chained across versions:
    </p>
    <CodeBlock title="migration-chain.ts" language="typescript" :code="migrationChainSnippet" />
    <Callout type="info" title="Scope">
      The engine generates and orders SQL; it does not execute it, and it detects added, removed and
      SQL-type-changed fields only. Changed defaults, nullability transitions and renames (a rename
      shows up as remove + add) are not detected.
    </Callout>
  </section>

  <section id="storage-edges" class="docs-section">
    <h2>Entity Storage &amp; Universal Edges</h2>
    <p>
      <code>SQLiteEntityStoreAdapter</code> (backed by the in-memory
      <code>SQLiteMemoryDatabase</code> test double) mirrors the generated table layout, and
      <code>UniversalEdgeEngine</code> keeps indexed relation edges between entity ids in memory:
    </p>
    <CodeBlock title="storage-edges.ts" language="typescript" :code="storageSnippet" />
  </section>
</template>

<style scoped>
.docs-section {
  margin-bottom: 3.236em;
}
</style>
