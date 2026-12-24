// SPDX-License-Identifier: MIT
// git-scope.test.mjs — complete git scope enumeration for git-changed checks.
// Regression for the committed-rename false PASS: git's default rename
// detection shows only the NEW path, so a renamed forbidden/protected file
// slipped past a forbidden-path check. changedFiles() now uses --no-renames so
// a rename is delete(old)+add(new) and the old path is always enumerated.

import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { makeTempDir, cleanup, runFixture } from "./helpers.mjs";

function git(dir, args) {
  execFileSync("git", args, { cwd: dir, stdio: "ignore", env: {
    ...process.env, GIT_AUTHOR_NAME: "V", GIT_AUTHOR_EMAIL: "v@e.c", GIT_COMMITTER_NAME: "V", GIT_COMMITTER_EMAIL: "v@e.c",
  } });
}

test("committed rename of a forbidden path is caught (old path enumerated)", async () => {
  const dir = makeTempDir();
  try {
    git(dir, ["init", "-q"]);
    git(dir, ["config", "user.email", "v@e.c"]);
    git(dir, ["config", "user.name", "V"]);
    git(dir, ["config", "commit.gpgsign", "false"]);
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, "src/forbidden.txt"), "identical content kept across the rename\n");
    writeFileSync(join(dir, "verification.json"), JSON.stringify({
      checks: [{ id: "g", type: "git-changed", title: "forbidden unchanged", forbiddenPaths: ["src/forbidden.txt"], required: true }],
    }));
    git(dir, ["add", "-A"]); git(dir, ["commit", "-q", "-m", "baseline"]);
    const base = execFileSync("git", ["rev-parse", "HEAD"], { cwd: dir }).toString().trim();
    // commit a clean rename (git will detect it as R100)
    git(dir, ["mv", "src/forbidden.txt", "src/moved.txt"]);
    git(dir, ["add", "-A"]); git(dir, ["commit", "-q", "-m", "rename forbidden"]);
    const out = await runFixture(dir, { baseline: base });
    const g = out.result.checks.find((c) => c.id === "g");
    assert.equal(g.status, "FAIL", "a renamed forbidden path must be caught, not hidden by rename detection");
    assert.equal(out.overall, "FAIL");
  } finally {
    cleanup(dir);
  }
});

test("a rename that does NOT touch a forbidden path still passes (positive control)", async () => {
  const dir = makeTempDir();
  try {
    git(dir, ["init", "-q"]);
    git(dir, ["config", "user.email", "v@e.c"]);
    git(dir, ["config", "user.name", "V"]);
    git(dir, ["config", "commit.gpgsign", "false"]);
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, "src/a.txt"), "content\n");
    writeFileSync(join(dir, "verification.json"), JSON.stringify({
      checks: [{ id: "g", type: "git-changed", title: "protected other.txt", forbiddenPaths: ["src/other.txt"], required: true }],
    }));
    git(dir, ["add", "-A"]); git(dir, ["commit", "-q", "-m", "baseline"]);
    const base = execFileSync("git", ["rev-parse", "HEAD"], { cwd: dir }).toString().trim();
    git(dir, ["mv", "src/a.txt", "src/b.txt"]);
    git(dir, ["add", "-A"]); git(dir, ["commit", "-q", "-m", "rename a"]);
    const out = await runFixture(dir, { baseline: base });
    assert.equal(out.overall, "PASS", "a rename not touching a forbidden path must pass");
  } finally {
    cleanup(dir);
  }
});
