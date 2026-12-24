// SPDX-License-Identifier: MIT
// av08-09-10-schema.test.mjs — strict input/policy schema.
//   AV-08: non-string sha256 (array), string size, mistyped nonEmpty rejected.
//   AV-09: config is hashed as RAW BYTES and decoded strictly (no U+FFFD pin bypass).
//   AV-10: unknown policy key and ineffective (pin-less) policy rejected.

import { test, after } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { validateConfig, loadConfig, ConfigError } from "../src/config.mjs";
import { loadPolicy, PolicyError } from "../src/policy.mjs";

function tmp(contentBuf, name = "verification.json") {
  const dir = mkdtempSync(join(tmpdir(), "av-schema-"));
  const p = join(dir, name);
  writeFileSync(p, contentBuf);
  return { p, dir };
}

test("AV-08: sha256 as an array is rejected (no coercion)", () => {
  assert.throws(() => validateConfig({ checks: [{ id: "a", type: "artifact", path: "f", sha256: ["a".repeat(64)] }] }), ConfigError);
});

test("AV-08: string size / mistyped nonEmpty rejected", () => {
  assert.throws(() => validateConfig({ checks: [{ id: "a", type: "artifact", path: "f", minBytes: "10" }] }), ConfigError);
  assert.throws(() => validateConfig({ checks: [{ id: "a", type: "file-exists", path: "f", nonEmpty: "true" }] }), ConfigError);
});

test("AV-09: config digest is over raw bytes; invalid UTF-8 is rejected", () => {
  // two different byte sequences that would decode to the same text with U+FFFD
  const invalid = Buffer.from([0x7b, 0x22, 0x78, 0x22, 0x3a, 0xff, 0x7d]); // {"x":<0xFF>}
  const { p, dir } = tmp(invalid);
  try {
    assert.throws(() => loadConfig(p), ConfigError); // invalid UTF-8 => ERROR, never a silent pin match
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("AV-09: equal text but different bytes produce different digests", () => {
  const a = tmp(Buffer.from('{"checks":[{"id":"x","type":"file-exists","path":"a","title":"t"}]}\n'));
  const b = tmp(Buffer.from('{"checks":[{"id":"x","type":"file-exists","path":"a","title":"t"}]}  \n')); // extra bytes
  try {
    assert.notEqual(loadConfig(a.p).sha256, loadConfig(b.p).sha256, "digest must reflect raw bytes");
  } finally { rmSync(a.dir, { recursive: true, force: true }); rmSync(b.dir, { recursive: true, force: true }); }
});

// pol() creates a temp dir per call; tests that throw mid-assert used to leave
// them behind (D-3). Track every dir and remove them all in a file-level hook.
const polDirs = [];
after(() => {
  for (const d of polDirs) rmSync(d, { recursive: true, force: true });
});

function pol(obj) {
  const dir = mkdtempSync(join(tmpdir(), "av-pol-"));
  polDirs.push(dir);
  const p = join(dir, "policy.json");
  writeFileSync(p, JSON.stringify(obj));
  return p;
}

test("AV-10: unknown policy key is rejected, not reported as matched", () => {
  assert.throws(() => loadPolicy(pol({ requiredChecks: ["x"] })), PolicyError); // typo'd key
});

test("AV-10: a pin-less (ineffective) policy is rejected", () => {
  assert.throws(() => loadPolicy(pol({ trustCommands: true })), /ineffective/);
  assert.throws(() => loadPolicy(pol({})), /ineffective/);
});

test("AV-10: a well-formed policy still loads (positive control)", () => {
  const ok = loadPolicy(pol({ requiredCheckIds: ["tests"], trustCommands: true }));
  assert.deepEqual(ok.requiredCheckIds, ["tests"]);
});

test("RF-04: an invalid --json invocation emits a consistent contract (checks+timing+summary)", async () => {
  const { main } = await import("../src/cli.mjs");
  let stdout = "";
  const code = await main(["run", "--json", "--policy", ""], { cwd: tmpdir(), stdout: (s) => { stdout += s; }, stderr: () => {} });
  assert.equal(code, 2);
  const j = JSON.parse(stdout);
  assert.equal(j.overall, "ERROR");
  assert.equal(j.schemaVersion, "1");
  assert.ok(typeof j.startedAt === "string" && j.startedAt.length > 0, "startedAt present");
  assert.ok(typeof j.durationMs === "number", "durationMs present");
  // the summary must be backed by a real check row, not a free-floating count
  assert.equal(j.summary.error, 1);
  assert.equal(j.checks.length, 1);
  assert.equal(j.checks[0].id, "__invocation__");
  assert.equal(j.checks[0].status, "ERROR");
  assert.equal(j.remediation.length, 1);
  // summary counts agree with the check statuses (compare.py's invariant)
  const counts = { pass: 0, fail: 0, error: 0, skipped: 0, unverified: 0 };
  for (const c of j.checks) counts[c.status.toLowerCase()]++;
  for (const k of Object.keys(counts)) assert.equal(j.summary[k], counts[k], `summary.${k}`);
});
