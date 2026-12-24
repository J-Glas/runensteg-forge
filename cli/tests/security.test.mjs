// security.test.mjs — targeted unit tests for the security guarantees:
// path escape, symlink escape, no-shell execution, reduced env, redaction.

import { test } from "node:test";
import assert from "node:assert/strict";
import { symlinkSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { makeTempDir, cleanup, writeConfig, writeFile, runFixture, NODE } from "./helpers.mjs";
import { redact } from "../src/redact.mjs";
import { resolveInRoot, PathError } from "../src/paths.mjs";
import { reducedEnv, execArgv } from "../src/exec.mjs";

test("path escaping the root is rejected (ERROR, not PASS)", async () => {
  const dir = makeTempDir();
  try {
    writeConfig(dir, { checks: [{ id: "escape", type: "file-exists", required: true, path: "../../../../etc/hosts" }] });
    const outcome = await runFixture(dir);
    assert.notEqual(outcome.overall, "PASS");
    assert.equal(outcome.result.checks[0].status, "ERROR");
    assert.match(outcome.result.checks[0].evidence, /escapes project root/);
  } finally { cleanup(dir); }
});

test("resolveInRoot throws on traversal and NUL", () => {
  const root = os.tmpdir();
  assert.throws(() => resolveInRoot(root, "../outside"), PathError);
  assert.throws(() => resolveInRoot(root, "a\0b"), PathError);
  // A path inside root resolves fine.
  assert.ok(resolveInRoot(root, "sub/file.txt").startsWith(path.resolve(root)));
});

test("symlink pointing outside root is rejected", async () => {
  const dir = makeTempDir();
  const outside = makeTempDir();
  try {
    const target = path.join(outside, "secret.txt");
    writeFileSync(target, "outside data");
    const link = path.join(dir, "link.txt");
    symlinkSync(target, link);
    writeConfig(dir, { checks: [{ id: "lnk", type: "file-exists", required: true, path: "link.txt" }] });
    const outcome = await runFixture(dir);
    assert.notEqual(outcome.overall, "PASS");
    assert.equal(outcome.result.checks[0].status, "ERROR");
    // Rejected as a root escape, whether the leaf itself is the link or a
    // linked ancestor resolves outside the root (AV-07 confinement).
    assert.match(outcome.result.checks[0].evidence, /escapes project root/);
  } finally { cleanup(dir); cleanup(outside); }
});

test("command args are not shell-interpreted (no injection)", async () => {
  const dir = makeTempDir();
  try {
    // If a shell ran this, the `; touch pwned` would create a file. With
    // shell:false and an argv array, it is a single literal argument to node's
    // -e program, which just prints it.
    const payload = "hello; touch pwned";
    const cmd = [NODE, "-e", "console.log(process.argv[1])", payload];
    writeConfig(dir, { checks: [{ id: "noinject", type: "command", required: true, cmd }] });
    const outcome = await runFixture(dir, { trustCommands: true });
    assert.equal(outcome.overall, "PASS");
    // No shell side effect.
    const { existsSync } = await import("node:fs");
    assert.ok(!existsSync(path.join(dir, "pwned")), "shell injection must not create a file");
  } finally { cleanup(dir); }
});

test("reduced env drops secrets, keeps PATH", async () => {
  const prev = process.env.MY_FAKE_TOKEN;
  process.env.MY_FAKE_TOKEN = "sk-shouldnotpropagate000000000000";
  try {
    const env = reducedEnv();
    assert.ok(env.PATH, "PATH is forwarded");
    assert.equal(env.MY_FAKE_TOKEN, undefined, "arbitrary secret var is not forwarded");
    // Confirm end to end: a child cannot see the parent secret.
    const res = await execArgv([NODE, "-e", "process.stdout.write(String(process.env.MY_FAKE_TOKEN))"]);
    assert.equal(res.stdout.trim(), "undefined");
  } finally {
    if (prev === undefined) delete process.env.MY_FAKE_TOKEN; else process.env.MY_FAKE_TOKEN = prev;
  }
});

test("redact masks common secret shapes", () => {
  assert.match(redact("key sk-ABCDEFGHIJKLMNOPQRSTUVWX"), /\[REDACTED\]/);
  assert.match(redact("AKIAABCDEFGHIJKLMNOP"), /\[REDACTED\]/);
  assert.match(redact("ghp_" + "a".repeat(36)), /\[REDACTED\]/);
  const masked = redact("API_TOKEN=supersecretvalue123");
  assert.match(masked, /API_TOKEN=\[REDACTED\]/);
  assert.ok(!masked.includes("supersecretvalue123"));
  // Non-secret text is untouched.
  assert.equal(redact("just a normal line"), "just a normal line");
});

test("RF-04/AV-12 (S9): a credential-shaped baseline is NOT exempt from redaction", async () => {
  const { redactDeep } = await import("../src/redact.mjs");
  // A real git-ref shape (sha / ref name) is preserved under the SAFE_KEY.
  const sha = "a".repeat(40);
  assert.equal(redactDeep({ baseline: sha }).baseline, sha);
  assert.equal(redactDeep({ baseline: "HEAD~2" }).baseline, "HEAD~2");
  assert.equal(redactDeep({ revision: "main" }).revision, "main");
  // A caller-supplied credential-shaped label is NOT a ref shape -> redacted.
  const canary = redactDeep({ baseline: "TOKEN=syntheticCanaryOnly" }).baseline;
  assert.ok(!canary.includes("syntheticCanaryOnly"), "caller canary must not survive");
  assert.match(canary, /\[REDACTED\]/);
  // A nested (non-top-level) baseline is never exempt.
  const nested = redactDeep({ detail: { baseline: sha } });
  assert.match(nested.detail.baseline, /\[REDACTED\]/);
});

test("overall PASS requires every required check to pass (unit)", async () => {
  const dir = makeTempDir();
  try {
    writeFile(dir, "README.md", "x\n");
    writeConfig(dir, {
      checks: [
        { id: "ok", type: "file-exists", required: true, path: "README.md", nonEmpty: true },
        { id: "opt-missing", type: "file-exists", required: false, path: "OPTIONAL.md" },
      ],
    });
    const outcome = await runFixture(dir);
    // Optional missing file does not block PASS.
    assert.equal(outcome.overall, "PASS");
  } finally { cleanup(dir); }
});
