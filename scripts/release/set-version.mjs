// Writes a release version into the current package's manifests.
//
//   node set-version.mjs 1.2.3        (cwd = package directory)
//
// Called by semantic-release's `prepare` step (@semantic-release/exec) so the version ends up in
// the release commit. `package.json` is always updated; `deno.json` / `jsr.json` are kept in sync
// when the package is also published to JSR.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const version = process.argv[2];
if (!version || !/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version)) {
  console.error(`set-version: invalid version "${version}"`);
  process.exit(1);
}

for (const file of ["package.json", "deno.json", "jsr.json"]) {
  if (!existsSync(file)) continue;
  const raw = readFileSync(file, "utf8");
  if (!("version" in JSON.parse(raw))) continue;
  // Replace the value in place. Re-serialising with JSON.stringify would expand every short array
  // onto several lines and `vp check` (the formatter) would then fail on the release commit.
  const next = raw.replace(/^(\s*"version"\s*:\s*)"[^"]*"/m, `$1"${version}"`);
  if (JSON.parse(next).version !== version) {
    console.error(`set-version: could not update ${file}`);
    process.exit(1);
  }
  writeFileSync(file, next);
  console.log(`${file} -> ${version}`);
}
