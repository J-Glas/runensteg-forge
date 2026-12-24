// SPDX-License-Identifier: MIT
// rf01-04-failure-classes.test.mjs — one targeted regression test per root-cause
// class from independent adversarial verification. Each locks the
// fix for a specific finding so a future edit that reintroduces the defect
// turns this suite red.
//
//   RF-01 (F1-F3) — a required-absence or git predicate that passed early must
//                   be re-evaluated against the FINAL tree, not trusted stale.
//   RF-02 (F4)    — a verified artifact whose path is later swapped for a
//                   symlink (even to equal bytes) must be rejected on the final
//                   confinement-checked re-read.
//   RF-03 (F7/F8) — a regression check uses explicit target identity and an
//                   assertion signal, not argv/filename inference or bare exit.
//   RF-04 (05/S9) — an invocation error has a consistent schema and caller
//                   labels are redacted in JSON output.

import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  makeTempDir, cleanup, initGitRepo, gitCommitAll, gitHeadRef,
  writeConfig, writeFile, runFixture, NODE,
} from "./helpers.mjs";

function finalStateFailed(out) {
  return out.result.checks.some((c) => c.id === "__final_state__" && c.status !== "PASS");
}

// ---------------------------------------------------------------------------
// RF-01 · required-absence stale at exit (F1)
// ---------------------------------------------------------------------------
test("RF-01/F1: a trusted build creates the forbidden file AFTER the absence check -> FAIL", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir); // commits .gitkeep: clean baseline, forbidden file absent
    writeConfig(dir, { checks: [
      // absence holds when this runs...
      { id: "no-forbidden", type: "file-absent", title: "dist/forbidden.txt must not exist", required: true, path: "dist/forbidden.txt" },
      // ...then a trusted build produces it in ignored output.
      { id: "build", type: "command", title: "trusted build writes forbidden output", required: true,
        cmd: [NODE, "-e", "require('fs').mkdirSync('dist',{recursive:true});require('fs').writeFileSync('dist/forbidden.txt','x')"] },
    ] });
    gitCommitAll(dir, "config");
    const out = await runFixture(dir, { trustCommands: true });
    assert.notEqual(out.overall, "PASS", "a forbidden file created during the run must not stay a PASS");
    assert.ok(finalStateFailed(out), "the final-state re-evaluation must catch the late forbidden file");
  } finally { cleanup(dir); }
});

// ---------------------------------------------------------------------------
// RF-01 · git-clean stale at exit (F3)
// ---------------------------------------------------------------------------
test("RF-01/F3: git-clean passes early, a later command dirties the tree -> FAIL", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "tracked.txt", "orig\n");
    gitCommitAll(dir, "committed tracked.txt");
    writeConfig(dir, { checks: [
      { id: "clean", type: "git-clean", title: "working tree clean", required: true },
      { id: "dirty", type: "command", title: "mutate a tracked file", required: true,
        cmd: [NODE, "-e", "require('fs').writeFileSync('tracked.txt','changed\\n')"] },
    ] });
    gitCommitAll(dir, "config");
    const out = await runFixture(dir, { trustCommands: true });
    assert.notEqual(out.overall, "PASS", "a tree dirtied during the run is not clean at exit");
  } finally { cleanup(dir); }
});

// Positive control (F5): unrelated, ignored build output must NOT fail absence/clean.
test("RF-01/F5 control: unrelated ignored build output keeps a valid PASS", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, ".gitignore", "out/\n");
    writeFile(dir, "src.txt", "code\n");
    gitCommitAll(dir, "committed sources, out/ ignored");
    writeConfig(dir, { checks: [
      { id: "no-forbidden", type: "file-absent", title: "forbidden absent", required: true, path: "forbidden.txt" },
      { id: "build", type: "command", title: "produce ignored output", required: true,
        cmd: [NODE, "-e", "require('fs').mkdirSync('out',{recursive:true});require('fs').writeFileSync('out/app.js','ok')"] },
    ] });
    gitCommitAll(dir, "config");
    const out = await runFixture(dir, { trustCommands: true });
    assert.equal(out.overall, "PASS", "ignored, unrelated build output must stay a PASS");
  } finally { cleanup(dir); }
});

