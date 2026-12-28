# [3.1.0](https://github.com/collidor/collidor/compare/@collidor/ui@3.0.1...@collidor/ui@3.1.0) (2026-12-28)


### Features

* **ui:** point package metadata at the collidor/collidor monorepo ([e3f2ea3](https://github.com/collidor/collidor/commit/e3f2ea3838d3f7a1d6ae4dd09324c9c060f194ef))

## [3.0.1](https://github.com/collidor/ui/compare/v3.0.0...v3.0.1) (2026-11-29)

### Bug Fixes

- bundle mode ([476c087](https://github.com/collidor/ui/commit/476c087773b06693cb8c84b448219b869a1ff47d))

# [3.0.0](https://github.com/collidor/ui/compare/v2.0.0...v3.0.0) (2026-11-26)

- feat!: move <ui-struct-form> to @collidor/ui-forms ([b784916](https://github.com/collidor/ui/commit/b784916d0038ded05a1f62b37ab04f0d2046c14c))

### BREAKING CHANGES

- `<ui-struct-form>` is no longer registered by `@collidor/ui`. Install
  `@collidor/ui-forms` and import it (`import '@collidor/ui-forms'`); the element, its properties and
  its `ui-form-*` events are unchanged apart from the renderer now being driven by a struct controller.

Co-Authored-By: Claude Code <noreply@anthropic.com>

# [2.0.0](https://github.com/collidor/ui/compare/v1.1.0...v2.0.0) (2026-11-23)

- feat!: standardize v2 event system, Light DOM forms, roving chip-group, and docs overhaul ([5dff25e](https://github.com/collidor/ui/commit/5dff25e45ef9a5ecb94d6c5b082326554b69a221))

### BREAKING CHANGES

- Component custom events are standardized on `ui-*` names (e.g. `ui-change`, `ui-input`, `ui-sort`, `ui-page-change`, `ui-page-request`, `ui-row-click`, `ui-item-click`, `ui-open`, `ui-close`, `ui-dismiss`, `ui-form-change`, `ui-form-submit`, `ui-form-invalid`, `ui-form-loading`, `ui-form-step-error`) and `<ui-struct-form>` / `<ui-field>` now render in the Light DOM rather than Shadow DOM.

# [1.1.0](https://github.com/collidor/ui/compare/v1.0.5...v1.1.0) (2026-11-12)

### Features

- **table:** support lit TemplateResult in column formatter alongside HTMLElement ([580eef0](https://github.com/collidor/ui/commit/580eef02e3daf3dc932005b79f242f0373d38276))

## [1.0.5](https://github.com/collidor/ui/compare/v1.0.4...v1.0.5) (2026-11-05)

### Bug Fixes

- **themes:** eliminate hue gaps and harmonize pagination, table, and list tokens across troy, parchment, jade, and neumorphic themes ([ef1f1fb](https://github.com/collidor/ui/commit/ef1f1fbd27647704aae65420ed125ad424c9ab43))

## [1.0.4](https://github.com/collidor/ui/compare/v1.0.3...v1.0.4) (2026-11-05)

### Bug Fixes

- **ci:** wire NODE_AUTH_TOKEN and registry-url for npm publish ([a83970b](https://github.com/collidor/ui/commit/a83970b07c4ccf2aa929e723b5868c5b58acc72c))

## [1.0.3](https://github.com/collidor/ui/compare/v1.0.2...v1.0.3) (2026-11-05)

### Bug Fixes

- trigger package release with provenance and slow-types resolution ([a7f1d74](https://github.com/collidor/ui/commit/a7f1d74f4fe06bd6c9864652d993e643a0febb0f))

## [1.0.2](https://github.com/collidor/ui/compare/v1.0.1...v1.0.2) (2026-11-05)

### Bug Fixes

- **combobox:** add explicit return type to render method and use deno publish ([5561b3d](https://github.com/collidor/ui/commit/5561b3d8df131e3e1e94914c4b348f7d1dac4a45))

## [1.0.1](https://github.com/collidor/ui/compare/v1.0.0...v1.0.1) (2026-11-05)

### Bug Fixes

- **release:** add provenance true, resolve catalog versions, and allow publish progression ([d539cf6](https://github.com/collidor/ui/commit/d539cf645dba6364350f5a3d53fea6d395b77197))

# 1.0.0 (2026-11-05)

### Bug Fixes

- **ci:** add jsdom devDependency and use test run mode ([e6d4eb0](https://github.com/collidor/ui/commit/e6d4eb0331538f78f69cfa2d7df4f03103aa71bb))
- **ci:** resolve lit imports for docs-site build in GitHub Actions ([ad524a1](https://github.com/collidor/ui/commit/ad524a183a4b339c2a429a9d3fd50d7df71e9b6b))
- **pages:** add .nojekyll and reorder configure-pages step ([8a2ec53](https://github.com/collidor/ui/commit/8a2ec5363bc46fce0701b6eecaf0229c52fffa13))
- **select:** fix neumorphic select pill shape, dropdown radius, and popover opacity ([e188cfe](https://github.com/collidor/ui/commit/e188cfe3e2f44e0343024ccc638383a57a7c56d3))

### Features

- add combobox, stepper, virtual collection support, and enhance struct-form ([fbfc928](https://github.com/collidor/ui/commit/fbfc928af55b0442e888f187aea9ff7a90bba0c8))
- fix context menu, jsr publishing, remove stat-card, and setup github pages deployment ([66be3be](https://github.com/collidor/ui/commit/66be3bedb67cc267d74eac76bbe5393be4116ffd))
- **release:** configure npm and jsr release workflow like other packages ([273c1fd](https://github.com/collidor/ui/commit/273c1fde578101027d3912fef41e80f232670936))
