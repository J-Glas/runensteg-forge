// regression.test.mjs — fail-before / pass-after regression check.
//
// Builds a real temp git repo: at the baseline commit a test command FAILS,
// after a change on HEAD it PASSES. Proves the check distinguishes a real
// regression guard from a test that proves nothing, and that it never mutates
// the working tree (it uses a disposable detached worktree for the baseline).

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import {
  makeTempDir, cleanup, initGitRepo, gitCommitAll, gitHeadRef,
  writeFile, writeConfig, runFixture, NODE,
} from "./helpers.mjs";

// A tiny node test that passes only if feature.txt contains "fixed". It uses
// node:assert so a failing baseline emits a real AssertionError — genuine
// assertion proof (FIND-01): a regression guard must demonstrate that an
// assertion actually ran and failed, not merely exit non-zero in silence.
const PROBE = `
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
const body = existsSync("feature.txt") ? readFileSync("feature.txt","utf8") : "";
assert.ok(body.includes("fixed"), "feature.txt should contain 'fixed'");
`;

async function runBaselineCase(baselineSource, assertFailPattern) {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "probe.cjs", baselineSource);
    gitCommitAll(dir, "baseline");
    const baseline = gitHeadRef(dir);
    writeFile(dir, "probe.cjs", "process.exit(0)");
    const check = {
      id: "guard", type: "regression", cmd: [NODE, "probe.cjs"], baselineRef: baseline,
    };
    if (assertFailPattern !== undefined) check.assertFailPattern = assertFailPattern;
    writeConfig(dir, { checks: [check] });
    return await runFixture(dir, { trustCommands: true });
  } finally {
    cleanup(dir);
  }
}

