#!/usr/bin/env bash
# Prints the directory `deno publish` has to run in for one package. The publish command itself is
# a step of .github/workflows/publish.yml.
#
#   (cd "$(scripts/release/jsr-dir.sh toolkit)" && deno publish ...)
#
# Inside the pnpm workspace Deno resolves dependencies through the workspace (node_modules, the
# other packages' dist/), which breaks packages that pin their own JSR/npm versions in deno.json. So
# the source is copied to a temporary directory, which publishes exactly what the manifest declares.
#
# `struct` is the exception: its sources use extension-less imports and bare npm imports that only
# resolve through its package.json, so it publishes from its own folder (needs `pnpm install`).
set -euo pipefail

dir="${1:?usage: jsr-dir.sh <package-dir>}"
root="$(cd "$(dirname "$0")/../.." && pwd)"

if [ "$dir" = "struct" ]; then
  echo "$root/$dir"
  exit 0
fi

stage="$(mktemp -d)"
for file in deno.json jsr.json deno.lock README.md LICENSE; do
  if [ -e "$root/$dir/$file" ]; then cp "$root/$dir/$file" "$stage/"; fi
done
cp -R "$root/$dir/src" "$stage/src"
echo "$stage"
