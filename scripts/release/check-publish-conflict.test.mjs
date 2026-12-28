import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { isPublishConflict } from "./check-publish-conflict.mjs";

const version = "7.4.0";
const result = (code, summary, detail = "") => ({ error: { code, summary, detail } });

for (const [label, error] of [
  [
    "npm CLI duplicate",
    result(undefined, "You cannot publish over the previously published versions: 7.4.0."),
  ],
  ["npm conflict code", result("EPUBLISHCONFLICT", "Cannot publish over existing version.")],
  [
    "registry published duplicate",
    result(
      "E403",
      "403 Forbidden",
      "You cannot publish over the previously published versions: 7.4.0.",
    ),
  ],
  ["registry staged duplicate", result("E409", "Package version 7.4.0 has already been staged.")],
  ["registry existing version", result("E409", "Package version 7.4.0 already exists.")],
  ["registry stage conflict", result("E409", "Cannot stage over existing version.")],
]) {
  if (typeof label !== "string") throw new TypeError("Invalid test label");
  await test(`accepts ${label}`, () => assert.equal(isPublishConflict(error, version), true));
}

for (const [label, error] of [
  ["authentication", result("ENEEDAUTH", "This command requires you to be logged in")],
  ["permissions", result("E403", "You do not have permission to publish this package")],
  ["generic conflict", result("E409", "Conflict")],
  ["network", result("ECONNRESET", "socket hang up")],
  ["registry outage", result("E503", "Service unavailable")],
  ["provenance", result("E403", "Provenance verification failed")],
  [
    "higher latest tag",
    result(undefined, "Cannot implicitly apply latest because version 8.0.0 is higher"),
  ],
  ["another version", result("E409", "Package version 7.4.1 already exists.")],
  ["version prefix", result("E409", "Package version 7.4.00 already exists.")],
  ["different prerelease", result("E409", "Package version 7.4.0-beta.1 already exists.")],
  ["auth code with duplicate text", result("E401", "Package version 7.4.0 already exists.")],
  ["success response", { name: "@collidor/command", version }],
  ["empty response", null],
]) {
  if (typeof label !== "string") throw new TypeError("Invalid test label");
  await test(`rejects ${label}`, () => assert.equal(isPublishConflict(error, version), false));
}

await test("CLI exits 0 only for duplicate JSON and rejects unrelated or malformed output", () => {
  const dir = mkdtempSync(join(tmpdir(), "collidor-publish-conflict-"));
  const file = join(dir, "result.json");
  const script = fileURLToPath(new URL("./check-publish-conflict.mjs", import.meta.url));
  try {
    for (const [content, status] of [
      [JSON.stringify(result("E409", "Package version 7.4.0 already exists.")), 0],
      [JSON.stringify(result("ENEEDAUTH", "Login required")), 1],
      ["not JSON", 1],
      ["", 1],
      ["{}", 1],
    ]) {
      writeFileSync(file, content);
      const run = spawnSync(process.execPath, [script, "@collidor/command", version, file], {
        encoding: "utf8",
      });
      assert.equal(run.status, status, run.stderr);
      if (status === 0) assert.match(run.stdout, /already published or staged/);
    }
    rmSync(file);
    assert.equal(
      spawnSync(process.execPath, [script, "@collidor/command", version, file]).status,
      1,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

await test("workflow preserves npm success and failures, converting only duplicates to exit 0", () => {
  const workflow = readFileSync(
    new URL("../../.github/workflows/publish.yml", import.meta.url),
    "utf8",
  );
  const block = workflow.match(
    /        run: \|\n(          result="\$RUNNER_TEMP\/npm-stage-result.json"[\s\S]*?)(?=\n\n)/,
  )?.[1];
  assert.ok(block, "Publish shell step must exist");
  const dir = mkdtempSync(join(tmpdir(), "collidor-publish-workflow-"));
  // Only npm is mocked; the actual workflow shell and duplicate guard execute unchanged.
  const mock = 'function npm() { printf "%s\\n" "$MOCK_RESULT"; return "$MOCK_STATUS"; }\n';
  try {
    for (const [code, summary, npmStatus, expected] of [
      ["", "", 0, 0],
      ["E409", "Package version 7.4.0 already exists.", 1, 0],
      ["ENEEDAUTH", "Login required", 1, 1],
      ["ECONNRESET", "socket hang up", 17, 17],
    ]) {
      const run = spawnSync(
        "bash",
        ["--noprofile", "--norc", "-e", "-o", "pipefail", "-c", mock + block],
        {
          encoding: "utf8",
          cwd: fileURLToPath(new URL("../..", import.meta.url)),
          env: {
            ...process.env,
            RUNNER_TEMP: dir,
            PACKAGE_NAME: "@collidor/command",
            PACKAGE_VERSION: version,
            TARBALL: "unused.tgz",
            MOCK_RESULT: JSON.stringify(result(code, summary)),
            MOCK_STATUS: String(npmStatus),
          },
        },
      );
      assert.equal(run.status, expected, run.stderr);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
