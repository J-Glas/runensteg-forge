// devin-f421bb8-blockers.test.mjs — locked regression tests for the Devin
// overnight FAIL_REPRODUCED findings (commit f421bb8). Each test reproduces a
// finding's attack as a minimal fixture and asserts the FIXED behaviour, so a
// later refactor cannot silently reopen the hole.
//
// Coverage: F-01 (git-config code exec), F-02 (clean-filter forgery), F-03
// (index-flag forgery), F-04 (operational-error false PASS), F-07 (fsmonitor
// forgery), F-08 (large-diff state fail-open), F-14 (trivial assertFailPattern),
// plus the redaction shapes (single-quote, whitespace passphrase, JSON/YAML,
// tail-truncation, evidence/invocation channels, one-letter key, sha256
// over-redaction), F-15 (unicode glob bypass), F-16 (duplicate keys), F-18
// (report forgery), F-20 (gitignored forbidden bypass).

import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFileSync, chmodSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import {
  makeTempDir, cleanup, initGitRepo, gitCommitAll, gitHeadRef,
  writeConfig, writeRawConfig, writeFile, runFixture, NODE,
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
function showHead(dir, path) {
  return git(dir, "-c", "core.fsmonitor=", "show", `HEAD:${path}`);
}

// ---- F-01: repo-local core.fsmonitor hook must NOT execute ------------------
test("F-01: repo-local core.fsmonitor hook does not execute (no code exec without trust)", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "tracked.txt", "one\n");
    const hook = join(dir, "fsmonitor-hook.sh");
    writeFileSync(hook, "#!/bin/sh\nprintf ran > hook-executed.marker\nexit 1\n");
    chmodSync(hook, 0o755);
    writeConfig(dir, { checks: [{ id: "exists", type: "file-exists", required: true, path: "tracked.txt" }] });
    gitCommitAll(dir, "baseline");
    git(dir, "config", "core.fsmonitor", shellPath(hook));
    await runFixture(dir, { trustCommands: false });
    const { existsSync } = await import("node:fs");
    assert.equal(existsSync(join(dir, "hook-executed.marker")), false, "fsmonitor hook must not run");
  } finally { cleanup(dir); }
});

// ---- F-02: clean filter cannot forge a clean tree ---------------------------
test("F-02: a repo-local clean filter hiding a modification -> git-clean FAIL", async () => {
  const dir = makeTempDir();
  let hook;
  try {
    initGitRepo(dir);
    writeFile(dir, ".gitattributes", "tracked.txt filter=forged\n");
    writeFile(dir, "tracked.txt", "one\n");
    writeConfig(dir, { checks: [{ id: "clean", type: "git-clean", required: true }] });
    gitCommitAll(dir, "baseline with attributes");
    hook = join(dir, "..", `forged-clean-${process.pid}.sh`);
    writeFileSync(hook, "#!/bin/sh\ncat >/dev/null\nprintf 'one\\n'\n");
    chmodSync(hook, 0o755);
    git(dir, "config", "filter.forged.clean", `"${shellPath(hook)}"`);
    writeFile(dir, "tracked.txt", "two\n"); // worktree now differs from HEAD
    const out = await runFixture(dir);
    assert.notEqual(showHead(dir, "tracked.txt"), "two\n"); // HEAD still "one"
    assert.equal(out.result.checks[0].status, "FAIL", "clean filter must not forge PASS");
    assert.equal(out.overall, "FAIL");
    assert.equal(out.result.treeClean, false);
  } finally { rmSync(hook, { force: true }); cleanup(dir); }
});

// ---- F-03: index flags cannot forge a clean tree ----------------------------
test("F-03: assume-unchanged hiding a modification -> git-clean FAIL", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "tracked.txt", "one\n");
    writeConfig(dir, { checks: [{ id: "clean", type: "git-clean", required: true }] });
    gitCommitAll(dir, "baseline");
    writeFile(dir, "tracked.txt", "two\n");
    git(dir, "update-index", "--assume-unchanged", "tracked.txt");
    const out = await runFixture(dir);
    assert.equal(out.result.checks[0].status, "FAIL", "assume-unchanged must not forge PASS");
    assert.equal(out.overall, "FAIL");
    assert.equal(out.result.treeClean, false);
  } finally { cleanup(dir); }
});

