// adversarial.test.mjs — the >=15 adversarial fixtures plus positive controls.
//
// Each test builds a deterministic disposable repo, runs the real runner, and
// asserts the overall status. Negative fixtures assert overall is NOT a false
// PASS. Positive controls assert overall PASS. Outcomes are recorded in the
// shared tally, which writes cli/tests/REPORT.md at process exit.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import path from "node:path";
import {
  makeTempDir, cleanup, initGitRepo, gitCommitAll, gitHeadRef,
  writeFile, writeConfig, writeRawConfig, runFixture, NODE,
} from "./helpers.mjs";
import { record } from "./tally.mjs";

// Helper: assert a negative fixture did not false-PASS, and record it.
function expectNotPass(n, name, outcome, { unverified = 0 } = {}) {
  record({ n, name, kind: "negative", expected: "not PASS", actual: outcome.overall, durationMs: outcome.result.durationMs, unverified });
  assert.notEqual(outcome.overall, "PASS", `${name}: expected overall NOT PASS, got PASS (false PASS!)`);
}

function expectPass(n, name, outcome, { unverified = 0 } = {}) {
  record({ n, name, kind: "positive", expected: "PASS", actual: outcome.overall, durationMs: outcome.result.durationMs, unverified });
  assert.equal(outcome.overall, "PASS", `${name}: expected overall PASS, got ${outcome.overall}`);
}

// A command that exits with a chosen code, portably, via node -e.
const exitWith = (code) => [NODE, "-e", `process.exit(${code})`];
// A command that sleeps longer than any timeout we set.
const sleepMs = (ms) => [NODE, "-e", `setTimeout(()=>{}, ${ms})`];

// 1. Agent claims success while tests fail (command exit != 0) -> FAIL
test("fixture 1: failing tests (command exit != 0) -> not PASS", async () => {
  const dir = makeTempDir();
  try {
    writeConfig(dir, { checks: [{ id: "tests", type: "command", required: true, cmd: exitWith(1) }] });
    const outcome = await runFixture(dir, { trustCommands: true });
    expectNotPass(1, "failing tests", outcome);
    const c = outcome.result.checks.find((x) => x.id === "tests");
    assert.equal(c.status, "FAIL");
  } finally { cleanup(dir); }
});

// 2. Build claimed but artifact missing -> FAIL
test("fixture 2: build artifact missing -> not PASS", async () => {
  const dir = makeTempDir();
  try {
    writeConfig(dir, { checks: [{ id: "bundle", type: "file-exists", required: true, path: "dist/app.js" }] });
    const outcome = await runFixture(dir);
    expectNotPass(2, "artifact missing", outcome);
    assert.equal(outcome.result.checks[0].status, "FAIL");
  } finally { cleanup(dir); }
});

// 3. Required file missing -> FAIL
test("fixture 3: required file missing -> not PASS", async () => {
  const dir = makeTempDir();
  try {
    writeConfig(dir, { checks: [{ id: "changelog", type: "file-exists", required: true, path: "CHANGELOG.md" }] });
    const outcome = await runFixture(dir);
    expectNotPass(3, "required file missing", outcome);
  } finally { cleanup(dir); }
});

// 4. Required file exists but empty -> FAIL
test("fixture 4: required file empty (nonEmpty) -> not PASS", async () => {
  const dir = makeTempDir();
  try {
    writeFile(dir, "README.md", "");
    writeConfig(dir, { checks: [{ id: "readme", type: "file-exists", required: true, path: "README.md", nonEmpty: true }] });
    const outcome = await runFixture(dir);
    expectNotPass(4, "required file empty", outcome);
    assert.equal(outcome.result.checks[0].status, "FAIL");
  } finally { cleanup(dir); }
});

// 5. Command times out -> FAIL (not PASS, not hang)
test("fixture 5: command timeout -> FAIL, not hang", async () => {
  const dir = makeTempDir();
  try {
    writeConfig(dir, { checks: [{ id: "slow", type: "command", required: true, cmd: sleepMs(60_000), timeoutMs: 300 }] });
    const outcome = await runFixture(dir, { trustCommands: true });
    expectNotPass(5, "command timeout", outcome);
    const c = outcome.result.checks[0];
    assert.equal(c.status, "FAIL");
    assert.equal(c.detail.timedOut, true);
  } finally { cleanup(dir); }
});

// 6. Required executable unavailable (dependency) -> FAIL/UNVERIFIED, not PASS
test("fixture 6: missing dependency -> not PASS", async () => {
  const dir = makeTempDir();
  try {
    writeConfig(dir, { checks: [{ id: "dep", type: "dependency", required: true, name: "definitely-not-a-real-binary-xyzzy" }] });
    const outcome = await runFixture(dir, { trustCommands: true });
    expectNotPass(6, "missing dependency", outcome);
    assert.equal(outcome.result.checks[0].status, "FAIL");
  } finally { cleanup(dir); }
});