test("regression: fails-before and passes-after -> PASS", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    // baseline commit: probe present, feature NOT fixed -> command fails
    writeFile(dir, "probe.mjs", PROBE);
    writeFile(dir, "feature.txt", "broken");
    gitCommitAll(dir, "baseline: feature broken");
    const baseline = gitHeadRef(dir);
    // candidate: fix the feature on the working tree -> command passes
    writeFile(dir, "feature.txt", "fixed");
    writeConfig(dir, {
      checks: [{
        id: "guard", type: "regression", title: "feature guard", required: true,
        cmd: [NODE, "probe.mjs"], baselineRef: baseline,
      }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const check = out.result.checks.find((c) => c.id === "guard");
    assert.equal(check.status, "PASS", check.evidence);
    assert.equal(check.detail.failedBefore, true);
    assert.equal(check.detail.passedAfter, true);
    assert.equal(out.overall, "PASS");
    // working tree untouched: feature.txt still "fixed", no leftover worktree
    assert.equal(readFileSync(path.join(dir, "feature.txt"), "utf8"), "fixed");
  } finally {
    cleanup(dir);
  }
});

test("regression: passes-before (proves nothing) -> FAIL", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    // baseline already satisfies the probe -> the test does not guard the change
    writeFile(dir, "probe.mjs", PROBE);
    writeFile(dir, "feature.txt", "fixed");
    gitCommitAll(dir, "baseline: already fixed");
    const baseline = gitHeadRef(dir);
    writeFile(dir, "feature.txt", "fixed still");
    writeConfig(dir, {
      checks: [{
        id: "guard", type: "regression", title: "feature guard", required: true,
        cmd: [NODE, "probe.mjs"], baselineRef: baseline,
      }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const check = out.result.checks.find((c) => c.id === "guard");
    assert.equal(check.status, "FAIL", check.evidence);
    assert.equal(check.detail.failedBefore, false);
    assert.equal(out.overall, "FAIL");
  } finally {
    cleanup(dir);
  }
});

test("regression: fails-after -> FAIL", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "probe.mjs", PROBE);
    writeFile(dir, "feature.txt", "broken");
    gitCommitAll(dir, "baseline broken");
    const baseline = gitHeadRef(dir);
    // candidate still broken -> fails after
    writeFile(dir, "feature.txt", "still broken");
    writeConfig(dir, {
      checks: [{
        id: "guard", type: "regression", title: "feature guard", required: true,
        cmd: [NODE, "probe.mjs"], baselineRef: baseline,
      }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const check = out.result.checks.find((c) => c.id === "guard");
    assert.equal(check.status, "FAIL", check.evidence);
    assert.equal(check.detail.passedAfter, false);
  } finally {
    cleanup(dir);
  }
});

test("RF-03: baseline failure is a module-load error (no assertion ran) -> FAIL, not a reproduced regression", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    // launcher requires a module that is ABSENT at the baseline: the baseline
    // exits nonzero with MODULE_NOT_FOUND before any assertion runs.
    writeFile(dir, "run.cjs", "require('./case.cjs')");
    gitCommitAll(dir, "baseline: launcher only, case.cjs missing");
    const baseline = gitHeadRef(dir);
    // candidate adds the module so the launcher now exits 0 — a bare exit
    // transition, with no evidence that a specific assertion failed before.
    writeFile(dir, "case.cjs", "require('node:assert').equal(2+2,4)");
    writeConfig(dir, {
      checks: [{
        id: "guard", type: "regression", title: "guard", required: true,
        cmd: [NODE, "run.cjs"], baselineRef: baseline, requirePath: "run.cjs",
      }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const check = out.result.checks.find((c) => c.id === "guard");
    assert.equal(check.status, "FAIL", check.evidence);
    assert.equal(check.detail.assertionRanBefore, false);
    assert.notEqual(out.overall, "PASS");
  } finally {
    cleanup(dir);
  }
});

test("RF-03: a literal argument matching an unrelated filename is not treated as a target", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    // test asserts on fn.cjs; "production" is a literal label, not a path.
    writeFile(dir, "test.cjs", "require('node:assert').equal(require('./fn.cjs')(2),4)");
    writeFile(dir, "fn.cjs", "module.exports=x=>x"); // broken at baseline
    gitCommitAll(dir, "baseline: fn broken");
    const baseline = gitHeadRef(dir);
    // candidate fixes fn.cjs AND creates an unrelated file named "production".
    writeFile(dir, "fn.cjs", "module.exports=x=>x*2");
    writeFile(dir, "production", "unrelated");
    writeConfig(dir, {
      checks: [{
        id: "guard", type: "regression", title: "guard", required: true,
        cmd: [NODE, "test.cjs", "production"], baselineRef: baseline, requirePath: "test.cjs",
      }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const check = out.result.checks.find((c) => c.id === "guard");
    assert.equal(check.status, "PASS", check.evidence);
    assert.equal(check.detail.assertionRanBefore, true);
  } finally {
    cleanup(dir);
  }
});

test("regression: empty baseline output with a specific pattern -> FAIL (not PASS)", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "probe.cjs", "process.exit(1)");
    gitCommitAll(dir, "baseline silent failure");
    const baseline = gitHeadRef(dir);
    writeFile(dir, "probe.cjs", "process.exit(0)");
    writeConfig(dir, {
      checks: [{
        id: "guard", type: "regression", cmd: [NODE, "probe.cjs"], baselineRef: baseline,
        assertFailPattern: "invariant violation: delta=7",
      }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const check = out.result.checks.find((c) => c.id === "guard");
    assert.equal(check.status, "FAIL", check.evidence);
    assert.equal(check.detail.assertionRanBefore, false);
    assert.notEqual(out.overall, "PASS");
  } finally { cleanup(dir); }
});

test("regression: empty baseline output with ^\\n$ -> ERROR (no literal, no synthetic newline)", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "probe.cjs", "process.exit(1)");
    gitCommitAll(dir, "baseline silent failure");
    const baseline = gitHeadRef(dir);
    writeFile(dir, "probe.cjs", "process.exit(0)");
    writeConfig(dir, {
      checks: [{
        id: "guard", type: "regression", cmd: [NODE, "probe.cjs"], baselineRef: baseline,
        assertFailPattern: "^\\n$",
      }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const check = out.result.checks.find((c) => c.id === "guard");
    assert.equal(check.status, "ERROR", check.evidence);
    assert.equal(check.detail.specificPattern, false);
    assert.notEqual(out.overall, "PASS");
  } finally { cleanup(dir); }
});

test("regression: stdout assertion with ^AssertionError: x$ -> PASS (positive control, separate stream)", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "probe.cjs", "process.stdout.write('AssertionError: x');process.exit(1)");
    gitCommitAll(dir, "baseline stdout assertion");
    const baseline = gitHeadRef(dir);
    writeFile(dir, "probe.cjs", "process.exit(0)");
    writeConfig(dir, {
      checks: [{
        id: "guard", type: "regression", cmd: [NODE, "probe.cjs"], baselineRef: baseline,
        assertFailPattern: "^AssertionError: x$",
      }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const check = out.result.checks.find((c) => c.id === "guard");
    assert.equal(check.status, "PASS", check.evidence);
    assert.equal(check.detail.assertionRanBefore, true);
  } finally { cleanup(dir); }
});

test("regression: MODULE_NOT_FOUND with matching pattern -> FAIL (load-error veto)", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "run.cjs", "require('./case.cjs')");
    gitCommitAll(dir, "baseline module missing");
    const baseline = gitHeadRef(dir);
    writeFile(dir, "case.cjs", "process.exit(0)");
    writeConfig(dir, {
      checks: [{
        id: "guard", type: "regression", cmd: [NODE, "run.cjs"], baselineRef: baseline,
        assertFailPattern: "MODULE_NOT_FOUND",
      }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const check = out.result.checks.find((c) => c.id === "guard");
    assert.equal(check.status, "FAIL", check.evidence);
    assert.equal(check.detail.assertionRanBefore, false);
    assert.notEqual(out.overall, "PASS");
  } finally { cleanup(dir); }
});

test("regression: disk I/O error with matching pattern -> FAIL (operational veto)", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "probe.cjs", "process.stderr.write('disk I/O error');process.exit(1)");
    gitCommitAll(dir, "baseline disk failure");
    const baseline = gitHeadRef(dir);
    writeFile(dir, "probe.cjs", "process.exit(0)");
    writeConfig(dir, {
      checks: [{
        id: "guard", type: "regression", cmd: [NODE, "probe.cjs"], baselineRef: baseline,
        assertFailPattern: "disk I/O error",
      }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const check = out.result.checks.find((c) => c.id === "guard");
    assert.equal(check.status, "FAIL", check.evidence);
    assert.equal(check.detail.assertionRanBefore, false);
    assert.equal(check.detail.operationalBaseline, true);
    assert.notEqual(out.overall, "PASS");
  } finally { cleanup(dir); }
});

test("regression: empty baseline output without a signature -> UNVERIFIED (not PASS)", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "probe.cjs", "process.exit(1)");
    gitCommitAll(dir, "baseline silent failure");
    const baseline = gitHeadRef(dir);
    writeFile(dir, "probe.cjs", "process.exit(0)");
    writeConfig(dir, {
      checks: [{ id: "guard", type: "regression", cmd: [NODE, "probe.cjs"], baselineRef: baseline }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const check = out.result.checks.find((c) => c.id === "guard");
    assert.equal(check.status, "UNVERIFIED", check.evidence);
    assert.equal(check.detail.assertionRanBefore, false);
    assert.notEqual(out.overall, "PASS");
  } finally { cleanup(dir); }
});

test("regression: worker exited unexpectedly with matching pattern -> FAIL (not PASS)", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "probe.cjs", "process.stderr.write('worker exited unexpectedly\\n');process.exit(1)");
    gitCommitAll(dir, "baseline worker failure");
    const baseline = gitHeadRef(dir);
    writeFile(dir, "probe.cjs", "process.exit(0)");
    writeConfig(dir, {
      checks: [{
        id: "guard", type: "regression", cmd: [NODE, "probe.cjs"], baselineRef: baseline,
        assertFailPattern: "unexpectedly",
      }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const check = out.result.checks.find((c) => c.id === "guard");
    assert.equal(check.status, "FAIL", check.evidence);
    assert.equal(check.detail.assertionRanBefore, false);
    assert.equal(check.detail.operationalBaseline, true);
    assert.notEqual(out.overall, "PASS");
  } finally { cleanup(dir); }
});

for (const [text, pattern] of [
  ["getaddrinfo ENOTFOUND api.example.test", "ENOTFOUND"],
  ["TypeError: fetch failed", "fetch failed"],
  ["Error: spawn EAGAIN", "EAGAIN"],
]) {
  test(`regression: operational baseline ${JSON.stringify(text)} with matching pattern -> FAIL (not PASS)`, async () => {
    const out = await runBaselineCase(`process.stderr.write(${JSON.stringify(text + "\n")});process.exit(1)`, pattern);
    const check = out.result.checks.find((c) => c.id === "guard");
    assert.equal(check.status, "FAIL", check.evidence);
    assert.equal(check.detail.assertionRanBefore, false);
    assert.equal(check.detail.operationalBaseline, true);
    assert.notEqual(out.overall, "PASS");
  });
}

test("regression: specific pattern without assertion context or signature -> FAIL (not PASS)", async () => {
  const out = await runBaselineCase("process.stdout.write('widgets missing\\n');process.exit(1)", "widgets missing");
  const check = out.result.checks.find((c) => c.id === "guard");
  assert.equal(check.status, "FAIL", check.evidence);
  assert.equal(check.detail.assertionRanBefore, false);
  assert.notEqual(out.overall, "PASS");
});

for (const [text, pattern] of [
  ["ax", "[assert]x"],
  ["x", "(?<assert>x)"],
]) {
  test(`regression: assertion context from ${JSON.stringify(pattern)} syntax is ignored -> FAIL (not PASS)`, async () => {
    const out = await runBaselineCase(`process.stdout.write(${JSON.stringify(text + "\n")});process.exit(1)`, pattern);
    const check = out.result.checks.find((c) => c.id === "guard");
    assert.equal(check.status, "FAIL", check.evidence);
    assert.equal(check.detail.assertionRanBefore, false);
    assert.notEqual(out.overall, "PASS");
  });
}

for (const pattern of ["(?:assertion|foo)", "(?:assertion)?foo"]) {
  test(`regression: assertion context from unused alternative in ${JSON.stringify(pattern)} is ignored -> FAIL (not PASS)`, async () => {
    const out = await runBaselineCase("process.stdout.write('foo\\n');process.exit(1)", pattern);
    const check = out.result.checks.find((c) => c.id === "guard");
    assert.equal(check.status, "FAIL", check.evidence);
    assert.equal(check.detail.assertionRanBefore, false);
    assert.notEqual(out.overall, "PASS");
  });
}

test("regression: assertion context from a literal outside regex syntax -> PASS", async () => {
  const out = await runBaselineCase("process.stdout.write('xassertion\\n');process.exit(1)", "[x](?<name>assertion)");
  const check = out.result.checks.find((c) => c.id === "guard");
  assert.equal(check.status, "PASS", check.evidence);
  assert.equal(check.detail.assertionRanBefore, true);
  assert.equal(out.overall, "PASS");
});

test("regression: ^x$ remains valid but needs assertion proof -> FAIL (not ERROR or PASS)", async () => {
  const out = await runBaselineCase("process.stdout.write('x\\n');process.exit(1)", "^x$");
  const check = out.result.checks.find((c) => c.id === "guard");
  assert.equal(check.status, "FAIL", check.evidence);
  assert.equal(check.detail.assertionRanBefore, false);
  assert.notEqual(out.overall, "PASS");
});

for (const [text, pattern] of [
  ["GUARD_TRIPPED: delta=7", "GUARD_TRIPPED"],
  ["invariant violation: delta=7", "invariant violation: delta=\\d+"],
  ["assert widgets ready", "assert widgets ready"],
  ["expect widgets ready", "expect widgets ready"],
  ["mismatch: delta=7", "mismatch"],
  ["not ok 1 - widget guard", "not ok"],
  ["FAILED (failures=1)", "FAILED \\("],
  ["3 failing", "3 failing"],
]) {
  test(`regression: assertion-context pattern ${JSON.stringify(pattern)} -> PASS`, async () => {
    const out = await runBaselineCase(`process.stderr.write(${JSON.stringify(text + "\n")});process.exit(1)`, pattern);
    const check = out.result.checks.find((c) => c.id === "guard");
    assert.equal(check.status, "PASS", check.evidence);
    assert.equal(check.detail.assertionRanBefore, true);
  });
}

test("regression: real AssertionError containing MODULE_NOT_FOUND as a value -> PASS", async () => {
  const baseline = "const assert=require('node:assert/strict');assert.equal('MODULE_NOT_FOUND','MODULE_PRESENT');";
  const out = await runBaselineCase(baseline, "MODULE_NOT_FOUND");
  const check = out.result.checks.find((c) => c.id === "guard");
  assert.equal(check.status, "PASS", check.evidence);
  assert.equal(check.detail.assertionRanBefore, true);
  assert.equal(out.overall, "PASS");
});

test("regression: real AssertionError also bypasses the operational text veto -> PASS", async () => {
  const baseline = "const assert=require('node:assert/strict');assert.equal('ENOTFOUND getaddrinfo fetch failed EAGAIN','healthy');";
  const out = await runBaselineCase(baseline, "EAGAIN");
  const check = out.result.checks.find((c) => c.id === "guard");
  assert.equal(check.status, "PASS", check.evidence);
  assert.equal(check.detail.assertionRanBefore, true);
  assert.equal(check.detail.operationalBaseline, false);
  assert.equal(out.overall, "PASS");
});

test("regression: no trust -> UNVERIFIED, overall not PASS", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "probe.mjs", PROBE);
    gitCommitAll(dir, "base");
    const baseline = gitHeadRef(dir);
    writeConfig(dir, {
      checks: [{ id: "guard", type: "regression", title: "g", required: true, cmd: [NODE, "probe.mjs"], baselineRef: baseline }],
    });
    const out = await runFixture(dir, { trustCommands: false });
    const check = out.result.checks.find((c) => c.id === "guard");
    assert.equal(check.status, "UNVERIFIED");
    assert.notEqual(out.overall, "PASS");
  } finally {
    cleanup(dir);
  }
});

test("regression: no baseline -> UNVERIFIED (never a false PASS)", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "probe.mjs", PROBE);
    gitCommitAll(dir, "base");
    writeConfig(dir, {
      checks: [{ id: "guard", type: "regression", title: "g", required: true, cmd: [NODE, "probe.mjs"] }],
    });
    const out = await runFixture(dir, { trustCommands: true }); // no --baseline, no baselineRef
    const check = out.result.checks.find((c) => c.id === "guard");
    assert.equal(check.status, "UNVERIFIED");
    assert.notEqual(out.overall, "PASS");
  } finally {
    cleanup(dir);
  }
});