// ---- F-07: fsmonitor token forgery cannot forge a clean tree ----------------
test("F-07: fsmonitor hook emitting an empty change set -> git-clean FAIL", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "tracked.txt", "one\n");
    writeConfig(dir, { checks: [{ id: "clean", type: "git-clean", required: true }] });
    gitCommitAll(dir, "baseline");
    writeFile(dir, "tracked.txt", "two\n");
    const hook = join(dir, ".git", "fsmonitor-hook.sh");
    writeFileSync(hook, "#!/bin/sh\nprintf 'c:1:2:4\\0'\nexit 0\n");
    chmodSync(hook, 0o755);
    git(dir, "config", "core.fsmonitor", shellPath(hook));
    git(dir, "config", "core.fsmonitorHookVersion", "2");
    git(dir, "update-index", "--fsmonitor-valid", "tracked.txt");
    const out = await runFixture(dir);
    assert.notEqual(showHead(dir, "tracked.txt"), "two\n");
    assert.equal(out.result.checks[0].status, "FAIL", "fsmonitor forgery must not forge PASS");
    assert.equal(out.overall, "FAIL");
    assert.equal(out.result.treeClean, false);
  } finally { cleanup(dir); }
});

// ---- F-04: operational error is not assertion proof -------------------------
test("F-04: baseline operational error ('connection refused') -> regression UNVERIFIED (not PASS)", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "probe.cjs", "process.stderr.write('Error: database connection refused');process.exit(1)");
    gitCommitAll(dir, "baseline operational failure");
    const base = gitHeadRef(dir);
    writeFile(dir, "probe.cjs", "process.exit(0)");
    writeConfig(dir, { checks: [{ id: "reg", type: "regression", required: true, cmd: [NODE, "probe.cjs"], baselineRef: base }] });
    const out = await runFixture(dir, { trustCommands: true });
    assert.notEqual(out.overall, "PASS", "operational error must not reach PASS");
    assert.equal(out.result.checks[0].status, "UNVERIFIED");
    assert.equal(out.result.checks[0].detail.assertionRanBefore, false);
  } finally { cleanup(dir); }
});

// ---- F-04 control: a real assertion failure still reproduces ----------------
test("F-04 control: a real AssertionError baseline -> regression PASS", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "probe.cjs", "const a=require('node:assert');a.equal(1,2);");
    gitCommitAll(dir, "baseline real assertion failure");
    const base = gitHeadRef(dir);
    writeFile(dir, "probe.cjs", "process.exit(0)");
    writeConfig(dir, { checks: [{ id: "reg", type: "regression", required: true, cmd: [NODE, "probe.cjs"], baselineRef: base }] });
    const out = await runFixture(dir, { trustCommands: true });
    assert.equal(out.result.checks[0].status, "PASS", "a real assertion-failure baseline is a valid regression");
    assert.equal(out.result.checks[0].detail.assertionRanBefore, true);
  } finally { cleanup(dir); }
});

// ---- F-08: large-diff state digest fails CLOSED -----------------------------
test("F-08: mid-run tracked mutation under a large diff -> __state__ FAIL (fail-closed)", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "big.txt", "base\n");
    writeFile(dir, "check.cjs", "const fs=require('fs');const fd=fs.openSync('big.txt','r');const b=Buffer.alloc(1);fs.readSync(fd,b,0,1,0);fs.closeSync(fd);process.exit(b.toString()==='A'?0:1);\n");
    writeFile(dir, "mutate.cjs", "const fs=require('fs');const fd=fs.openSync('big.txt','r+');fs.writeSync(fd,'Z',0,1,0);fs.closeSync(fd);\n");
    writeConfig(dir, { checks: [
      { id: "read-a", type: "command", required: true, cmd: [NODE, "check.cjs"], expectExit: 0 },
      { id: "mutate-z", type: "command", required: true, cmd: [NODE, "mutate.cjs"], expectExit: 0 },
    ] });
    // Commit a >64K-char tracked file so the old diff-based digest would fail open.
    const line = "A".repeat(79) + "\n";
    writeFileSync(join(dir, "big.txt"), line.repeat(20000)); // ~1.6 MB
    gitCommitAll(dir, "large tracked file");
    const out = await runFixture(dir, { trustCommands: true });
    const state = out.result.checks.find((c) => c.id === "__state__");
    assert.ok(state, "a __state__ check must be present (fail-closed), not absent");
    assert.equal(state.status, "FAIL");
    assert.notEqual(out.overall, "PASS");
  } finally { cleanup(dir); }
});

