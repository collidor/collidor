/**
 * Registry of every @collidor/* library documented on the site.
 * It drives the landing page, the top navigation and the library sidebar.
 */
export type LibraryGroup = "Messaging & architecture" | "Data & schema" | "UI" | "Umbrella";

export interface Library {
  /** Folder / repo name, e.g. `observable-event`. */
  id: string;
  /** npm / JSR package name. */
  name: string;
  summary: string;
  group: LibraryGroup;
  /** Route the library lives at. */
  path: string;
  /** `readme`: page is the repo README. `custom`: dedicated multi-page section. */
  kind: "readme" | "custom";
  /** Section id of the Toolkit walkthrough covering this library, if any. */
  toolkitGuide?: string;
  /** Whether the repo README is only a stub (the toolkit guide is shown instead). */
  readmeIsStub?: boolean;
}

export const GITHUB_ORG = "https://github.com/collidor";

export const LIBRARIES: Library[] = [
  {
    id: "struct",
    name: "@collidor/struct",
    summary:
      "Modular data structure builder with Standard Schema, JSON Schema and Zod interop, Axon graph port typing and form generation.",
    group: "Data & schema",
    path: "/struct",
    kind: "custom",
  },
  {
    id: "ui",
    name: "@collidor/ui",
    summary:
      "High-performance Web Component UI library with Golden Ratio relative spacing and OKLCH derived colors.",
    group: "UI",
    path: "/ui",
    kind: "custom",
  },
  {
    id: "ui-forms",
    name: "@collidor/ui-forms",
    summary:
      "Schema-driven forms for @collidor/ui: renders @collidor/struct form trees as <ui-struct-form>.",
    group: "UI",
    path: "/ui-forms",
    kind: "readme",
  },
  {
    id: "toolkit",
    name: "@collidor/toolkit",
    summary:
      "The umbrella toolkit: tree-shakeable subpath imports for command, event, injector, result, observable and schema libraries.",
    group: "Umbrella",
    path: "/toolkit",
    kind: "custom",
  },
  {
    id: "command",
    name: "@collidor/command",
    summary: "A small library to create, register and execute commands.",
    group: "Messaging & architecture",
    path: "/command",
    kind: "readme",
    toolkitGuide: "command",
  },
  {
    id: "event",
    name: "@collidor/event",
    summary: "A small library to create, register and listen to events.",
    group: "Messaging & architecture",
    path: "/event",
    kind: "readme",
    toolkitGuide: "event",
  },
  {
    id: "injector",
    name: "@collidor/injector",
    summary: "A tiny dependency injection container with type inference.",
    group: "Messaging & architecture",
    path: "/injector",
    kind: "readme",
    toolkitGuide: "injector",
  },
  {
    id: "result",
    name: "@collidor/result",
    summary: "A lightweight, type-safe Result pattern implementation for robust error handling.",
    group: "Messaging & architecture",
    path: "/result",
    kind: "readme",
    toolkitGuide: "result",
  },
  {
    id: "observable-command",
    name: "@collidor/observable-command",
    summary: "RxJS-powered command bus built on @collidor/command.",
    group: "Messaging & architecture",
    path: "/observable-command",
    kind: "readme",
    toolkitGuide: "observable-command",
    readmeIsStub: true,
  },
  {
    id: "observable-event",
    name: "@collidor/observable-event",
    summary: "RxJS-powered event bus built on @collidor/event.",
    group: "Messaging & architecture",
    path: "/observable-event",
    kind: "readme",
    toolkitGuide: "observable-event",
    readmeIsStub: true,
  },
  {
    id: "schema-command",
    name: "@collidor/schema-command",
    summary: "Schema-validated commands built on @collidor/command.",
    group: "Data & schema",
    path: "/schema-command",
    kind: "readme",
    toolkitGuide: "schema-command",
  },
];

export const README_LIBRARIES = LIBRARIES.filter((l) => l.kind === "readme");

export const LIBRARY_GROUPS: LibraryGroup[] = [
  "Messaging & architecture",
  "Data & schema",
  "UI",
  "Umbrella",
];

export function libraryById(id: string): Library | undefined {
  return LIBRARIES.find((l) => l.id === id);
}

export function repoUrl(id: string): string {
  return `${GITHUB_ORG}/${id}`;
}

export function npmUrl(name: string): string {
  return `https://www.npmjs.com/package/${name}`;
}
