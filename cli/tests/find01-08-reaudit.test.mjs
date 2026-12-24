// SPDX-License-Identifier: MIT
// find01-08-reaudit.test.mjs — targeted regression tests for the independent
// re-audit findings (FIND-01..FIND-04, FIND-07) so none can recur.

import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  makeTempDir, cleanup, initGitRepo, gitCommitAll, gitHeadRef,
  writeConfig, writeFile, runFixture, NODE,
} from "./helpers.mjs";
import { redactDeep } from "../src/redact.mjs";

const CLI_BIN = fileURLToPath(new URL("../bin/agent-verify.mjs", import.meta.url));

function runCliRaw(cwd, args) {
  let stdout = "", stderr = "", exit = 0;
  try {
    stdout = execFileSync(NODE, [CLI_BIN, ...args], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (e) {
    stdout = e.stdout ? e.stdout.toString() : "";
    stderr = e.stderr ? e.stderr.toString() : "";
    exit = typeof e.status === "number" ? e.status : 1;
  }
  return { exit, stdout, stderr };
}

// ---------------------------------------------------------------------------
// FIND-01: missing baseline test file under node --test / python3 + assertFailPattern
// ---------------------------------------------------------------------------
test("FIND-01: node --test on a file missing at baseline -> FAIL (not False PASS)", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "a.mjs", "export const x = 1;\n");
    gitCommitAll(dir, "baseline without new.test.mjs");
    const base = gitHeadRef(dir);

    writeFile(
      dir,
      "new.test.mjs",
      "import test from 'node:test';\nimport assert from 'node:assert/strict';\ntest('trivial', () => assert.equal(1, 1));\n",
    );
    writeConfig(dir, {
      checks: [{ id: "reg-node", type: "regression", cmd: [NODE, "--test", "new.test.mjs"], baselineRef: base }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    assert.equal(out.overall, "FAIL");
    assert.equal(out.result.checks[0].status, "FAIL");
    assert.equal(out.result.checks[0].detail.assertionRanBefore, false);
  } finally { cleanup(dir); }
});

test("FIND-01: python3 on a file missing at baseline -> FAIL (not False PASS)", async () => {
  let hasPython3 = true;
  try { execFileSync("python3", ["--version"], { stdio: "ignore" }); } catch { hasPython3 = false; }
  if (!hasPython3) return;

  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "app.py", "x = 1\n");
    gitCommitAll(dir, "baseline without new_test.py");
    const base = gitHeadRef(dir);

    writeFile(dir, "new_test.py", "assert 1 == 1\n");
    writeConfig(dir, {
      checks: [{ id: "reg-py", type: "regression", cmd: ["python3", "new_test.py"], baselineRef: base }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    assert.equal(out.overall, "FAIL");
    assert.equal(out.result.checks[0].status, "FAIL");
    assert.equal(out.result.checks[0].detail.assertionRanBefore, false);
  } finally { cleanup(dir); }
});

test("FIND-01: assertFailPattern is accepted and enforced (match PASS, mismatch FAIL, bad regex ERROR)", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "val.txt", "bad");
    writeFile(
      dir,
      "check.cjs",
      "const assert = require('node:assert/strict');\nassert.equal(require('node:fs').readFileSync('val.txt','utf8'), 'good');\n",
    );
    gitCommitAll(dir, "baseline failing assertion");
    const base = gitHeadRef(dir);
    writeFile(dir, "val.txt", "good");

    writeConfig(dir, {
      checks: [{
        id: "reg-match", type: "regression", cmd: [NODE, "check.cjs"],
        baselineRef: base, assertFailPattern: "AssertionError",
      }],
    });
    const passOut = await runFixture(dir, { trustCommands: true });
    assert.equal(passOut.overall, "PASS");

    writeConfig(dir, {
      checks: [{
        id: "reg-nomatch", type: "regression", cmd: [NODE, "check.cjs"],
        baselineRef: base, assertFailPattern: "THIS_PATTERN_NEVER_OCCURS",
      }],
    });
    const failOut = await runFixture(dir, { trustCommands: true });
    assert.equal(failOut.overall, "FAIL");
    assert.equal(failOut.result.checks[0].detail.assertionRanBefore, false);

    writeConfig(dir, {
      checks: [{
        id: "reg-badre", type: "regression", cmd: [NODE, "check.cjs"],
        baselineRef: base, assertFailPattern: "[unclosed",
      }],
    });
    const errOut = await runFixture(dir, { trustCommands: true });
    assert.equal(errOut.overall, "ERROR");
    assert.equal(errOut.exitCode, 2);
  } finally { cleanup(dir); }
});

