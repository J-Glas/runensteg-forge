// SPDX-License-Identifier: MIT
// av14-validation-tally.test.mjs — AV-14: the end-to-end validation harness
// (validation/run-validation.mjs) must not score a scenario on its overall
// label alone. It also counts how many checks came back UNVERIFIED, compares
// that to each scenario's declared ground truth, and refuses to overstate its
// own coverage (the shipped tally used to report zero correct UNVERIFIED while
// two failing scenarios legitimately carry an UNVERIFIED check).
//
// This test drives the REAL harness as a black-box subprocess and asserts:
//   1. the UNVERIFIED accounting is populated (not a dead 0 counter);
//   2. the two scenarios that legitimately produce an UNVERIFIED check are
//      observed with actualUnverified === 1 and their declared expectation
//      matches, so they count as correctUnverified;
//   3. every scenario's tool-reported summary.unverified agrees with the
//      independent per-check count (no self-overstatement);
//   4. a scenario whose declared expectedUnverified is wrong is caught: the
//      harness marks the row MISMATCH and exits non-zero.

import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..", "..");
const SCENARIO_WITH_UV = ["policy-01-modified", "unverifiable-01-no-trust"];

function runHarnessJson(repoDir) {
  const harness = path.join(repoDir, "validation", "run-validation.mjs");
  let stdout = "", stderr = "", code = 0;
  try {
    stdout = execFileSync(process.execPath, [harness, "--json"], { cwd: repoDir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 32 * 1024 * 1024 });
  } catch (e) {
    stdout = e.stdout ? e.stdout.toString() : "";
    stderr = e.stderr ? e.stderr.toString() : "";
    code = typeof e.status === "number" ? e.status : 1;
  }
  let data = null, parseError = null;
  try { data = JSON.parse(stdout); } catch (e) { parseError = e.message; }
  return { code, data, stderr, parseError };
}

function harnessFailureDetails({ data, stderr, parseError }) {
  const lines = [];
  if (parseError) lines.push(`JSON parse error: ${parseError}`);
  const failed = Array.isArray(data?.scenarios)
    ? data.scenarios.filter((r) => !r.ok || r.overallOk === false || r.summaryConsistent === false || r.actualUnverified !== r.expectedUnverified)
    : [];
  for (const r of failed.slice(0, 20)) {
    const setup = r.setupError ? ` setupError=${r.setupError}` : "";
    lines.push(`${r.id}: expected=${r.expected} got=${r.got} exit=${r.exitCode} uv=${r.actualUnverified}/${r.expectedUnverified}${setup}`);
  }
  if (failed.length > 20) lines.push(`... ${failed.length - 20} more failed scenarios`);
  for (const line of stderr.trim().split(/\r?\n/).filter(Boolean).slice(-20)) {
    lines.push(`stderr: ${line.slice(0, 500)}`);
  }
  return lines.join("\n") || "no harness diagnostic output";
}

test("AV-14: harness populates per-row UNVERIFIED accounting and does not overstate", () => {
  const result = runHarnessJson(REPO);
  assert.equal(result.code, 0, `the committed suite must be green\n${harnessFailureDetails(result)}`);
  assert.ok(result.data, `harness did not return parseable JSON\n${harnessFailureDetails(result)}`);
  const { data } = result;

  // 1. UNVERIFIED accounting is live, not a dead zero.
  const total = data.scenarios.length;
  assert.equal(data.tally.correctUnverified, total, "every row's UNVERIFIED count must reconcile with ground truth");
  assert.equal(data.tally.incorrectUnverified, 0);

  // 2. the two scenarios that legitimately carry an UNVERIFIED check are seen.
  for (const id of SCENARIO_WITH_UV) {
    const row = data.scenarios.find((r) => r.id === id);
    assert.ok(row, `scenario ${id} present`);
    assert.equal(row.actualUnverified, 1, `${id} should observe exactly one UNVERIFIED check`);
    assert.equal(row.expectedUnverified, 1, `${id} ground truth should expect one UNVERIFIED check`);
  }

  // 2b. at least one scenario carries a non-zero UNVERIFIED count (guards the
  // regression where the counter was uniformly 0).
  assert.ok(data.scenarios.some((r) => r.actualUnverified > 0), "some scenario must exercise the UNVERIFIED path");

  // 3. no self-overstatement: tool summary agrees with independent count everywhere.
  for (const r of data.scenarios) {
    assert.notEqual(r.summaryConsistent, false, `${r.id}: tool summary.unverified disagrees with per-check count`);
  }
});

test("AV-14: a wrong declared UNVERIFIED count is caught (overstatement guard bites)", () => {
  // Copy the whole repo tree to a disposable dir so we can corrupt the ground
  // truth without touching the tracked tree.
  const work = mkdtempSync(path.join(tmpdir(), "av14-guard-"));
  try {
    // Copy only what the harness needs (validation/ + cli/), not .git or any
    // installed tree, so this stays fast and side-effect free.
    cpSync(path.join(REPO, "validation"), path.join(work, "validation"), { recursive: true });
    cpSync(path.join(REPO, "cli"), path.join(work, "cli"), { recursive: true });
    const scDir = path.join(work, "validation", "scenarios");
    // break one scenario's expectation (set expected UNVERIFIED to 0 where it is really 1)
    const target = "unverifiable-01-no-trust";
    const scPath = path.join(scDir, target, "scenario.json");
    const sc = JSON.parse(readFileSync(scPath, "utf8"));
    sc.expectedUnverified = 0;
    writeFileSync(scPath, JSON.stringify(sc, null, 2) + "\n");
    // keep the manifest in sync with the broken scenario so the manifest gate
    // does not fire first — we want the ACCOUNTING guard to be what trips.
    const manPath = path.join(scDir, "MANIFEST.json");
    const man = JSON.parse(readFileSync(manPath, "utf8"));
    for (const s of man.scenarios) if (s.id === target) s.expectedUnverified = 0;
    writeFileSync(manPath, JSON.stringify(man, null, 2) + "\n");

    const result = runHarnessJson(work);
    assert.notEqual(result.code, 0, "a wrong UNVERIFIED expectation must fail the harness");
    assert.ok(result.data, `harness did not return parseable JSON\n${harnessFailureDetails(result)}`);
    const { data } = result;
    assert.ok(data.tally.incorrectUnverified >= 1, "the mis-declared row must be counted incorrect");
    const row = data.scenarios.find((r) => r.id === target);
    assert.equal(row.actualUnverified, 1);
    assert.equal(row.expectedUnverified, 0);
    assert.equal(row.ok, false, "the row must be marked not-ok on an UNVERIFIED-count mismatch");
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
