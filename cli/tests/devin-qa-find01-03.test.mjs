// SPDX-License-Identifier: MIT
// devin-qa-find01-03.test.mjs — lock the two Devin independent-QA findings so
// neither false-PASS / leak can recur. These mirror Devin's minimal
// reproducers verbatim (the QA package itself was never written to disk; these
// reproducers ARE the authority supplied by the owner).
//
// FIND-01 (fail-closed regression proof): a baseline that exits non-zero with
//   NON-assertion output ("unrelated operational failure") and NO reviewer
//   assertFailPattern must NOT be treated as a reproduced regression. With no
//   assertion signature and no load error, the verdict is UNVERIFIED (never
//   PASS) — an exit transition alone does not prove an assertion ran.
//
// FIND-03 (bare KEY=value redaction): a secret-shaped value assigned to a key
//   that carries none of TOKEN/SECRET/PASSWORD/APIKEY/etc must still be
//   redacted across stdout, stderr, the top-level error string, and baseline
//   fields.

import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  makeTempDir, cleanup, initGitRepo, gitCommitAll, gitHeadRef,
  writeConfig, writeFile, runFixture, NODE,
} from "./helpers.mjs";
import { redact, redactDeep } from "../src/redact.mjs";

const CLI_BIN = fileURLToPath(new URL("../bin/agent-verify.mjs", import.meta.url));
const CANARY = "PrivateSyntheticCanary999";