// ---------------------------------------------------------------------------
// FIND-02: regression.requirePath confinement & skip baseline cmd on reject/missing
// ---------------------------------------------------------------------------
test("FIND-02: requirePath traversal (../) -> ERROR and baseline command never runs", async () => {
  const dir = makeTempDir();
  const marker = join(dir, "BASELINE_RAN_TRAV");
  try {
    initGitRepo(dir);
    writeFile(dir, "a.txt", "ok\n");
    gitCommitAll(dir, "base");
    const base = gitHeadRef(dir);

    writeConfig(dir, {
      checks: [{
        id: "reg-trav",
        type: "regression",
        cmd: [NODE, "-e", `require('fs').writeFileSync(${JSON.stringify(marker)}, 'ran')`],
        baselineRef: base,
        requirePath: "../../../../../../../../../../etc/hosts",
      }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    assert.equal(out.overall, "ERROR");
    assert.equal(out.result.checks[0].status, "ERROR");
    assert.equal(existsSync(marker), false, "baseline command must not run when requirePath escapes root");
  } finally { cleanup(dir); }
});

test("FIND-02: requirePath escaping symlink -> ERROR and baseline command never runs", async () => {
  const dir = makeTempDir();
  const outside = makeTempDir();
  const marker = join(dir, "BASELINE_RAN_SYM");
  try {
    initGitRepo(dir);
    const target = join(outside, "target.txt");
    writeFileSync(target, "outside\n");
    symlinkSync(target, join(dir, "escaped_link"));
    gitCommitAll(dir, "base with escaping symlink");
    const base = gitHeadRef(dir);

    writeConfig(dir, {
      checks: [{
        id: "reg-sym",
        type: "regression",
        cmd: [NODE, "-e", `require('fs').writeFileSync(${JSON.stringify(marker)}, 'ran')`],
        baselineRef: base,
        requirePath: "escaped_link",
      }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    assert.equal(out.overall, "ERROR");
    assert.equal(out.result.checks[0].status, "ERROR");
    assert.equal(existsSync(marker), false, "baseline command must not run when requirePath symlink escapes");
  } finally { cleanup(dir); cleanup(outside); }
});

test("FIND-02: missing valid requirePath -> FAIL and baseline command never runs", async () => {
  const dir = makeTempDir();
  const marker = join(dir, "BASELINE_RAN_MISS");
  try {
    initGitRepo(dir);
    writeFile(dir, "a.txt", "ok\n");
    gitCommitAll(dir, "base without target");
    const base = gitHeadRef(dir);

    writeConfig(dir, {
      checks: [{
        id: "reg-miss",
        type: "regression",
        cmd: [NODE, "-e", `require('fs').writeFileSync(${JSON.stringify(marker)}, 'ran')`],
        baselineRef: base,
        requirePath: "tests/missing.test.mjs",
      }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    assert.equal(out.overall, "FAIL");
    assert.equal(out.result.checks[0].status, "FAIL");
    assert.equal(existsSync(marker), false, "baseline command must not run when requirePath is missing");
  } finally { cleanup(dir); }
});

// ---------------------------------------------------------------------------
// FIND-03: redaction of invalid-invocation error/stderr and baseline credentials
// ---------------------------------------------------------------------------
test("FIND-03: invalid invocation redacts top-level error and stderr", () => {
  const dir = makeTempDir();
  try {
    const canary = "SuperSecretCanary99999";
    const { exit, stdout, stderr } = runCliRaw(dir, ["run", "--json", `--TOKEN=${canary}`]);
    assert.equal(exit, 2);
    assert.ok(!stdout.includes(canary), "stdout JSON must not leak canary");
    assert.ok(!stderr.includes(canary), "stderr must not leak canary");
    const rep = JSON.parse(stdout);
    assert.match(rep.error, /\[REDACTED\]/);
    assert.match(rep.checks[0].evidence, /\[REDACTED\]/);
    assert.match(rep.remediation[0].problem, /\[REDACTED\]/);
  } finally { cleanup(dir); }
});

test("FIND-03: top-level baseline/revision redact credential shapes while keeping git refs", () => {
  const sha = "a".repeat(40);
  assert.equal(redactDeep({ baseline: sha }).baseline, sha);
  assert.equal(redactDeep({ baseline: "HEAD~2" }).baseline, "HEAD~2");
  assert.equal(redactDeep({ revision: "origin/main" }).revision, "origin/main");

  const tokens = [
    "ghp_" + "a".repeat(36),
    "sk-" + "b".repeat(28),
    "AKIA" + "C".repeat(16),
    "AIza" + "D".repeat(35),
    "xoxb-1234567890-abcdef",
    "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U",
  ];
  for (const tok of tokens) {
    const out = redactDeep({ baseline: tok, revision: tok });
    assert.ok(!out.baseline.includes(tok), `baseline leaked token ${tok.slice(0, 6)}`);
    assert.ok(!out.revision.includes(tok), `revision leaked token ${tok.slice(0, 6)}`);
    assert.match(out.baseline, /\[REDACTED\]/);
    assert.match(out.revision, /\[REDACTED\]/);
  }
});

// ---------------------------------------------------------------------------
// FIND-04: tracked working-tree digest catches mid-run drift from dirty start
// ---------------------------------------------------------------------------
test("FIND-04: dirty starting tree + later tracked mutation -> __state__ FAIL", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "add.mjs", "export const add = (a, b) => a - b;\n");
    writeFile(dir, "test.mjs", "import { add } from './add.mjs'; if (add(2, 3) !== 5) process.exit(1);\n");
    writeConfig(dir, {
      checks: [
        { id: "tests", type: "command", cmd: [NODE, "test.mjs"] },
        { id: "corrupt", type: "command", cmd: [NODE, "-e", "require('fs').writeFileSync('add.mjs','export const add=(a,b)=>a-b;\\n')"] },
      ],
    });
    gitCommitAll(dir, "baseline buggy add");
    // Agent edits add.mjs (working tree starts DIRTY before agent-verify runs).
    writeFile(dir, "add.mjs", "export const add = (a, b) => a + b;\n");

    const out = await runFixture(dir, { trustCommands: true });
    assert.equal(out.overall, "FAIL");
    const st = out.result.checks.find((c) => c.id === "__state__");
    assert.ok(st, "__state__ check must be emitted on mid-run tracked drift");
    assert.equal(st.status, "FAIL");
    assert.equal(st.detail.trackedStateDrifted, true);
  } finally { cleanup(dir); }
});

test("FIND-04 positive control: dirty starting tree + untracked build output -> PASS", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "src.mjs", "export const v = 1;\n");
    writeConfig(dir, {
      checks: [
        { id: "build", type: "command", cmd: [NODE, "-e", "require('fs').mkdirSync('dist',{recursive:true});require('fs').writeFileSync('dist/out.js','ok')"] },
        { id: "art", type: "artifact", path: "dist/out.js", minBytes: 2 },
      ],
    });
    gitCommitAll(dir, "baseline");
    writeFile(dir, "src.mjs", "export const v = 2;\n");

    const out = await runFixture(dir, { trustCommands: true });
    assert.equal(out.overall, "PASS");
    assert.ok(!out.result.checks.find((c) => c.id === "__state__"));
  } finally { cleanup(dir); }
});

// ---------------------------------------------------------------------------
// FIND-07: unknown command --json, fatal() requiredTotal, optional final-state
// ---------------------------------------------------------------------------
test("FIND-07: unknown command with --json emits consistent ERROR contract", () => {
  const dir = makeTempDir();
  try {
    const { exit, stdout } = runCliRaw(dir, ["boguscmd", "--json"]);
    assert.equal(exit, 2);
    const rep = JSON.parse(stdout);
    assert.equal(rep.schemaVersion, "1");
    assert.equal(rep.overall, "ERROR");
    assert.equal(rep.summary.error, 1);
    assert.equal(rep.summary.requiredTotal, 1);
    assert.equal(rep.checks[0].id, "__invocation__");
    assert.equal(rep.checks[0].required, true);
    assert.equal(rep.remediation.length, 1);
  } finally { cleanup(dir); }
});

test("FIND-07: missing config fatal() reports requiredTotal matching checks[0].required", () => {
  const dir = makeTempDir();
  try {
    const { exit, stdout } = runCliRaw(dir, ["run", "--config", "does-not-exist.json", "--json"]);
    assert.equal(exit, 2);
    const rep = JSON.parse(stdout);
    assert.equal(rep.overall, "ERROR");
    assert.equal(rep.checks[0].id, "__config__");
    assert.equal(rep.checks[0].required, true);
    assert.equal(rep.summary.requiredTotal, 1);
  } finally { cleanup(dir); }
});

test("FIND-07: optional final-state drift updates its own row without promoting to required FAIL", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, ".gitignore", "build.log\n");
    writeConfig(dir, {
      checks: [
        { id: "opt-absent", type: "file-absent", path: "build.log", required: false },
        { id: "mk", type: "command", required: true, cmd: [NODE, "-e", "require('fs').writeFileSync('build.log','ok')"] },
      ],
    });
    gitCommitAll(dir, "baseline");

    const out = await runFixture(dir, { trustCommands: true });
    assert.equal(out.overall, "PASS");
    const opt = out.result.checks.find((c) => c.id === "opt-absent");
    assert.equal(opt.status, "FAIL");
    assert.equal(opt.required, false);
    assert.ok(!out.result.checks.find((c) => c.id === "__final_state__"));
  } finally { cleanup(dir); }
});
