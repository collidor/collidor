// semantic-release plugin: analyse a package using only the commits that touched its directory.
//
// semantic-release has no monorepo support: without this every package would be bumped (and
// get release notes) from every commit of the repository. semantic-release hands each plugin a
// deep clone of the context, so the commit list cannot be filtered "in place" for other plugins.
// This plugin therefore wraps the two steps that read the commits, @semantic-release/commit-analyzer
// (how big is the bump) and @semantic-release/release-notes-generator (the notes), and runs them
// on the filtered list. Do not list those two plugins separately in the config.
import { execFileSync } from "node:child_process";
import { analyzeCommits as analyze } from "@semantic-release/commit-analyzer";
import { generateNotes as notes } from "@semantic-release/release-notes-generator";

const git = (cwd, args) =>
  execFileSync("git", args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

function scoped(context) {
  const { cwd, commits, logger } = context;
  // path of the package relative to the git root, e.g. `command/`
  const prefix = git(cwd, ["rev-parse", "--show-prefix"]).trim();

  const touches = (hash) =>
    git(cwd, ["show", "--first-parent", "-m", "--name-only", "--format=", hash])
      .split("\n")
      .some((file) => file && file.startsWith(prefix));

  const kept = commits.filter((commit) => touches(commit.hash));
  logger.log("%d of %d commits touch %s", kept.length, commits.length, prefix || "the repo root");
  return { ...context, commits: kept };
}

export const analyzeCommits = (pluginConfig, context) => analyze(pluginConfig, scoped(context));

export const generateNotes = (pluginConfig, context) => notes(pluginConfig, scoped(context));