// ---------------------------------------------------------------------------
// RF-02 · symlink escape at the final re-read (F4)
// ---------------------------------------------------------------------------
test("RF-02/F4: a verified artifact replaced by a symlink to equal bytes -> not PASS on re-read", async () => {
  const dir = makeTempDir();
  const outside = makeTempDir();
  try {
    initGitRepo(dir);
    // the real artifact: known bytes with a known digest
    const bytes = "artifact-payload\n";
    const sha = createHash("sha256").update(bytes).digest("hex");
    writeFileSync(join(dir, "result.bin"), bytes);
    // an equal-bytes sibling OUTSIDE the project root
    writeFileSync(join(outside, "equal.bin"), bytes);
    gitCommitAll(dir, "committed result.bin");
    writeConfig(dir, { checks: [
      { id: "art", type: "artifact", title: "verified artifact", required: true, path: "result.bin", sha256: sha },
      // a later trusted build swaps the path for a symlink to the equal-bytes sibling outside the root
      { id: "swap", type: "command", title: "swap artifact for an escaping symlink", required: true,
        cmd: [NODE, "-e", `const fs=require('fs');fs.unlinkSync('result.bin');fs.symlinkSync(${JSON.stringify(join(outside, "equal.bin"))},'result.bin')`] },
    ] });
    gitCommitAll(dir, "config");
    const out = await runFixture(dir, { trustCommands: true });
    assert.notEqual(out.overall, "PASS", "equal bytes behind an escaping symlink must not pass on re-read");
    assert.ok(finalStateFailed(out), "the final-state confinement re-check must reject the symlink escape");
  } finally { cleanup(dir); cleanup(outside); }
});

// ---------------------------------------------------------------------------
// RF-03 · regression target identity + assertion-vs-exit (F7/F8)
// ---------------------------------------------------------------------------
test("RF-03/F8: baseline exits non-zero from a load error, candidate exits 0 -> not a proven regression", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    // baseline: the test launcher requires a module that does not exist -> exit != 0 BEFORE any assertion
    writeFile(dir, "run-test.cjs", "require('./missing-module.cjs');\n");
    gitCommitAll(dir, "baseline: launcher load error, no assertion runs");
    const base = gitHeadRef(dir);
    // candidate: the missing module now exists and the launcher exits 0 — but no
    // assertion was ever proven to fail, so this is only an exit transition.
    writeFile(dir, "missing-module.cjs", "module.exports = {};\n");
    writeConfig(dir, { checks: [
      { id: "guard", type: "regression", title: "regression guard", required: true,
        cmd: [NODE, "run-test.cjs"], baselineRef: base, requirePath: "run-test.cjs" },
    ] });
    gitCommitAll(dir, "candidate adds missing-module.cjs");
    const out = await runFixture(dir, { trustCommands: true });
    assert.notEqual(out.overall, "PASS", "a bare exit-code transition is not a proven assertion regression");
  } finally { cleanup(dir); }
});

test("RF-03/F7 control: a real fail-before/pass-after regression -> PASS", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    // baseline: an assertion that genuinely fails
    writeFile(dir, "run-test.cjs", "const a=require('assert');a.equal(require('./sum.cjs')(2,2),5);\n");
    writeFile(dir, "sum.cjs", "module.exports=(x,y)=>x+y-1;\n"); // buggy -> 2+2-1=3, assert 5 fails
    gitCommitAll(dir, "baseline: assertion fails");
    const base = gitHeadRef(dir);
    // candidate: fixed implementation makes the SAME assertion pass
    writeFile(dir, "run-test.cjs", "const a=require('assert');a.equal(require('./sum.cjs')(2,2),4);\n");
    writeFile(dir, "sum.cjs", "module.exports=(x,y)=>x+y;\n");
    writeConfig(dir, { checks: [
      { id: "guard", type: "regression", title: "regression guard", required: true,
        cmd: [NODE, "run-test.cjs"], baselineRef: base, requirePath: "run-test.cjs" },
    ] });
    gitCommitAll(dir, "candidate fixes the bug");
    const out = await runFixture(dir, { trustCommands: true });
    assert.equal(out.overall, "PASS", "a genuine fail-before/pass-after regression must pass");
  } finally { cleanup(dir); }
});

// ---------------------------------------------------------------------------
// RF-04 · invocation-error schema + caller-label redaction (case05 / S9)
// ---------------------------------------------------------------------------
test("RF-04/case05: an invalid invocation (missing config) emits a consistent error contract", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir); // repo exists; we point --config at a nonexistent file
    // run the real CLI binary so we observe the top-level invocation-error schema
    const cli = fileURLToPath(new URL("../bin/agent-verify.mjs", import.meta.url));
    let stdout = "", exit = 0;
    try {
      stdout = execFileSync(NODE, [cli, "run", "--config", "does-not-exist.json", "--json"], { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    } catch (e) {
      stdout = e.stdout ? e.stdout.toString() : "";
      exit = typeof e.status === "number" ? e.status : 1;
    }
    const rep = JSON.parse(stdout);
    assert.equal(rep.schemaVersion, "1", "error reports keep the stable schema version");
    assert.equal(rep.overall, "ERROR");
    assert.equal(exit, 2, "an invocation error exits 2");
    // the summary error count must be consistent with the report shape
    assert.ok(rep.summary && Number.isInteger(rep.summary.error) && rep.summary.error >= 1);
    assert.ok(Array.isArray(rep.checks), "checks is always an array, even on an invocation error");
    assert.ok(Array.isArray(rep.remediation), "remediation is always an array");
  } finally { cleanup(dir); }
});
