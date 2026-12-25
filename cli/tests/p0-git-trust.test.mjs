// SPDX-License-Identifier: MIT
// P0-1: incomplete filter discovery must never degrade to no overrides.

import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync, chmodSync } from "node:fs";
import { join } from "node:path";
import { makeTempDir, cleanup, initGitRepo, gitCommitAll, writeConfig, runFixture } from "./helpers.mjs";

const gitEnv = () => ({
  ...process.env,
  GIT_AUTHOR_NAME: "Fixture", GIT_AUTHOR_EMAIL: "fix@example.com",
  GIT_COMMITTER_NAME: "Fixture", GIT_COMMITTER_EMAIL: "fix@example.com",
});
const git = (dir, ...args) => execFileSync("git", args, { cwd: dir, env: gitEnv(), encoding: "utf8" });

test("P0-1: truncated filter discovery fails closed without executing the filter", async () => {
  const dir = makeTempDir();
  const marker = join(dir, "..", `p0-1-marker-${process.pid}`);
  const helper = join(dir, "..", `p0-1-filter-${process.pid}.sh`);
  try {
    initGitRepo(dir);
    writeFileSync(join(dir, ".gitattributes"), "tracked.txt filter=zcanary\n");
    writeFileSync(join(dir, "tracked.txt"), "BASE\n");
    writeConfig(dir, { checks: [{ id: "gate", type: "git-changed", required: true, forbiddenPaths: ["tracked.txt"] }] });
    gitCommitAll(dir, "baseline");
    writeFileSync(helper, `#!/bin/sh\nprintf 'CANARY\\n' >> '${marker}'\nprintf 'BASE\\n'\n`);
    chmodSync(helper, 0o755);
    const config = join(dir, ".git", "config");
    const { appendFileSync } = await import("node:fs");
    appendFileSync(config, `\n[filter "pad"]\n\tclean = ${"x".repeat(17 * 1024 * 1024)}\n[filter "zcanary"]\n\tclean = ${helper}\n`);
    writeFileSync(join(dir, "tracked.txt"), "EVIL\n");

    const out = await runFixture(dir, { baseline: "HEAD", trustCommands: false });
    assert.equal(existsSync(marker), false, "filter program executed despite incomplete discovery");
    assert.equal(out.overall, "ERROR");
    assert.equal(out.result.checks.find((c) => c.id === "gate").status, "ERROR");
  } finally {
    cleanup(dir);
    const { rmSync } = await import("node:fs");
    rmSync(marker, { force: true });
    rmSync(helper, { force: true });
  }
});