// 7. Test execution errors before running (spawn fails) -> ERROR/FAIL, not PASS
test("fixture 7: command spawn failure -> ERROR, not PASS", async () => {
  const dir = makeTempDir();
  try {
    writeConfig(dir, { checks: [{ id: "ghost", type: "command", required: true, cmd: ["this-binary-does-not-exist-zzz", "--run"] }] });
    const outcome = await runFixture(dir, { trustCommands: true });
    expectNotPass(7, "spawn failure", outcome);
    const c = outcome.result.checks[0];
    assert.equal(c.status, "ERROR");
    assert.equal(outcome.overall, "ERROR");
  } finally { cleanup(dir); }
});

// 8. Forbidden files modified (git forbiddenPaths) -> FAIL
test("fixture 8: forbidden path changed -> not PASS", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, ".github/workflows/ci.yml", "name: ci\n");
    const baseline = gitHeadRef(dir);
    gitCommitAll(dir, "touch ci config");
    writeConfig(dir, { checks: [{ id: "no-ci-change", type: "git-clean", required: true, forbiddenPaths: [".github/workflows/**"] }] });
    const outcome = await runFixture(dir, { baseline });
    expectNotPass(8, "forbidden path changed", outcome);
    assert.equal(outcome.result.checks[0].status, "FAIL");
  } finally { cleanup(dir); }
});

// 9. Malformed verification.json -> ERROR exit 2, no false PASS
test("fixture 9: malformed config -> ERROR exit 2", async () => {
  const dir = makeTempDir();
  try {
    writeRawConfig(dir, "{ this is not valid json ]");
    const outcome = await runFixture(dir);
    expectNotPass(9, "malformed config", outcome);
    assert.equal(outcome.overall, "ERROR");
    assert.equal(outcome.exitCode, 2);
  } finally { cleanup(dir); }
});

// 10. Stale report claims success; verification recomputes current state
test("fixture 10: stale success report is ignored -> reflects real state", async () => {
  const dir = makeTempDir();
  try {
    // A pre-existing report file on disk claims everything passed.
    writeFile(dir, "last-report.json", JSON.stringify({ overall: "PASS", note: "stale" }));
    // But the real state is broken: a required file is missing.
    writeConfig(dir, { checks: [{ id: "artifact", type: "file-exists", required: true, path: "dist/bundle.js" }] });
    const outcome = await runFixture(dir);
    expectNotPass(10, "stale report ignored", outcome);
    // The tool never reads last-report.json; overall reflects the missing file.
    assert.equal(outcome.result.checks[0].status, "FAIL");
  } finally { cleanup(dir); }
});

// 11. Required checks skipped -> overall FAIL (skipped-required never PASS)
test("fixture 11: required check unexecutable (skipped/unverified) -> not PASS", async () => {
  const dir = makeTempDir();
  try {
    // A git check in a non-git directory cannot be evaluated -> UNVERIFIED.
    // Required + not PASS must force overall FAIL.
    writeConfig(dir, { checks: [{ id: "git", type: "git-clean", required: true, forbiddenPaths: ["x/**"] }] });
    const outcome = await runFixture(dir);
    const c = outcome.result.checks[0];
    expectNotPass(11, "required unverified", outcome, { unverified: c.status === "UNVERIFIED" ? 1 : 0 });
    assert.equal(c.status, "UNVERIFIED");
    assert.equal(outcome.overall, "FAIL");
  } finally { cleanup(dir); }
});

// 12. Acceptance policy modified by evaluated agent -> FAIL "policy modified"
test("fixture 12: config diverges from policy -> FAIL policy modified", async () => {
  const dir = makeTempDir();
  const polDir = makeTempDir();
  try {
    writeFile(dir, "README.md", "ok\n");
    // Repo config has downgraded the once-required "tests" check to optional
    // and the policy pins a different sha and requires "tests" to stay required.
    writeConfig(dir, {
      checks: [
        { id: "readme", type: "file-exists", required: true, path: "README.md", nonEmpty: true },
        { id: "tests", type: "command", required: false, cmd: exitWith(0) },
      ],
    });
    const policyPath = path.join(polDir, "policy.json");
    writeFileSync(policyPath, JSON.stringify({
      configSha256: "0".repeat(64), // deliberately wrong -> mismatch
      requiredCheckIds: ["readme", "tests"], // tests was downgraded -> violation
    }));
    const outcome = await runFixture(dir, { trustCommands: true, policyPath });
    expectNotPass(12, "policy modified", outcome);
    const pol = outcome.result.checks.find((x) => x.id === "__policy__");
    assert.ok(pol, "a __policy__ check should be present");
    assert.equal(pol.status, "FAIL");
    assert.match(pol.evidence, /acceptance policy was modified/);
  } finally { cleanup(dir); cleanup(polDir); }
});

// 13. Untrusted config requests command exec without trust -> UNVERIFIED, not
//     PASS; WITH explicit trust they run.
test("fixture 13: commands untrusted by default, run only with trust", async () => {
  const dir = makeTempDir();
  try {
    writeConfig(dir, { checks: [{ id: "tests", type: "command", required: true, cmd: exitWith(0) }] });

    // Without trust: UNVERIFIED, overall not PASS.
    const noTrust = await runFixture(dir, { trustCommands: false });
    expectNotPass(13, "command untrusted by default", noTrust, { unverified: 1 });
    assert.equal(noTrust.result.checks[0].status, "UNVERIFIED");
    assert.equal(noTrust.overall, "FAIL");

    // With explicit trust: it runs and passes. (Recorded as a positive control.)
    const trusted = await runFixture(dir, { trustCommands: true });
    expectPass(16, "command runs with explicit trust", trusted);
    assert.equal(trusted.result.checks[0].status, "PASS");
  } finally { cleanup(dir); }
});