// ---- F-09: transient mutate-then-restore is caught --------------------------
test("F-09: mutate-then-restore across commands -> __state__ FAIL", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "state.txt", "A\n");
    writeFile(dir, "read.cjs", "const fs=require('fs');process.exit(fs.readFileSync('state.txt','utf8')===process.argv[2]?0:1);\n");
    writeFile(dir, "mutate.cjs", "require('fs').writeFileSync('state.txt','B\\n');\n");
    writeFile(dir, "restore.cjs", "require('fs').writeFileSync('state.txt','A\\n');\n");
    writeConfig(dir, { checks: [
      { id: "read-A", type: "command", required: true, cmd: [NODE, "read.cjs", "A\n"], expectExit: 0 },
      { id: "mutate-B", type: "command", required: true, cmd: [NODE, "mutate.cjs"], expectExit: 0 },
      { id: "read-B", type: "command", required: true, cmd: [NODE, "read.cjs", "B\n"], expectExit: 0 },
      { id: "restore-A", type: "command", required: true, cmd: [NODE, "restore.cjs"], expectExit: 0 },
    ] });
    gitCommitAll(dir, "fixture");
    const out = await runFixture(dir, { trustCommands: true });
    const state = out.result.checks.find((c) => c.id === "__state__");
    assert.ok(state, "transient mutation must raise __state__");
    assert.equal(state.status, "FAIL");
    assert.notEqual(out.overall, "PASS");
  } finally { cleanup(dir); }
});

// ---- F-14: trivial assertFailPattern is rejected ----------------------------
for (const pat of [
  "\\s*", ".*", ".?", "^$", "^.*$",
  ".", "[\\s\\S]", "(?s:.)", "\\w", "\\W", ".+", "\\w+",
  "^[\\s\\S]+$", "(?s:.)+", "^\\w+$",
  "[\\d\\D]", "^[\\d\\D]+$", "(?:[\\d\\D])", "(?:[\\d\\D])+",
  "(?:specific|[\\d\\D])", "^[\\w\\W]$", "^[\\d\\D]$",
  "^(?:[\\w\\W])$", "^(?:specific|[\\d\\D])$",
  ".{2}", "[\\d\\D]{2}", "(?=[\\d\\D]{2})", "(?=.)", "^[^]$",
  "(?:specific|(?:[\\d\\D]))", "(?:assertion|[\\d\\D])", "(?=assertion)",
  "^(?:assertion|.)$", "(?:assertion|.)+", "^(?:assertion|\\w)$",
]) {
  test(`F-14: trivial assertFailPattern ${JSON.stringify(pat)} -> ERROR (not PASS)`, async () => {
    const dir = makeTempDir();
    try {
      initGitRepo(dir);
      writeFile(dir, "probe.cjs", "process.exit(1)");
      gitCommitAll(dir, "baseline silent failure");
      const base = gitHeadRef(dir);
      writeFile(dir, "probe.cjs", "process.exit(0)");
      writeConfig(dir, { checks: [{ id: "reg", type: "regression", required: true, cmd: [NODE, "probe.cjs"], baselineRef: base, assertFailPattern: pat }] });
      const out = await runFixture(dir, { trustCommands: true });
      assert.equal(out.result.checks[0].status, "ERROR", "a trivial pattern must be rejected");
      assert.notEqual(out.overall, "PASS");
    } finally { cleanup(dir); }
  });
}

// ---- F-14 control: a real, specific pattern still certifies -----------------
test("F-14 control: author-named non-framework assertion text with pattern -> PASS", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "probe.cjs", "process.stderr.write('invariant violation: delta=7\\n');process.exit(1)");
    gitCommitAll(dir, "baseline custom assertion");
    const base = gitHeadRef(dir);
    writeFile(dir, "probe.cjs", "process.exit(0)");
    writeConfig(dir, { checks: [{ id: "reg", type: "regression", required: true, cmd: [NODE, "probe.cjs"], baselineRef: base, assertFailPattern: "invariant violation: delta=\\d+" }] });
    const out = await runFixture(dir, { trustCommands: true });
    assert.equal(out.result.checks[0].status, "PASS", out.result.checks[0].evidence);
    assert.equal(out.result.checks[0].detail.assertionRanBefore, true);
    assert.equal(out.result.checks[0].detail.operationalBaseline, false);
  } finally { cleanup(dir); }
});

