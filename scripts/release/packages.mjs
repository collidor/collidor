// Lists the publishable packages of the monorepo (top-level directories with a non-private
// package.json). Used by .github/workflows/pipeline.yml.
//
//   node scripts/release/packages.mjs --dirs      one package directory per line
//   node scripts/release/packages.mjs --pending   JSON array for the publish job matrix:
//                                                 the packages whose current version is missing on
//                                                 npm and/or JSR
//   node scripts/release/packages.mjs --tagless   directories that have no release tag yet
//
// `--pending` asks the registries instead of relying on a flag file, so a run that failed halfway
// can simply be re-run: whatever is already published is skipped.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../..", import.meta.url)));
// These publish with `npm stage publish` (approved by hand on npmjs.com) instead of `npm publish`.
const STAGED = new Set(["@collidor/ui", "@collidor/ui-forms"]);

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

export function listPackages() {
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .map((entry) => entry.name)
    .filter((dir) => existsSync(join(root, dir, "package.json")))
    .map((dir) => ({ dir, manifest: readJson(join(root, dir, "package.json")) }))
    .filter(({ manifest }) => !manifest.private)
    .map(({ dir, manifest }) => {
      const jsrFile = ["deno.json", "jsr.json"].find((file) => existsSync(join(root, dir, file)));
      const jsrManifest = jsrFile ? readJson(join(root, dir, jsrFile)) : null;
      if (jsrManifest && jsrManifest.version !== manifest.version) {
        // publishing would put the wrong version on JSR
        throw new Error(
          `${dir}/${jsrFile} is at ${jsrManifest.version} but package.json is at ${manifest.version}`,
        );
      }
      return {
        dir,
        name: manifest.name,
        version: manifest.version,
        tag: `${manifest.name}@${manifest.version}`,
        jsrName: jsrManifest ? jsrManifest.name : null,
        stage: STAGED.has(manifest.name),
      };
    })
    .sort((a, b) => a.dir.localeCompare(b.dir));
}

async function exists(url) {
  const response = await fetch(url);
  if (response.status === 404) return false;
  if (!response.ok) throw new Error(`${url} -> HTTP ${response.status}`);
  return true;
}

async function pending() {
  const rows = await Promise.all(
    listPackages().map(async (pkg) => {
      const npm = !(await exists(
        `https://registry.npmjs.org/${pkg.name.replace("/", "%2F")}/${pkg.version}`,
      ));
      const jsr =
        pkg.jsrName !== null &&
        !(await exists(`https://jsr.io/${pkg.jsrName}/${pkg.version}_meta.json`));
      return { ...pkg, npm, jsr };
    }),
  );
  return rows.filter((row) => row.npm || row.jsr);
}

function tagless() {
  const tags = execFileSync("git", ["tag", "--list"], { cwd: root, encoding: "utf8" })
    .split("\n")
    .filter(Boolean);
  // a package at 0.0.0 has never been released: semantic-release then starts at 1.0.0 on purpose
  return listPackages().filter(
    (pkg) => pkg.version !== "0.0.0" && !tags.some((tag) => tag.startsWith(`${pkg.name}@`)),
  );
}

const mode = process.argv[2];
if (mode === "--dirs") {
  console.log(
    listPackages()
      .map((pkg) => pkg.dir)
      .join("\n"),
  );
} else if (mode === "--pending") {
  console.log(JSON.stringify(await pending()));
} else if (mode === "--tagless") {
  console.log(
    tagless()
      .map((pkg) => pkg.dir)
      .join("\n"),
  );
} else {
  console.error("usage: packages.mjs --dirs | --pending | --tagless");
  process.exit(1);
}
