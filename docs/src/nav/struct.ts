import type { NavGroup } from "./types";

/** Sidebar for /struct/*. Section ids match the `<section id>` of each view. */
export const STRUCT_NAV: NavGroup[] = [
  {
    title: "Getting Started",
    items: [
      { title: "Overview", to: "/struct/quickstart" },
      { title: "Installation", to: "/struct/quickstart#installation" },
      { title: "Quickstart", to: "/struct/quickstart#quickstart" },
    ],
  },
  {
    title: "Schema Builders",
    items: [
      { title: "Primitives & Types", to: "/struct/builders#primitives" },
      { title: "String Rules & Sanitizers", to: "/struct/builders#strings" },
      { title: "Number Rules & Coercions", to: "/struct/builders#numbers" },
      { title: "Structs & Objects", to: "/struct/builders#structs" },
      { title: "Arrays, Tuples & Records", to: "/struct/builders#collections" },
      { title: "Enums, Literals & Unions", to: "/struct/builders#unions" },
      { title: "Refinements & Transforms", to: "/struct/builders#modifiers" },
      { title: "Parsing & Errors", to: "/struct/builders#parsing" },
      { title: "Dynamic Schemas (StructBuilder)", to: "/struct/builders#dynamic" },
      { title: "Structural Capabilities", to: "/struct/builders#capabilities" },
      { title: "Utilities", to: "/struct/builders#utilities" },
    ],
  },
  {
    title: "Interop Bridges",
    items: [
      { title: "Standard Schema V1", to: "/struct/bridges#standard-schema", badge: "Spec" },
      { title: "Zod Bridge (to/fromZod)", to: "/struct/bridges#zod-bridge" },
      { title: "JSON Schema (OpenAPI)", to: "/struct/bridges#json-schema" },
      { title: "Axon Graph Subtyping", to: "/struct/bridges#axon-bridge", badge: "Lattice" },
      { title: "Vee-Validate Adapter", to: "/struct/bridges#vee-validate" },
    ],
  },
  {
    title: "UI & Forms",
    items: [
      {
        title: "Unified Form Builder (f.*)",
        to: "/struct/forms#unified-form-builder",
        badge: "New",
      },
      { title: "Fields & Widgets (f.field)", to: "/struct/forms#form-inspector" },
      { title: "Spatial Layouts & Rows", to: "/struct/forms#spatial-layouts" },
      { title: "UI-Only Nodes & Decorators", to: "/struct/forms#ui-only-nodes" },
      { title: "Conditional Branches (when)", to: "/struct/forms#conditional-rendering" },
      { title: "Collection Widgets (Table, List)", to: "/struct/forms#collection-views" },
      { title: "Data Sources (HTTP, provider)", to: "/struct/forms#data-sources" },
      { title: "Headless Form Controller", to: "/struct/forms#headless-controller" },
      { title: "Native <ui-struct-form>", to: "/struct/forms#collidor-ui-form", badge: "Lit" },
      { title: "Custom Components", to: "/struct/forms#custom-components" },
    ],
  },
  {
    title: "Storage & Migrations",
    items: [
      { title: "SQL DDL Generator", to: "/struct/migrations#sql-ddl" },
      { title: "Schema Migration Engine", to: "/struct/migrations#migrations" },
      { title: "Entity Storage & Edges", to: "/struct/migrations#storage-edges" },
    ],
  },
  {
    title: "Computed Properties",
    items: [
      { title: "Formula Parser (AST)", to: "/struct/computed#formula-parser" },
      { title: "In-Memory Evaluator", to: "/struct/computed#computed-evaluator" },
      { title: "Computed Properties Engine", to: "/struct/computed#computed-engine" },
    ],
  },
  {
    title: "Playground",
    items: [{ title: "Live Interactive Workbench", to: "/struct/playground", badge: "Live" }],
  },
];
