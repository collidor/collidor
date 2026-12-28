// Called only after npm stage publish fails. A duplicate is a successful no-op; nothing else is.
// npm's --json error is on stdout, while its original diagnostics remain visible on stderr.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function isPublishConflict(result, version) {
  const error = result?.error;
  if (!error || typeof error !== "object") return false;
  const code = error.code ?? "";
  if (!["", "E403", "E409", "EPUBLISHCONFLICT"].includes(code)) return false;
  const message = [error.summary, error.detail]
    .filter((part) => typeof part === "string")
    .join("\n");

  // Do not mistake a conflict mentioning another version for this attempted release.
  const versions = message.match(/\b\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?/g) ?? [];
  if (versions.some((found) => found !== version)) return false;

  return (
    code === "EPUBLISHCONFLICT" ||
    /cannot publish over (?:the previously published versions|(?:an? )?existing version)\b/i.test(
      message,
    ) ||
    /cannot stage over (?:an? )?existing version\b/i.test(message) ||
    /\b(?:package )?version\b[^\n]*\balready (?:exists|staged|published|been staged|been published)\b/i.test(
      message,
    )
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [name, version, file] = process.argv.slice(2);
  try {
    if (!name || !version || !file)
      throw new Error("Missing package name, version or npm result file");
    const result = JSON.parse(readFileSync(file, "utf8"));
    if (!isPublishConflict(result, version)) {
      console.error(`${name}@${version}: npm failure is not a confirmed duplicate version.`);
      process.exitCode = 1;
    } else {
      console.log(`${name}@${version} already published or staged; skipping successfully.`);
    }
  } catch (error) {
    console.error(`Cannot confirm duplicate version: ${error.message}`);
    process.exitCode = 1;
  }
}
