// SPDX-License-Identifier: MIT
// av11-evidence-integrity.test.mjs — re-audit S1/S2/S3: a required file/artifact
// check verifies bytes at the instant it reads them; a LATER check must not be
// able to change those bytes while keeping the PASS. The runner re-reads every
// passing required file/artifact after all checks and fails on drift.

import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { makeTempDir, cleanup, initGitRepo, gitCommitAll, writeConfig, runFixture, NODE } from "./helpers.mjs";

const validSha = createHash("sha256").update("valid").digest("hex");

test("S1: a command restores wrong bytes after the artifact check -> FAIL", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFileSync(join(dir, "result"), "invalid"); // final committed bytes are wrong
    writeConfig(dir, { checks: [
      { id: "mk", type: "command", title: "write valid", required: true, cmd: [NODE, "-e", "require('fs').writeFileSync('result','valid')"] },
      { id: "art", type: "artifact", title: "required artifact", required: true, path: "result", sha256: validSha },
      { id: "wreck", type: "command", title: "restore wrong bytes", required: true, cmd: [NODE, "-e", "require('fs').writeFileSync('result','invalid')"] },
    ] });
    gitCommitAll(dir, "result=invalid at HEAD");
    const out = await runFixture(dir, { trustCommands: true });
    assert.notEqual(out.overall, "PASS", "the artifact's bytes changed after it was verified");
    assert.ok(out.result.checks.some((c) => c.id === "__final_state__" && c.status === "FAIL"));
  } finally { cleanup(dir); }
});

test("S3: a later command overwrites the verified artifact -> FAIL", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFileSync(join(dir, "result"), "valid");
    writeConfig(dir, { checks: [
      { id: "art", type: "artifact", title: "required artifact", required: true, path: "result", sha256: validSha },
      { id: "wreck", type: "command", title: "overwrite", required: true, cmd: [NODE, "-e", "require('fs').writeFileSync('result','invalid')"] },
    ] });
    gitCommitAll(dir, "result=valid");
    const out = await runFixture(dir, { trustCommands: true });
    assert.notEqual(out.overall, "PASS");
  } finally { cleanup(dir); }
});

test("S4 control: a stable required artifact + unrelated output -> PASS", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFileSync(join(dir, "result"), "valid");
    writeConfig(dir, { checks: [
      { id: "art", type: "artifact", title: "required artifact", required: true, path: "result", sha256: validSha },
      { id: "extra", type: "command", title: "unrelated output", required: true, cmd: [NODE, "-e", "require('fs').writeFileSync('other','x')"] },
    ] });
    gitCommitAll(dir, "result=valid");
    const out = await runFixture(dir, { trustCommands: true });
    assert.equal(out.overall, "PASS", "a stable artifact with unrelated output must still pass");
  } finally { cleanup(dir); }
});

test("S8: regression whose test target is absent at the baseline -> not a valid fail-before", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFileSync(join(dir, "result"), "valid");
    gitCommitAll(dir, "baseline WITHOUT the test file");
    const base = (await import("node:child_process")).execFileSync("git", ["rev-parse", "HEAD"], { cwd: dir }).toString().trim();
    // test file added only in the candidate
    writeFileSync(join(dir, "t.cjs"), "require('assert').equal(require('fs').readFileSync('result','utf8'),'valid')");
    writeConfig(dir, { checks: [
      { id: "guard", type: "regression", title: "regression", required: true, cmd: [NODE, "t.cjs"], baselineRef: base },
    ] });
    gitCommitAll(dir, "candidate adds t.cjs");
    const out = await runFixture(dir, { trustCommands: true });
    assert.notEqual(out.overall, "PASS", "a missing-target baseline failure is not a guarding assertion");
  } finally { cleanup(dir); }
});