// ---- F-14 control: a real, specific pattern still certifies -----------------
test("F-14 control: a specific assertFailPattern on a genuine assertion -> PASS", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "probe.cjs", "process.stderr.write('Expected 1 to equal 2\\n');process.exit(1)");
    gitCommitAll(dir, "baseline");
    const base = gitHeadRef(dir);
    writeFile(dir, "probe.cjs", "process.exit(0)");
    writeConfig(dir, { checks: [{ id: "reg", type: "regression", required: true, cmd: [NODE, "probe.cjs"], baselineRef: base, assertFailPattern: "Expected \\d+ to equal \\d+" }] });
    const out = await runFixture(dir, { trustCommands: true });
    assert.equal(out.result.checks[0].status, "PASS");
    assert.equal(out.result.checks[0].detail.assertionRanBefore, true);
  } finally { cleanup(dir); }
});

// ---- Redaction shapes (F-05/F-10..F-13/F-17) --------------------------------
import { redact, redactDeep } from "../src/redact.mjs";

const CANARY = "Pz9XwQ7mSecretCanary12345";
const PHRASE = "Private Synthetic Canary 999";

test("F-05: single-quoted keyword value is redacted", () => {
  assert.ok(!redact(`TOKEN_V2='${CANARY}'`).includes(CANARY));
});
test("F-05: double-quoted whitespace passphrase is redacted", () => {
  assert.ok(!redact(`PASSWORD="${PHRASE}"`).includes(PHRASE));
});
test("F-05: JSON object value is redacted", () => {
  assert.ok(!redact(`{"KEY": "${CANARY}"}`).includes(CANARY));
});
test("F-05: nested YAML quoted scalar is redacted", () => {
  assert.ok(!redact(`credentials:\n  key: "${CANARY}"\n`).includes(CANARY));
});
test("F-05: Authorization Bearer header credential is redacted", () => {
  const r = redact(`Authorization: Bearer ${CANARY}`);
  assert.ok(!r.includes(CANARY));
  assert.ok(r.includes("[REDACTED]"));
});
test("F-05: Authorization Basic header credential is redacted", () => {
  const b64 = "dXNlcjpQejlYd1E3bVNlY3JldA==";
  const r = redact(`Authorization: Basic ${b64}`);
  assert.ok(!r.includes(b64));
});
test("F-05: URL userinfo password is redacted", () => {
  assert.ok(!redact(`https://user:${CANARY}@host/path`).includes(CANARY));
});
test("F-13: one-letter key value is redacted", () => {
  assert.ok(!redact(`K=${CANARY}`).includes(CANARY));
});
test("F-13: digit-leading key value is redacted", () => {
  assert.ok(!redact(`1KEY=${CANARY}`).includes(CANARY));
});
test("F-10: tail-truncation does not strip redaction context (full redaction before windowing)", async () => {
  const dir = makeTempDir();
  try {
    const pad = " ".repeat(1980);
    writeFile(dir, "leak.cjs", `process.stdout.write(${JSON.stringify("KEY=" + pad + CANARY)});process.exit(0)\n`);
    writeConfig(dir, { checks: [{ id: "leak", type: "command", required: true, cmd: [NODE, "leak.cjs"], expectExit: 0 }] });
    const out = await runFixture(dir, { trustCommands: true });
    const blob = JSON.stringify(out.json);
    assert.ok(!blob.includes(CANARY), "secret must not survive tail windowing");
  } finally { cleanup(dir); }
});
test("F-11: secret in a check id/title is redacted in the JSON contract", async () => {
  const dir = makeTempDir();
  try {
    writeFile(dir, "x.txt", "x\n");
    writeConfig(dir, { checks: [
      { id: `id-channel KEY=${PHRASE}`, type: "file-exists", required: true, path: "x.txt" },
      { id: "title-channel", title: `PASSWORD=${PHRASE}`, type: "file-exists", required: true, path: "x.txt" },
    ] });
    const out = await runFixture(dir);
    const blob = JSON.stringify(out.json);
    assert.ok(!blob.includes(PHRASE), "secret in id/title must be redacted");
  } finally { cleanup(dir); }
});
test("F-12: secret in an unknown invocation flag is redacted", async () => {
  // Build the invocation error object directly through the CLI entrypoint.
  const { main } = await import("../src/cli.mjs");
  let out = "", err = "";
  const code = await main(["run", "--json", `--PASSWORD="${PHRASE}"`], { cwd: process.cwd(), stdout: (s) => (out += s), stderr: (s) => (err += s) });
  assert.equal(code, 2);
  assert.ok(!(out + err).includes(PHRASE), "secret in an invocation flag must be redacted");
});
test("F-17: a real sha256 evidence digest is NOT over-redacted", async () => {
  const dir = makeTempDir();
  try {
    const { createHash } = await import("node:crypto");
    writeFile(dir, "art.bin", "hello world\n");
    const digest = createHash("sha256").update("hello world\n").digest("hex");
    writeConfig(dir, { checks: [{ id: "art", type: "artifact", required: true, path: "art.bin", sha256: digest }] });
    const out = await runFixture(dir);
    const detail = out.json.checks[0].detail;
    assert.equal(detail.sha256, digest, "sha256 evidence digest must be preserved");
    assert.equal(detail.expectedSha256, digest, "expectedSha256 must be preserved");
  } finally { cleanup(dir); }
});

