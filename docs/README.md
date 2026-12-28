# @collidor/docs

The single documentation site for every `@collidor/*` library. It replaces the former
per-repo sites (`struct/docs`, `ui/docs-site`) and the documentation half of
`toolkit/demo/showcase`.

Vue 3 + `vue-router` (history mode) SPA, built with Vite. Private workspace package.

```bash
pnpm --filter @collidor/docs dev          # http://localhost:5173
pnpm --filter @collidor/docs build        # -> docs/dist (index.html + 404.html)
pnpm --filter @collidor/docs preview
pnpm --filter @collidor/docs typecheck    # vue-tsc
# or from the repo root: pnpm docs | pnpm docs:dev | pnpm docs:preview
```

The site imports the real libraries (`@collidor/ui`, `ui-forms`, `struct`, `toolkit`; all
`workspace:^`), so `pnpm build` at the root builds them first (turbo `^build`).

## Base path (`DOCS_BASE`)

GitHub Pages serves project sites from a sub-path. Set `DOCS_BASE` at build time:

```bash
DOCS_BASE=/collidor/ pnpm --filter @collidor/docs build
```

- Vite `base` = `DOCS_BASE` (default `/`, normalised to `/x/` form).
- The router uses `createWebHistory(import.meta.env.BASE_URL)`, i.e. the same value.
- The build also writes `dist/404.html`, a copy of `index.html`. GitHub Pages serves it for unknown
  paths, so deep links such as `/collidor/struct/forms` boot the app and the router takes over.

## Routes

| Route                                                                                                       | Page                                                                         |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `/`                                                                                                         | Landing page listing every library                                           |
| `/struct/{quickstart,builders,bridges,forms,migrations,computed,playground}`                                | `@collidor/struct` (nested routes, live workbench)                           |
| `/ui`, `/ui/components/:id`                                                                                 | `@collidor/ui` overview + one live reference page per component              |
| `/ui-forms`                                                                                                 | `@collidor/ui-forms` (README)                                                |
| `/toolkit`, `/toolkit/:module`, `/toolkit/architecture`                                                     | `@collidor/toolkit` overview, runnable module walkthroughs, IPC architecture |
| `/command`, `/event`, `/injector`, `/result`, `/schema-command`, `/observable-command`, `/observable-event` | Library pages                                                                |
| anything else                                                                                               | 404 page                                                                     |

Every library is a parent route (`meta.library`) with its pages nested below it, so URLs mirror the
sidebar. The layout renders **one global sidebar** on every page (home and 404 included): categories ->
libraries -> page groups -> pages. The current library is unfolded, other libraries can be opened with
their chevron, the filter box searches all libraries, and README libraries show their "On this page"
outline under their entry. On narrow screens the sidebar is an overlay opened from the header.

All page components are lazy-loaded (`() => import(...)`); document titles come from route `meta`;
`scrollBehavior` handles `#hash` links (with sticky-header offset), back/forward and scroll-to-top.

## Structure

```
docs/
  vite.config.ts        base from DOCS_BASE, SPA 404.html plugin, ui src alias
  src/
    main.ts             app bootstrap, global CSS (ui tokens + themes)
    router/index.ts     route table, titles, scroll behaviour, lazy ui-runtime
    layouts/DocsLayout.vue   header + sidebar + <RouterView>
    components/         SiteHeader, SiteSidebar, CodeBlock, Callout, MarkdownContent, ...
    content/libraries.ts     registry of libraries (landing page, nav, README pages)
    content/readmes.ts       lazy `?raw` imports of ../../<lib>/README.md
    nav/                sidebar tree: index.ts (NAV_TREE) + per-library page groups (struct, ui, toolkit)
    pages/              HomePage, struct/, ui/, toolkit/, library/
    utils/              Prism highlighting, markdown-it renderer
    styles/             base.css (ported struct docs), ui-reference.css, site.css
```

`@collidor/ui` / `@collidor/ui-forms` custom elements are registered by `src/ui-runtime.ts`, loaded
only for routes with `meta.ui` (struct and ui sections).

## Adding a page

**A library with a README** (`<repo>/README.md` is the page):

1. Add an entry to `LIBRARIES` in `src/content/libraries.ts` with `kind: 'readme'` and `path: '/<id>'`.
   The route, landing card and sidebar entry are generated from the registry.

**A hand-written page inside a section** (e.g. a new struct page):

1. Create the component in `src/pages/<section>/FooView.vue`; use `<section id="…">` blocks for anchors.
2. Add a lazy child route in `src/router/index.ts` (`component: () => import(...)`, `meta: { title }`).
3. Add sidebar links in `src/nav/<library>.ts` (`to: '/struct/foo#anchor'`).

**A new `@collidor/ui` component**: add its section to `pages/ui/reference/sections.js` and the matching
entry to `sections-meta.ts` (a dev-mode warning flags drift between the two).

**A new multi-page library**: add it to `LIBRARIES` with `kind: 'custom'`, add a parent route with
`meta: { library: '<id>' }` and its children in `src/router/index.ts`, and register its page groups in
`LIBRARY_PAGES` in `src/nav/index.ts`.

## Content sources

- `struct` pages, playground: ported from the former `struct/docs`.
- `ui` component reference: ported from the former `ui/docs-site` (code highlighting now uses the shared Prism renderer).
- `toolkit` walkthroughs and architecture: ported from `toolkit/demo/showcase` (the Pokédex demo and
  DevTools dock are not part of this site; the multi-framework demos remain standalone apps in `toolkit/demo/*`).
- Library pages: rendered at build time from each repo's `README.md`.
