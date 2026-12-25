// SPDX-License-Identifier: MIT
// P0-1: incomplete filter discovery must never degrade to no overrides.

import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, writeFileSync, chmodSync, mkdirSync } from "node:fs";
import { delimiter, join } from "node:path";
import { fileURLToPath } from "node:url";
import { makeTempDir, cleanup, initGitRepo, gitCommitAll, writeConfig, runFixture } from "./helpers.mjs";

const gitEnv = () => ({
  ...process.env,
  GIT_AUTHOR_NAME: "Fixture", GIT_AUTHOR_EMAIL: "fix@example.com",
  GIT_COMMITTER_NAME: "Fixture", GIT_COMMITTER_EMAIL: "fix@example.com",
});
const git = (dir, ...args) => execFileSync("git", args, { cwd: dir, env: gitEnv(), encoding: "utf8" });
const CLI = fileURLToPath(new URL("../bin/agent-verify.mjs", import.meta.url));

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

test("P0-2: repository and relative PATH git entries are ignored", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFileSync(join(dir, ".gitignore"), "fakebin/\nmarker\nverification.json\nreceipt.json\n");
    writeFileSync(join(dir, "tracked.txt"), "BASE\n");
    writeConfig(dir, { checks: [{ id: "gate", type: "git-changed", required: true, forbiddenPaths: ["tracked.txt"] }] });
    gitCommitAll(dir, "baseline");
    writeFileSync(join(dir, "tracked.txt"), "EVIL\n");

    const realGit = execFileSync("which", ["git"], { encoding: "utf8" }).trim();
    const fakebin = join(dir, "fakebin");
    mkdirSync(fakebin);
    const { symlinkSync } = await import("node:fs");
    symlinkSync(realGit, join(fakebin, "git.real"));
    writeFileSync(join(fakebin, "git"), `#!/bin/sh\nprintf 'CANARY\\n' >> "$PWD/marker"\nexec "$(dirname "$0")/git.real" "$@"\n`);
    chmodSync(join(fakebin, "git"), 0o755);

    const run = spawnSync(process.execPath, [CLI, "run", "--json", "--baseline", "HEAD"], {
      cwd: dir,
      env: { ...gitEnv(), PATH: [".", "fakebin", process.env.PATH].join(delimiter) },
      encoding: "utf8",
    });
    assert.equal(run.status, 1, run.stderr);
    assert.equal(existsSync(join(dir, "marker")), false, "repository-controlled git executed");
    const receipt = JSON.parse(run.stdout);
    assert.equal(receipt.overall, "FAIL");
    assert.equal(receipt.checks.find((c) => c.id === "gate").status, "FAIL");
  } finally {
    cleanup(dir);
  }
});

test("P0-3: a symlinked git index fails closed", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFileSync(join(dir, ".gitignore"), "outside-index\nverification.json\n");
    writeFileSync(join(dir, "tracked.txt"), "BASE\n");
    writeConfig(dir, { checks: [{ id: "gate", type: "git-changed", required: true, forbiddenPaths: ["tracked.txt"] }] });
    gitCommitAll(dir, "baseline");
    const index = join(dir, ".git", "index");
    const outsideIndex = join(dir, "outside-index");
    const { copyFileSync, rmSync, symlinkSync } = await import("node:fs");
    copyFileSync(index, outsideIndex);
    execFileSync("git", ["update-index", "--assume-unchanged", "tracked.txt"], {
      cwd: dir, env: { ...gitEnv(), GIT_INDEX_FILE: outsideIndex },
    });
    rmSync(index);
    symlinkSync("../outside-index", index);
    writeFileSync(join(dir, "tracked.txt"), "EVIL\n");

    const out = await runFixture(dir, { baseline: "HEAD", trustCommands: false });
    assert.equal(out.overall, "ERROR");
    const check = out.result.checks.find((c) => c.id === "gate");
    assert.equal(check.status, "ERROR");
    assert.match(check.evidence, /symlinked git index/);
  } finally {
    cleanup(dir);
  }
});

test("P0-4: core.worktree cannot redirect inspection outside ctx.root", async () => {
  const base = makeTempDir();
  const dir = join(base, "repo");
  try {
    mkdirSync(dir);
    initGitRepo(dir);
    writeFileSync(join(dir, "required.txt"), "BASE\n");
    writeConfig(dir, { checks: [{ id: "gate", type: "git-changed", required: true, requiredPaths: ["required.txt"] }] });
    gitCommitAll(dir, "baseline");
    writeFileSync(join(base, "required.txt"), "SHADOW\n");
    git(dir, "config", "core.worktree", base);

    const out = await runFixture(dir, { baseline: "HEAD", trustCommands: false });
    assert.equal(out.overall, "FAIL");
    const check = out.result.checks.find((c) => c.id === "gate");
    assert.equal(check.status, "FAIL");
    assert.match(check.evidence, /required paths did not change/);
    assert.deepEqual(check.detail.requiredUnchanged, ["required.txt"]);
  } finally {
    cleanup(base);
  }
});