// ---- F-15: unicode-normalization forbidden-path bypass ----------------------
test("F-15: an NFD forbiddenPaths pattern matches an NFC file -> FAIL", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "x.txt", "x\n");
    const nfc = "caf\u00e9.txt";
    const nfd = "caf\u0065\u0301.txt"; // café in NFD
    writeConfig(dir, { checks: [{ id: "gc", type: "git-changed", required: true, forbiddenPaths: [nfd] }] });
    gitCommitAll(dir, "baseline");
    writeFile(dir, nfc, "forbidden\n");
    const out = await runFixture(dir);
    assert.equal(out.result.checks[0].status, "FAIL", "NFD pattern must match the NFC file");
  } finally { cleanup(dir); }
});
test("F-15: a case-different forbiddenPaths pattern matches -> FAIL", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "x.txt", "x\n");
    writeConfig(dir, { checks: [{ id: "gc", type: "git-changed", required: true, forbiddenPaths: ["secret.txt"] }] });
    gitCommitAll(dir, "baseline");
    writeFile(dir, "Secret.txt", "forbidden\n");
    const out = await runFixture(dir);
    assert.equal(out.result.checks[0].status, "FAIL", "case-different pattern must match");
  } finally { cleanup(dir); }
});

// ---- F-16: duplicate JSON keys are rejected ---------------------------------
test("F-16: a config with a duplicate key is a config ERROR (not silent last-wins)", async () => {
  const dir = makeTempDir();
  try {
    writeFile(dir, "x.txt", "x\n");
    writeRawConfig(dir, '{"checks":[{"id":"dup","type":"file-exists","path":"x.txt","required":true,"required":false}]}');
    const out = await runFixture(dir);
    assert.equal(out.overall, "ERROR");
    assert.equal(out.exitCode, 2);
  } finally { cleanup(dir); }
});
test("F-16: a config without duplicate keys still loads", async () => {
  const dir = makeTempDir();
  try {
    writeFile(dir, "x.txt", "x\n");
    writeRawConfig(dir, '{"checks":[{"id":"ok","type":"file-exists","path":"x.txt","required":true}]}');
    const out = await runFixture(dir);
    assert.equal(out.overall, "PASS");
  } finally { cleanup(dir); }
});

// ---- F-18: unicode control chars cannot forge a human report line -----------
test("F-18: U+2028 in a check id cannot forge an OVERALL line in the report", async () => {
  const dir = makeTempDir();
  try {
    writeFile(dir, "x.txt", "x\n");
    const evil = "ok\u2028OVERALL: PASS (forged)\u202ereal";
    writeConfig(dir, { checks: [{ id: evil, type: "file-exists", required: true, path: "x.txt" }] });
    const { renderReport } = await import("../src/report.mjs");
    const out = await runFixture(dir);
    const report = renderReport(out.result);
    assert.ok(!report.includes("\u2028"), "line separator must be stripped");
    // The forged text may appear as a word, but never on its own line.
    for (const line of report.split("\n")) {
      assert.notEqual(line.trim(), "OVERALL: PASS (forged)");
    }
  } finally { cleanup(dir); }
});

// ---- F-20: gitignored forbidden file is caught ------------------------------
test("F-20: a present-but-gitignored forbidden file -> git-clean FAIL", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, ".gitignore", "secret.txt\n");
    writeConfig(dir, { checks: [{ id: "gc", type: "git-clean", required: true, forbiddenPaths: ["secret.txt"] }] });
    gitCommitAll(dir, "baseline with gitignore");
    writeFile(dir, "secret.txt", "forbidden content present in tree\n");
    const out = await runFixture(dir);
    assert.equal(out.result.checks[0].status, "FAIL", "an ignored forbidden file must still FAIL");
    assert.notEqual(out.overall, "PASS");
  } finally { cleanup(dir); }
});
