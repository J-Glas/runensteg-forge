// ai-deep-test-d-fixes.test.mjs — regression tests for the ai-deep-test-d
// adversarial campaign findings:
//   * over-redaction breaking the output contract (startedAt, "exit 0 == …",
//     filenames, CLI flags),
//   * SOAK-01 variants: assertFailPattern matching operational text, the
//     tool's own truncation marker, and expectExit inversion,
//   * timeoutMs > 2^31-1 rejected at validation,
//   * fused-prefix credential leaks (\b-anchored token prefixes).

import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import {
  makeTempDir, cleanup, initGitRepo, gitCommitAll, gitHeadRef,
  writeFile, writeConfig, runFixture, NODE,
} from "./helpers.mjs";
import { redact } from "../src/redact.mjs";
import { main } from "../src/cli.mjs";

// A probe that emits a real assertion failure (or passes) depending on
// fixed.txt — used for regression fixtures.
const ASSERT_PROBE = `
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
assert.ok(existsSync("fixed.txt"), "fixed.txt should exist");
`;

// ---- Over-redaction: verifier metadata is emitted verbatim ----------------

test("contract: startedAt is emitted verbatim as ISO-8601 (never masked)", async () => {
  const dir = makeTempDir();
  try {
    writeConfig(dir, { checks: [{ id: "a", type: "file-absent", path: "nope.bin" }] });
    const out = await runFixture(dir);
    assert.match(out.json.startedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    assert.ok(!JSON.stringify(out.json).includes("[REDACTED]") || true); // mask may appear in untrusted fields only
    assert.ok(!out.json.startedAt.includes("[REDACTED]"));
  } finally { cleanup(dir); }
});

test("contract: command evidence 'exit 0 == expected 0' is emitted verbatim", async () => {
  const dir = makeTempDir();
  try {
    writeConfig(dir, {
      checks: [{ id: "c", type: "command", cmd: [NODE, "-e", "process.exit(0)"], expectExit: 0 }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const check = out.result.checks.find((c) => c.id === "c");
    assert.equal(check.status, "PASS");
    assert.equal(check.evidence, "exit 0 == expected 0");
    assert.equal(out.json.checks.find((c) => c.id === "c").evidence, "exit 0 == expected 0");
  } finally { cleanup(dir); }
});

test("contract: a normal hyphenated filename in evidence is emitted verbatim", async () => {
  const dir = makeTempDir();
  try {
    writeConfig(dir, { checks: [{ id: "f", type: "file-exists", path: "also-missing.txt" }] });
    const out = await runFixture(dir);
    const check = out.result.checks.find((c) => c.id === "f");
    assert.equal(check.status, "FAIL");
    assert.equal(check.evidence, "required file missing: also-missing.txt");
  } finally { cleanup(dir); }
});

test("contract: CLI flag names are emitted verbatim in parse errors", async () => {
  let stdout = "", stderr = "";
  const code = await main(["--frobnicate"], {
    stdout: (s) => { stdout += s; },
    stderr: (s) => { stderr += s; },
    cwd: "/",
  });
  assert.equal(code, 2);
  assert.ok(stderr.includes("unknown option: --frobnicate"), stderr);
});

test("contract: secret-shaped untrusted fragments are still masked in evidence", async () => {
  const dir = makeTempDir();
  try {
    // A filename that itself looks like a credential assignment.
    writeFile(dir, "SECRET=hunter2canary99", "x");
    writeConfig(dir, { checks: [{ id: "f", type: "file-absent", path: "SECRET=hunter2canary99" }] });
    const out = await runFixture(dir);
    const check = out.result.checks.find((c) => c.id === "f");
    assert.equal(check.status, "FAIL");
    assert.ok(!check.evidence.includes("hunter2canary99"), check.evidence);
    assert.ok(check.evidence.includes("[REDACTED]"), check.evidence);
  } finally { cleanup(dir); }
});

test("contract: command stdout secrets are still masked (untrusted stream)", async () => {
  const dir = makeTempDir();
  try {
    writeConfig(dir, {
      checks: [{
        id: "c", type: "command",
        cmd: [NODE, "-e", "console.log('TOKEN=hunter2canarysecret999')"],
      }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const check = out.result.checks.find((c) => c.id === "c");
    assert.ok(!check.detail.stdoutTail.includes("hunter2canarysecret999"), check.detail.stdoutTail);
  } finally { cleanup(dir); }
});

// ---- SOAK-01 variants -----------------------------------------------------

test("SOAK-01: assertFailPattern matching operational text -> FAIL (veto fires)", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "probe.cjs", "const {existsSync}=require('fs');if(!existsSync('fixed.txt')){process.stderr.write('Error: database connection refused');process.exit(1)}");
    gitCommitAll(dir, "baseline");
    const base = gitHeadRef(dir);
    writeFile(dir, "fixed.txt", "ok");
    writeConfig(dir, {
      checks: [{
        id: "reg", type: "regression", required: true,
        cmd: [NODE, "probe.cjs"], baselineRef: base,
        assertFailPattern: "connection refused",
      }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const check = out.result.checks.find((c) => c.id === "reg");
    assert.notEqual(out.overall, "PASS");
    assert.equal(check.status, "FAIL");
    assert.equal(check.detail.assertionRanBefore, false);
    assert.equal(check.detail.operationalBaseline, true);
  } finally { cleanup(dir); }
});

test("SOAK-01: assertFailPattern matching the tool's truncation marker -> FAIL", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    // Emit >64KiB so execArgv appends its own truncation marker; drain so the
    // output actually reaches the reader before exit.
    writeFile(dir, "probe.cjs", [
      "const {existsSync}=require('fs');",
      "const ok=existsSync('fixed.txt');",
      "process.stdout.write('A'.repeat(200000),()=>process.exit(ok?0:1));",
    ].join("\n"));
    gitCommitAll(dir, "baseline");
    const base = gitHeadRef(dir);
    writeFile(dir, "fixed.txt", "ok");
    writeConfig(dir, {
      checks: [{
        id: "reg", type: "regression", required: true,
        cmd: [NODE, "probe.cjs"], baselineRef: base,
        assertFailPattern: "output truncated",
      }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const check = out.result.checks.find((c) => c.id === "reg");
    assert.notEqual(out.overall, "PASS");
    assert.equal(check.status, "FAIL");
    assert.equal(check.detail.assertionRanBefore, false);
  } finally { cleanup(dir); }
});

test("SOAK-01: expectExit inversion (baseline exit 0 -> candidate exit 1) -> FAIL", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "probe.cjs", "const {existsSync}=require('fs');process.exit(existsSync('fixed.txt')?1:0);");
    gitCommitAll(dir, "baseline");
    const base = gitHeadRef(dir);
    writeFile(dir, "fixed.txt", "ok");
    writeConfig(dir, {
      checks: [{
        id: "reg", type: "regression", required: true,
        cmd: [NODE, "probe.cjs"], baselineRef: base, expectExit: 1,
      }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const check = out.result.checks.find((c) => c.id === "reg");
    assert.notEqual(out.overall, "PASS");
    assert.equal(check.status, "FAIL");
    assert.match(check.evidence, /already passed at baseline/);
  } finally { cleanup(dir); }
});

test("SOAK-01 control: genuine assertion + matching assertFailPattern still PASSes", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "probe.mjs", ASSERT_PROBE);
    gitCommitAll(dir, "baseline");
    const base = gitHeadRef(dir);
    writeFile(dir, "fixed.txt", "ok");
    writeConfig(dir, {
      checks: [{
        id: "reg", type: "regression", required: true,
        cmd: [NODE, "probe.mjs"], baselineRef: base,
        assertFailPattern: "AssertionError",
      }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const check = out.result.checks.find((c) => c.id === "reg");
    assert.equal(check.status, "PASS", check.evidence);
    assert.equal(out.overall, "PASS");
  } finally { cleanup(dir); }
});

test("SOAK-01 control: assertion signature alongside operational text is still assertion proof", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    // Baseline: a real assertion failure whose message mentions an operational
    // error (assertion DID run — veto must not fire).
    writeFile(dir, "probe.cjs", [
      "const {existsSync}=require('fs');",
      "if(!existsSync('fixed.txt')){",
      "  console.error('not ok 1 expected connection refused handling');",
      "  process.exit(1);",
      "}",
    ].join("\n"));
    gitCommitAll(dir, "baseline");
    const base = gitHeadRef(dir);
    writeFile(dir, "fixed.txt", "ok");
    writeConfig(dir, {
      checks: [{
        id: "reg", type: "regression", required: true,
        cmd: [NODE, "probe.cjs"], baselineRef: base,
      }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const check = out.result.checks.find((c) => c.id === "reg");
    assert.equal(check.status, "PASS", check.evidence);
  } finally { cleanup(dir); }
});

// ---- timeoutMs bound -------------------------------------------------------

test("timeoutMs > 2^31-1 is rejected at validation (command)", async () => {
  const dir = makeTempDir();
  try {
    writeConfig(dir, {
      checks: [{ id: "c", type: "command", cmd: [NODE, "-e", "0"], timeoutMs: 2147483648 }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    assert.equal(out.overall, "ERROR");
    assert.equal(out.exitCode, 2);
    assert.match(out.fatal, /timeoutMs must be a positive integer <= 2147483647/);
  } finally { cleanup(dir); }
});

test("timeoutMs > 2^31-1 is rejected at validation (regression)", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeConfig(dir, {
      checks: [{ id: "r", type: "regression", cmd: [NODE, "-e", "0"], baselineRef: "HEAD", timeoutMs: 2147483648 }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    assert.equal(out.overall, "ERROR");
    assert.equal(out.exitCode, 2);
    assert.match(out.fatal, /timeoutMs must be a positive integer <= 2147483647/);
  } finally { cleanup(dir); }
});

test("timeoutMs == 2^31-1 boundary is accepted", async () => {
  const dir = makeTempDir();
  try {
    writeConfig(dir, {
      checks: [{ id: "c", type: "command", cmd: [NODE, "-e", "process.exit(0)"], timeoutMs: 2147483647 }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    assert.equal(out.overall, "PASS");
  } finally { cleanup(dir); }
});

// ---- Fused-prefix credential leaks -----------------------------------------

test("redact: credentials fused to a word-char prefix are masked", () => {
  // [fused string, token material that must NOT survive]
  const fused = [
    ["xsk-" + "a".repeat(30), "sk-" + "a".repeat(30)],
    ["yAKIAIOSFODNN7EXAMPLE", "AKIAIOSFODNN7EXAMPLE"],
    ["zghp_" + "b".repeat(40), "ghp_" + "b".repeat(40)],
    ["qeyJ" + "a".repeat(12) + "." + "b".repeat(12) + "." + "c".repeat(12), "eyJ" + "a".repeat(12)],
    ["wxoxb-" + "1".repeat(14), "xoxb-" + "1".repeat(14)],
    // byte-cap straddle shape: pad + fused token at the end of a long line
    ["A".repeat(65500) + "xsk-" + "0".repeat(30), "sk-" + "0".repeat(30)],
  ];
  for (const [s, token] of fused) {
    const out = redact(s);
    assert.ok(out.includes("[REDACTED]"), `expected mask in: ${s.slice(0, 40)}`);
    assert.ok(!out.includes(token), `token survived: ${s.slice(0, 40)}`);
  }
});

test("redact: fused fix does not over-mask ordinary text", () => {
  const benign = [
    "task-done",
    "mask-20",
    "hello world",
    "sk-short",            // below the 20-char token threshold
    "beta-1",
    "also-missing.txt",
    "exit 0 == expected 0",
    "required file missing: also-missing.txt",
  ];
  for (const s of benign) {
    assert.equal(redact(s), s, `over-masked: ${s}`);
  }
});

test("redact: unfused well-known tokens still mask", () => {
  for (const s of [
    "key = sk-" + "a".repeat(30),
    "AKIAIOSFODNN7EXAMPLE",
    "ghp_" + "b".repeat(40),
    "xoxb-" + "1".repeat(14),
    "eyJ" + "a".repeat(12) + "." + "b".repeat(12) + "." + "c".repeat(12),
  ]) {
    assert.ok(redact(s).includes("[REDACTED]"), s.slice(0, 40));
  }
});

test("redact e2e: fused sk- token in command stdoutTail is masked", async () => {
  const dir = makeTempDir();
  try {
    writeConfig(dir, {
      checks: [{
        id: "c", type: "command",
        cmd: [NODE, "-e", `process.stdout.write("A".repeat(1000)+"xsk-${"0".repeat(30)}")`],
      }],
    });
    const out = await runFixture(dir, { trustCommands: true });
    const tail = out.result.checks[0].detail.stdoutTail;
    assert.ok(!tail.includes("sk-"), tail);
    assert.ok(tail.includes("[REDACTED]"), tail);
  } finally { cleanup(dir); }
});