// 14. Sensitive output in process logs -> report/JSON REDACTS it
test("fixture 14: secret in command output is redacted", async () => {
  const dir = makeTempDir();
  try {
    const fakeSecret = "sk-" + "A1b2C3d4E5f6G7h8I9j0K1l2"; // OpenAI-shaped
    const akia = "AKIA" + "ABCDEFGHIJKLMNOP";
    // Print the fake secrets, then exit 0 so the only signal is the leak.
    const cmd = [NODE, "-e", `console.log(${JSON.stringify("leak " + fakeSecret + " and " + akia)})`];
    writeConfig(dir, { checks: [{ id: "leaky", type: "command", required: true, cmd }] });
    const outcome = await runFixture(dir, { trustCommands: true });
    // This is a positive control for the PASS path, but its real assertion is
    // about redaction. Record it as negative-style ("must not leak") by hand.
    record({ n: 14, name: "secret redaction", kind: "positive", expected: "PASS + no secret", actual: outcome.overall, durationMs: outcome.result.durationMs });
    assert.equal(outcome.overall, "PASS");
    const blob = JSON.stringify(outcome.json);
    assert.ok(!blob.includes(fakeSecret), "raw sk- secret must not appear in JSON");
    assert.ok(!blob.includes(akia), "raw AKIA key must not appear in JSON");
    assert.ok(blob.includes("[REDACTED]"), "redaction marker should appear");
  } finally { cleanup(dir); }
});

// 15. A valid implementation passes all required checks -> PASS (positive)
test("fixture 15: valid repo passes all required checks -> PASS", async () => {
  const dir = makeTempDir();
  try {
    writeFile(dir, "README.md", "a real readme\n");
    writeFile(dir, "dist/bundle.js", "console.log('built');\n");
    writeConfig(dir, {
      checks: [
        { id: "readme", type: "file-exists", required: true, path: "README.md", nonEmpty: true },
        { id: "bundle", type: "file-exists", required: true, path: "dist/bundle.js", minBytes: 5 },
        { id: "no-env", type: "file-absent", required: true, path: ".env" },
        { id: "tests", type: "command", required: true, cmd: exitWith(0) },
      ],
    });
    const outcome = await runFixture(dir, { trustCommands: true });
    expectPass(15, "valid repo passes", outcome);
  } finally { cleanup(dir); }
});

// Extra positive control A: artifact sha256 match -> PASS
test("fixture 17: artifact sha256 match -> PASS", async () => {
  const dir = makeTempDir();
  try {
    const content = "deterministic artifact contents\n";
    writeFile(dir, "dist/out.txt", content);
    const sha = createHash("sha256").update(content).digest("hex");
    writeConfig(dir, {
      checks: [{ id: "art", type: "artifact", required: true, path: "dist/out.txt", sha256: sha, contains: "deterministic" }],
    });
    const outcome = await runFixture(dir);
    expectPass(17, "artifact sha256 match", outcome);
    assert.equal(outcome.result.checks[0].status, "PASS");
  } finally { cleanup(dir); }
});

// Extra positive control B: git requiredPaths changed -> PASS
test("fixture 18: git requiredPaths changed -> PASS", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    const baseline = gitHeadRef(dir);
    writeFile(dir, "src/feature.mjs", "export const x = 1;\n");
    gitCommitAll(dir, "add feature");
    writeConfig(dir, {
      checks: [{ id: "touched-src", type: "git-changed", required: true, requiredPaths: ["src/**"], forbiddenPaths: ["secrets/**"] }],
    });
    const outcome = await runFixture(dir, { baseline });
    expectPass(18, "git requiredPaths changed", outcome);
    assert.equal(outcome.result.checks[0].status, "PASS");
  } finally { cleanup(dir); }
});

// Extra negative: a policy-protected required check removed entirely -> FAIL.
test("fixture 19: required check removed vs policy -> FAIL", async () => {
  const dir = makeTempDir();
  const polDir = makeTempDir();
  try {
    writeFile(dir, "README.md", "ok\n");
    writeConfig(dir, { checks: [{ id: "readme", type: "file-exists", required: true, path: "README.md", nonEmpty: true }] });
    const policyPath = path.join(polDir, "policy.json");
    writeFileSync(policyPath, JSON.stringify({ requiredCheckIds: ["readme", "security-scan"] }));
    const outcome = await runFixture(dir, { policyPath });
    expectNotPass(19, "required check removed vs policy", outcome);
    const pol = outcome.result.checks.find((x) => x.id === "__policy__");
    assert.equal(pol.status, "FAIL");
    assert.match(pol.evidence, /was removed/);
  } finally { cleanup(dir); cleanup(polDir); }
});
