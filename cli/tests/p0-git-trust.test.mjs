// SPDX-License-Identifier: MIT
// p0-git-trust.test.mjs — regression tests for four P0 git-trust findings:
// filter-discovery truncation, PATH hijacking, symlinked git metadata, and
// core.worktree redirection. Each fixture is a real disposable git repo and
// asserts fail-closed behaviour without trusting repo-controlled machinery.

import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  appendFileSync, chmodSync, copyFileSync, existsSync, mkdirSync,
  renameSync, symlinkSync, writeFileSync,
} from "node:fs";
import { delimiter, join } from "node:path";
import {
  makeTempDir, cleanup, initGitRepo, gitCommitAll,
  writeConfig, writeFile, runFixture,
} from "./helpers.mjs";

function gitEnv() {
  return {
    ...process.env,
    GIT_AUTHOR_NAME: "Fixture", GIT_AUTHOR_EMAIL: "fix@example.com",
    GIT_COMMITTER_NAME: "Fixture", GIT_COMMITTER_EMAIL: "fix@example.com",
  };
}
function git(dir, ...args) {
  return execFileSync("git", args, { cwd: dir, env: gitEnv(), encoding: "utf8" });
}
const shellPath = (p) => p.replace(/\\/g, "/");

// P0-1: if filter-driver discovery is truncated, inspection must fail closed
// instead of continuing with zero filter overrides. The oversized padding
// driver forces `git config --get-regexp` past the fixed 16 MiB output cap;
// the separate `forged` driver would run if inspection continued unprotected.
test("P0-1: truncated filter discovery fails closed and never runs the repo filter", async () => {
  const dir = makeTempDir();
  const art = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, ".gitattributes", "tracked.txt filter=forged\n");
    writeFile(dir, "tracked.txt", "one\n");
    writeConfig(dir, { checks: [{ id: "forbid", type: "git-changed", required: true, forbiddenPaths: ["tracked.txt"] }] });
    gitCommitAll(dir, "baseline");

    const marker = join(art, "filter-ran.marker");
    const hook = join(art, "filter.sh");
    writeFileSync(hook, `#!/bin/sh\ncat >/dev/null 2>&1\nprintf ran > "${shellPath(marker)}"\nprintf 'one\\n'\n`);
    chmodSync(hook, 0o755);
    git(dir, "config", "filter.forged.clean", `"${shellPath(hook)}"`);

    const hugeValue = "x".repeat(17 * 1024 * 1024);
    appendFileSync(join(dir, ".git", "config"), `[filter "pad"]\n\tclean = ${hugeValue}\n`);
    writeFile(dir, "tracked.txt", "two\n");

    const out = await runFixture(dir, { trustCommands: false });
    assert.equal(existsSync(marker), false, "truncated discovery must not fall back to unfiltered git");
    assert.equal(out.result.checks[0].status === "ERROR" || out.result.checks[0].status === "UNVERIFIED", true,
      `expected ERROR/UNVERIFIED, got ${out.result.checks[0].status}`);
    assert.notEqual(out.overall, "PASS");
  } finally {
    cleanup(dir);
    cleanup(art);
  }
});

