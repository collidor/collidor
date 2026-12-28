// Shared semantic-release config for every publishable package in the monorepo.
//
// Run it from inside a package directory:
//
//   cd command && semantic-release --extends /abs/path/to/release.config.mjs
//
// semantic-release only decides the version, writes CHANGELOG/package.json/deno.json, commits,
// tags and creates the GitHub release. It never publishes anything: `npm stage publish` and
// `deno publish` are explicit steps of .github/workflows/pipeline.yml (OIDC trusted publishing
// has to be requested by a workflow step, not from inside a subprocess).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const here = (file) => fileURLToPath(new URL(file, import.meta.url));
const pkg = JSON.parse(readFileSync("package.json", "utf8"));

export default {
  branches: ["main"],
  // One tag per package and version, e.g. `@collidor/command@7.3.4`.
  tagFormat: `${pkg.name}@` + "${version}",
  plugins: [
    // commit-analyzer + release-notes-generator, restricted to the commits that touched this
    // package's directory.
    here("scripts/release/scope-commits.mjs"),
    "@semantic-release/changelog",
    [
      "@semantic-release/exec",
      {
        prepareCmd:
          `node "${here("scripts/release/set-version.mjs")}" ` + '"${nextRelease.version}"',
      },
    ],
    [
      "@semantic-release/git",
      {
        assets: ["package.json", "deno.json", "jsr.json", "CHANGELOG.md"],
        message: "chore(release): ${nextRelease.gitTag} [skip ci]\n\n${nextRelease.notes}",
      },
    ],
    "@semantic-release/github",
  ],
};
