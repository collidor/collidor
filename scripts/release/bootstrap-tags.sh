#!/bin/sh
# One-time setup after the packages were moved into this repository.
#
# Each package used to be tagged `vX.Y.Z` in its own repository. semantic-release now looks for
# `<name>@<version>` tags (see release.config.mjs) and, finding none, would release 1.0.0 again.
# This tags the current HEAD with the version each package.json already carries, so the next
# release is computed from the commits made after this point.
#
#   sh scripts/release/bootstrap-tags.sh          # create the tags locally
#   git push origin --tags                         # then publish them
set -eu
cd "$(dirname "$0")/../.."

for dir in $(node scripts/release/packages.mjs --tagless); do
  tag=$(node -p "const p=require('./$dir/package.json'); p.name + '@' + p.version")
  echo "tag $tag"
  git tag -a "$tag" -m "baseline $tag"
done