function runCliRaw(cwd, args) {
  let stdout = "", stderr = "", exit = 0;
  try {
    stdout = execFileSync(NODE, [CLI_BIN, ...args], {
      cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (e) {
    stdout = e.stdout ? e.stdout.toString() : "";
    stderr = e.stderr ? e.stderr.toString() : "";
    exit = typeof e.status === "number" ? e.status : 1;
  }
  return { exit, stdout, stderr };
}

// ---------------------------------------------------------------------------
// FIND-01 — Devin's minimal reproducer, verbatim.
// baseline probe.cjs: emits a non-assertion message and exits 1;
// candidate probe.cjs: exits 0. No assertFailPattern.
// Before the fix this returned PASS (false pass). After: must NOT be PASS.
// ---------------------------------------------------------------------------
test("FIND-01 (Devin): baseline nonzero with non-assertion output -> UNVERIFIED, never PASS", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "probe.cjs", "process.stderr.write('unrelated operational failure'); process.exit(1)");
    gitCommitAll(dir, "baseline: probe exits 1 with operational (non-assertion) failure");
    const base = gitHeadRef(dir);
    // candidate: the probe now exits 0 — a bare exit transition with no proof
    // that any assertion ever ran at the baseline.
    writeFile(dir, "probe.cjs", "process.exit(0)");
    writeConfig(dir, {
      checks: [{ id: "reg", type: "regression", title: "reg", required: true, cmd: [NODE, "probe.cjs"], baselineRef: base }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const check = out.result.checks.find((c) => c.id === "reg");
    assert.equal(check.status, "UNVERIFIED", check.evidence);
    assert.equal(check.detail.assertionRanBefore, false);
    assert.notEqual(out.overall, "PASS");
  } finally { cleanup(dir); }
});

test("FIND-01: a real AssertionError at baseline is honoured (stays PASS)", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    // baseline: a genuine assertion fails (prints AssertionError, exits 1).
    writeFile(dir, "probe.cjs", "require('node:assert').equal(require('./v.cjs'), 'fixed')");
    writeFile(dir, "v.cjs", "module.exports='broken'");
    gitCommitAll(dir, "baseline: assertion fails");
    const base = gitHeadRef(dir);
    writeFile(dir, "v.cjs", "module.exports='fixed'");
    writeConfig(dir, {
      checks: [{ id: "reg", type: "regression", title: "reg", required: true, cmd: [NODE, "probe.cjs"], baselineRef: base }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const check = out.result.checks.find((c) => c.id === "reg");
    assert.equal(check.status, "PASS", check.evidence);
    assert.equal(check.detail.assertionRanBefore, true);
  } finally { cleanup(dir); }
});

test("FIND-01: an explicit assertFailPattern that matches is honoured (stays PASS)", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    // baseline emits a reviewer-recognised marker and exits 1, candidate exits 0.
    writeFile(dir, "probe.cjs", "process.stdout.write('GUARD_TRIPPED: balance mismatch'); process.exit(1)");
    gitCommitAll(dir, "baseline: guard tripped");
    const base = gitHeadRef(dir);
    writeFile(dir, "probe.cjs", "process.exit(0)");
    writeConfig(dir, {
      checks: [{
        id: "reg", type: "regression", title: "reg", required: true,
        cmd: [NODE, "probe.cjs"], baselineRef: base, assertFailPattern: "GUARD_TRIPPED",
      }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const check = out.result.checks.find((c) => c.id === "reg");
    assert.equal(check.status, "PASS", check.evidence);
    assert.equal(check.detail.assertionRanBefore, true);
  } finally { cleanup(dir); }
});

// ---------------------------------------------------------------------------
// FIND-03 — bare KEY=value secret, key without a credential keyword.
// Unit coverage of the redactor across the shapes Devin flagged, plus the
// three CLI invocations that must not leak in any output channel.
// ---------------------------------------------------------------------------
test("FIND-03 (unit): bare KEY=value secret is redacted, benign config is preserved", () => {
  // secret-shaped bare assignments -> masked (key kept, value gone)
  for (const s of [`KEY=${CANARY}`, `FOO=${CANARY}`, "AWS_X=wJalrXUtnFEMIK7MDENGbPxRfiCYEX", `TARGET: ${CANARY}`]) {
    const out = redact(s);
    assert.ok(out.includes("[REDACTED]"), `expected redaction for ${s} (got ${out})`);
    assert.ok(!out.includes(CANARY) && !out.includes("wJalrXUtnFEMIK7MDENGbPxRfiCYEX"), `value leaked: ${out}`);
  }
  // benign config -> untouched
  for (const s of ["PATH=/usr/bin:/bin", "HOME=/Users/x", "DEBUG=true", "PORT=8080", "LEVEL=info", "NODE_ENV=production", "count: 42"]) {
    assert.equal(redact(s), s, `benign value wrongly redacted: ${s}`);
  }
});

test("FIND-03 (unit): bare secret in a baseline field is redacted, a git ref survives", () => {
  const masked = redactDeep({ baseline: `KEY=${CANARY}` }, true);
  assert.ok(!JSON.stringify(masked).includes(CANARY), "baseline field leaked the secret");
  const ref = redactDeep({ baseline: "a1b2c3d4e5f6a7b8c9d0" }, true);
  assert.equal(ref.baseline, "a1b2c3d4e5f6a7b8c9d0", "a plausible git ref must survive");
});

test("FIND-03 (Devin a): run --json --KEY=<secret> does not leak in any channel", () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeConfig(dir, { checks: [{ id: "c0", type: "file-exists", title: "t", path: ".gitkeep", required: true }] });
    const r = runCliRaw(dir, ["run", "--json", `--KEY=${CANARY}`]);
    assert.ok(!r.stdout.includes(CANARY), "stdout leaked the secret");
    assert.ok(!r.stderr.includes(CANARY), "stderr leaked the secret");
    const j = JSON.parse(r.stdout);
    assert.ok(!JSON.stringify(j).includes(CANARY), "JSON error object leaked the secret");
  } finally { cleanup(dir); }
});

test("FIND-03 (Devin b): run --baseline KEY=<secret> --config missing.json does not leak", () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    const r = runCliRaw(dir, ["run", "--json", "--baseline", `KEY=${CANARY}`, "--config", "missing.json"]);
    assert.ok(!r.stdout.includes(CANARY), "stdout leaked the secret");
    assert.ok(!r.stderr.includes(CANARY), "stderr leaked the secret");
    const j = JSON.parse(r.stdout);
    assert.ok(!JSON.stringify(j).includes(CANARY), "JSON error/baseline object leaked the secret");
  } finally { cleanup(dir); }
});

test("FIND-03 (Devin c): a KEY=<secret> positional argument does not leak", () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    const r = runCliRaw(dir, ["run", "--json", `KEY=${CANARY}`]);
    assert.ok(!r.stdout.includes(CANARY), "stdout leaked the secret");
    assert.ok(!r.stderr.includes(CANARY), "stderr leaked the secret");
    const j = JSON.parse(r.stdout);
    assert.ok(!JSON.stringify(j).includes(CANARY), "JSON error object leaked the secret");
  } finally { cleanup(dir); }
});
