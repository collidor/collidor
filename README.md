# Collidor

Monorepo for the `@collidor/*` libraries: small, typed building blocks for events, commands,
dependency injection, schemas and UI.

Documentation: <https://collidor.github.io/collidor/>

## Packages

### Core

| Package                                              | Description                                                        |
| ---------------------------------------------------- | ------------------------------------------------------------------ |
| [`@collidor/result`](result)                         | Type-safe `Result` pattern for error handling                      |
| [`@collidor/event`](event)                           | Create, register and listen to events                              |
| [`@collidor/injector`](injector)                     | Tiny dependency injection container with type inference            |
| [`@collidor/command`](command)                       | Create, register and execute commands (sync, async, streaming)     |
| [`@collidor/observable-event`](observable-event)     | RxJS wrapper around `@collidor/event`                              |
| [`@collidor/observable-command`](observable-command) | RxJS command bus on top of `@collidor/command`                     |
| [`@collidor/schema-command`](schema-command)         | Schema-validated commands (Zod + `@collidor/command`)              |
| [`@collidor/struct`](struct)                         | Modular data structure builder with Standard Schema and form trees |
| [`@collidor/toolkit`](toolkit)                       | Umbrella package re-exporting the libraries above                  |

### UI

| Package                          | Description                                                |
| -------------------------------- | ---------------------------------------------------------- |
| [`@collidor/ui`](ui)             | Web Component UI library                                   |
| [`@collidor/ui-forms`](ui-forms) | Schema-driven forms: renders `@collidor/struct` form trees |

The documentation site lives in [`docs`](docs) (private package, deployed to GitHub Pages).

## Getting started

Requires Node >= 24 and [pnpm](https://pnpm.io).

```bash
pnpm install
pnpm build        # build every package (Turbo)
pnpm test         # run all tests
pnpm typecheck
pnpm check        # format + lint (Vite+)
pnpm docs:dev     # documentation site on http://localhost:5173
```

Run a task for a single package with a filter, e.g. `pnpm --filter @collidor/command test`.

Packages depend on each other through the `workspace:^` protocol. `toolkit/demo/*` and
`*/examples/*` are standalone apps with their own lockfiles and are not part of the workspace.

## Contributing

- Commits follow [Conventional Commits](https://www.conventionalcommits.org). The scope is the
  package folder, since versions are derived from the commits that touch each package.
- Releases are automated; see [RELEASING.md](RELEASING.md).

## License

MIT, see [LICENSE](LICENSE).