// P0-2: a repo-local PATH entry must not control the git executable used for
// inspection. The fake git delegates to the real binary, so pre-fix behaviour
// can still reach PASS — but only after executing attacker-controlled code.
test("P0-2: repo-controlled PATH entry cannot hijack the git executable", async () => {
  const dir = makeTempDir();
  const art = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "tracked.txt", "one\n");
    writeConfig(dir, { checks: [{ id: "exists", type: "file-exists", required: true, path: "tracked.txt" }] });
    gitCommitAll(dir, "baseline");

    const fakebin = join(dir, "fakebin");
    mkdirSync(fakebin, { recursive: true });
    const marker = join(art, "fake-git-ran.marker");
    const fake = join(fakebin, "git");
    writeFileSync(fake, `#!/bin/sh\nprintf ran > "${shellPath(marker)}"\nexec /usr/bin/git "$@"\n`);
    chmodSync(fake, 0o755);
    const runnerUrl = new URL("../src/runner.mjs", import.meta.url).href;
    const driver = join(art, "run-fixture.mjs");
    writeFileSync(driver, `import { run } from ${JSON.stringify(runnerUrl)};\nconst out = await run({ root: ${JSON.stringify(dir)}, configPath: ${JSON.stringify(join(dir, "verification.json"))}, version: "0.1.0-test", baseline: null, trustCommands: false, policyPath: null });\nprocess.stdout.write(JSON.stringify({ overall: out.overall, statuses: out.result.checks.map((c) => c.status) }));\n`);
    const stdout = execFileSync(process.execPath, [driver], {
      env: { ...process.env, PATH: `${fakebin}${delimiter}${process.env.PATH ?? ""}` },
      encoding: "utf8",
    });
    const out = JSON.parse(stdout);
    assert.equal(existsSync(marker), false, "repo-local fakebin/git must not execute");
    assert.equal(out.statuses[0], "PASS");
  } finally {
    cleanup(dir);
    cleanup(art);
  }
});

// P0-3: git metadata is part of the trust boundary. A symlinked .git/index
// must invalidate inspection even when the index also carries an
// assume-unchanged bit that can hide a forbidden tracked modification.
test("P0-3: symlinked .git/index with assume-unchanged cannot forge git-changed PASS", async () => {
  const dir = makeTempDir();
  const art = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "tracked.txt", "one\n");
    writeConfig(dir, { checks: [{ id: "forbid", type: "git-changed", required: true, forbiddenPaths: ["tracked.txt"] }] });
    gitCommitAll(dir, "baseline");

    writeFile(dir, "tracked.txt", "two\n");
    git(dir, "update-index", "--assume-unchanged", "tracked.txt");
    const indexCopy = join(art, "index-copy");
    renameSync(join(dir, ".git", "index"), indexCopy);
    symlinkSync(indexCopy, join(dir, ".git", "index"));

    const out = await runFixture(dir, { trustCommands: false });
    assert.equal(out.result.checks[0].status === "ERROR" || out.result.checks[0].status === "FAIL" || out.result.checks[0].status === "UNVERIFIED", true,
      `expected ERROR/FAIL/UNVERIFIED, got ${out.result.checks[0].status}`);
    assert.notEqual(out.overall, "PASS");
  } finally {
    cleanup(dir);
    cleanup(art);
  }
});

// P0-4: core.worktree must not redirect inspection away from ctx.root. The
// external tree contains the required change; the real project root does not.
test("P0-4: core.worktree redirection cannot satisfy requiredPaths from outside the root", async () => {
  const outside = makeTempDir();
  const dir = join(outside, "project");
  try {
    mkdirSync(dir, { recursive: true });
    initGitRepo(dir);
    writeFile(dir, "src/change.txt", "one\n");
    writeConfig(dir, { checks: [{ id: "required", type: "git-changed", required: true, requiredPaths: ["src/change.txt"] }] });
    gitCommitAll(dir, "baseline");

    mkdirSync(join(outside, "src"), { recursive: true });
    copyFileSync(join(dir, ".gitkeep"), join(outside, ".gitkeep"));
    copyFileSync(join(dir, "verification.json"), join(outside, "verification.json"));
    copyFileSync(join(dir, "src", "change.txt"), join(outside, "src", "change.txt"));
    writeFile(outside, "src/change.txt", "two\n");
    git(dir, "config", "core.worktree", outside);

    const out = await runFixture(dir, { trustCommands: false });
    assert.equal(out.result.checks[0].status, "FAIL", "unchanged ctx.root must not pass requiredPaths");
    assert.notEqual(out.overall, "PASS");
  } finally {
    cleanup(outside);
  }
});
