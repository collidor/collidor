# Releasing

Everything runs from one file: [`.github/workflows/publish.yml`](.github/workflows/publish.yml).

| Event                        | What happens                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------------- |
| pull request                 | `ci` (lint, typecheck, build, test) and `e2e`                                                     |
| push to `main`               | the above, then `docs` (GitHub Pages), `release` (versions), then `publish-npm` and `publish-jsr` |
| manual (`workflow_dispatch`) | same as a push to `main`; use it to retry a failed publish                                        |

## How a release happens

1. **`release` job** runs `semantic-release` once per package (`scripts/release/packages.mjs --dirs`),
   sequentially, with the shared [`release.config.mjs`](release.config.mjs):
   - the next version comes from the conventional commits that touched _that package's folder_
     (`scripts/release/scope-commits.mjs`);
   - it writes `CHANGELOG.md` and the version in `package.json` (+ `deno.json` / `jsr.json`), commits
     `chore(release): <name>@<version> [skip ci]`, tags `<name>@<version>` and creates the GitHub release.
   - it **never publishes**.
2. The same job asks npm and JSR which current versions are missing
   (`packages.mjs --pending npm|jsr`) and passes each list on.
3. **`publish-npm`** and **`publish-jsr`** are separate jobs (one matrix entry per package with a missing
   version), so a version that is only staged on npm never holds back, or re-runs, the JSR publish and
   the other way round.
   - npm: builds, runs `pnpm pack` (rewrites `workspace:^` to real ranges) and stages the package with
     `npm stage publish` (approve the version on npmjs.com).
   - JSR: `deno publish` from the folder given by `scripts/release/jsr-dir.sh` (a clean copy of the
     package, `struct` excepted, see the script).
     No publish command lives in a script, a package.json or a plugin.

Re-running the pipeline retries missing versions. Published versions are skipped by the matrix.
Versions already staged (awaiting approval), or published after the matrix was computed, are a
successful no-op if npm explicitly reports a duplicate version. Authentication, permissions, network
and other errors still fail the job. Existing staged or published tarballs are never replaced.

The duplicate-error guard has regression tests: `node --test scripts/release/*.test.mjs` (also run in CI).

## One-time setup

- **Baseline tags.** Packages used to be tagged `vX.Y.Z` in their own repos. Run once in the monorepo:
  `sh scripts/release/bootstrap-tags.sh && git push origin --tags`. The release job refuses to run
  without them (semantic-release would restart at `1.0.0`).
- **Trusted publishers.** On npmjs.com, for every package, set the Trusted Publisher to this repository and
  workflow file `publish.yml`. On jsr.io, link every package to this repository.
- **`repository` fields.** Each `package.json` points at `https://github.com/collidor/collidor.git`
  (`directory` = the package folder). npm provenance fails if that does not match the repository the
  workflow runs in; adjust it if the monorepo lives elsewhere.
- **Pages.** Settings → Pages → Source: GitHub Actions.
- `main` must allow the workflow's `GITHUB_TOKEN` to push release commits.

## Notes

- Commit scope matters: a commit that touches several packages bumps each of them.
- A package is not bumped just because a workspace dependency was released; change something in it
  (`fix(deps): ...`) if it should follow.

## Tooling

One toolchain, [Vite+](https://viteplus.dev) (`vite-plus`, one version via the pnpm catalog):

| Task        | Command          | Notes                                                               |
| ----------- | ---------------- | ------------------------------------------------------------------- |
| format+lint | `pnpm check`     | Oxfmt + Oxlint over the whole workspace, config in `vite.config.ts` |
| format      | `pnpm fmt`       | `pnpm fmt:check` in CI                                              |
| build       | `pnpm build`     | `vp pack` (tsdown) per library, `vp build` for apps; run by Turbo   |
| test        | `pnpm test`      | Vitest via `vp test run`; import from `vite-plus/test`              |
| typecheck   | `pnpm typecheck` | `tsc --noEmit` per package                                          |

Deno is only used to publish to JSR (`deno publish`); `deno.json` / `jsr.json` exist for that and no test
runs on Deno. Lit packages (`ui`, `ui-forms`) are excluded from embedded-template formatting on purpose
(see the override in `vite.config.ts`): reflowing `html` templates changes `textContent`.
