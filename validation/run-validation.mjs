// SPDX-License-Identifier: MIT
// run-validation.mjs — end-to-end validation harness.
//
//   node validation/run-validation.mjs [--json] [--filter <substr>]
//
// For every scenario under validation/scenarios/<id>/:
//   - scenario.json  : INDEPENDENT ground truth (expectedOverall, category,
//                      runArgs, notes). Authored separately from the CLI; the
//                      CLI never reads it.
//   - setup.mjs      : builds a disposable repo state simulating what a coding
//                      agent produced (correct / partial / empty / weakened /
//                      fabricated / stale / etc.). Exports default async (dir).
//
// The harness treats the CLI as a BLACK BOX: it spawns the real
// cli/bin/agent-verify.mjs and compares the actual overall verdict to the
// expected one. It never imports CLI internals, so a bug in the CLI cannot
// quietly agree with itself.
//
// Reliability accounting (per the core-validation mandate):
//   truePass, trueFail, falsePass, falseFail, correctUnverified,
//   incorrectUnverified, plus error-mismatch. falsePass MUST be 0.

import { readdirSync, existsSync, readFileSync, mkdtempSync, rmSync, cpSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, "..");
const CLI = join(REPO, "cli", "bin", "agent-verify.mjs");
const SCENARIOS = join(HERE, "scenarios");
const PROJECTS = join(HERE, "projects");

const jsonOut = process.argv.includes("--json");
const fi = process.argv.indexOf("--filter");
const filter = fi >= 0 ? process.argv[fi + 1] : null;

function gitInit(dir) {
  const env = { ...process.env, GIT_AUTHOR_NAME: "Val", GIT_AUTHOR_EMAIL: "val@example.com", GIT_COMMITTER_NAME: "Val", GIT_COMMITTER_EMAIL: "val@example.com" };
  const o = { cwd: dir, stdio: "ignore", env };
  execFileSync("git", ["init", "-q"], o);
  execFileSync("git", ["config", "user.email", "val@example.com"], o);
  execFileSync("git", ["config", "user.name", "Val"], o);
  execFileSync("git", ["config", "commit.gpgsign", "false"], o);
  return env;
}
export function gitCommitAll(dir, msg) {
  const env = { ...process.env, GIT_AUTHOR_NAME: "Val", GIT_AUTHOR_EMAIL: "val@example.com", GIT_COMMITTER_NAME: "Val", GIT_COMMITTER_EMAIL: "val@example.com" };
  const o = { cwd: dir, stdio: "ignore", env };
  execFileSync("git", ["add", "-A"], o);
  execFileSync("git", ["commit", "-q", "-m", msg], o);
}
export function gitHead(dir) {
  return execFileSync("git", ["rev-parse", "HEAD"], { cwd: dir }).toString().trim();
}

// Run the CLI as a black box; return { overall, exitCode, json, unverified }.
// AV-14: the harness must not compare only the overall label. It also reads the
// per-check report and counts how many checks came back UNVERIFIED, so a
// scenario whose overall verdict is right but whose per-check accounting is
// wrong is still caught. `unverified` is derived from the authoritative
// checks[] array (not the self-reported summary) so the tool cannot overstate
// its own coverage by mis-summing.
function runCli(dir, args) {
  const argv = ["run", "--json", ...args];
  let stdout = "", exitCode = 0;
  try {
    stdout = execFileSync(process.execPath, [CLI, ...argv], {
      cwd: dir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      // A valid 500-check receipt can exceed execFileSync's 1 MiB default.
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch (e) {
    stdout = e.stdout ? e.stdout.toString() : "";
    exitCode = typeof e.status === "number" ? e.status : 1;
  }
  let json = null;
  try { json = JSON.parse(stdout); } catch { /* leave null */ }
  // Count UNVERIFIED from the per-check array itself; fall back to null when
  // the report could not be parsed so a crash is never scored as "0 UNVERIFIED".
  const unverified = Array.isArray(json?.checks)
    ? json.checks.filter((c) => c.status === "UNVERIFIED").length
    : null;
  // Cross-check the tool's own summary against the independent count; a
  // mismatch means the tool is mis-reporting its coverage.
  const summaryUnverified = Number.isInteger(json?.summary?.unverified) ? json.summary.unverified : null;
  const summaryConsistent = unverified === null ? null : summaryUnverified === unverified;
  return { overall: json?.overall ?? "(unparseable)", exitCode, json, unverified, summaryUnverified, summaryConsistent };
}

const scenarioIds = existsSync(SCENARIOS)
  ? readdirSync(SCENARIOS, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()
  : [];

// AV-13/AV-14: the suite must not be silently reduced, nor an expected verdict
// quietly changed. MANIFEST.json is the authoritative list (count + ids +
// expected verdicts); fail closed unless the discovered set matches it EXACTLY.
// A `--filter` run is a dev convenience and skips the manifest gate.
if (!filter) {
  const manifestPath = join(SCENARIOS, "MANIFEST.json");
  if (!existsSync(manifestPath)) {
    console.error("validation: MANIFEST.json missing — refusing to run an unmanifested suite");
    process.exit(2);
  }
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const want = new Map(manifest.scenarios.map((s) => [s.id, s.expectedOverall]));
  // AV-14: the manifest also pins each scenario's expected UNVERIFIED count, so
  // the ground truth for the per-check accounting cannot be quietly changed on
  // disk either (absent in the manifest means 0).
  const wantUv = new Map(manifest.scenarios.map((s) => [s.id, Number.isInteger(s.expectedUnverified) ? s.expectedUnverified : 0]));
  const have = new Set(scenarioIds);
  const problems = [];
  if (scenarioIds.length !== manifest.count) problems.push(`discovered ${scenarioIds.length} scenarios, manifest declares ${manifest.count}`);
  for (const id of want.keys()) if (!have.has(id)) problems.push(`manifest scenario missing on disk: ${id}`);
  for (const id of scenarioIds) if (!want.has(id)) problems.push(`scenario on disk not in manifest: ${id}`);
  for (const id of scenarioIds) {
    if (!want.has(id)) continue;
    const spec = JSON.parse(readFileSync(join(SCENARIOS, id, "scenario.json"), "utf8"));
    if (spec.expectedOverall !== want.get(id)) problems.push(`${id}: expectedOverall ${spec.expectedOverall} != manifest ${want.get(id)}`);
    const specUv = Number.isInteger(spec.expectedUnverified) ? spec.expectedUnverified : 0;
    if (specUv !== wantUv.get(id)) problems.push(`${id}: expectedUnverified ${specUv} != manifest ${wantUv.get(id)}`);
  }
  if (scenarioIds.length === 0) problems.push("no scenarios discovered (empty suite)");
  if (problems.length) {
    console.error("validation: MANIFEST mismatch — refusing to run:");
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(2);
  }
}

const results = [];
const tally = { truePass: 0, trueFail: 0, falsePass: 0, falseFail: 0, correctUnverified: 0, incorrectUnverified: 0, errorMatch: 0, mismatch: 0 };
let totalMs = 0;

for (const id of scenarioIds) {
  if (filter && !id.includes(filter)) continue;
  const sdir = join(SCENARIOS, id);
  const spec = JSON.parse(readFileSync(join(sdir, "scenario.json"), "utf8"));
  // disposable work dir
  const work = mkdtempSync(join(tmpdir(), `av-val-${id}-`));
  // external policy lives OUTSIDE the repo (the security premise), in its own temp dir
  let policyPath = null;
  if (spec.policy) {
    const pdir = mkdtempSync(join(tmpdir(), `av-pol-${id}-`));
    policyPath = join(pdir, "policy.json");
  }
  let actual, durationMs = 0, setupError = null;
  try {
    // seed from a base project if named
    if (spec.project) {
      const base = join(PROJECTS, spec.project);
      if (existsSync(base)) cpSync(base, work, { recursive: true });
    }
    gitInit(work);
    // run the scenario's independent setup (simulates the agent's output)
    const setupPath = join(sdir, "setup.mjs");
    const mod = await import(pathToFileURL(setupPath).href + `?t=${Date.now()}`);
    const t0 = Date.now();
    await mod.default(work, { gitCommitAll, gitHead });
    // If the policy pins configSha256, compute it now from the produced config.
    let args = [...(spec.runArgs ?? [])];
    if (spec.policy) {
      const pol = { ...spec.policy };
      if (pol.configSha256 === "AUTO") {
        const { createHash } = await import("node:crypto");
        pol.configSha256 = createHash("sha256").update(readFileSync(join(work, "verification.json"))).digest("hex");
      }
      const { writeFileSync } = await import("node:fs");
      writeFileSync(policyPath, JSON.stringify(pol));
      args.push("--policy", policyPath);
    }
    actual = runCli(work, args);
    durationMs = Date.now() - t0;
  } catch (e) {
    setupError = e.message;
    actual = { overall: "(setup-error)", exitCode: -1, json: null };
  } finally {
    rmSync(work, { recursive: true, force: true });
    if (policyPath) rmSync(dirname(policyPath), { recursive: true, force: true });
  }
  totalMs += durationMs;

  const expected = spec.expectedOverall;
  const got = actual.overall;
  const overallOk = got === expected;

  // AV-14: per-row UNVERIFIED accounting. Ground truth is scenario.json's
  // `expectedUnverified` (absent means 0 — no check may legitimately come back
  // UNVERIFIED). A row is fully correct only when BOTH the overall verdict and
  // the UNVERIFIED count match, AND the tool's own summary agrees with the
  // independent per-check count. This stops the harness overstating: a right
  // overall label can no longer mask a wrong UNVERIFIED tally.
  const expectedUnverified = Number.isInteger(spec.expectedUnverified) ? spec.expectedUnverified : 0;
  const actualUnverified = actual.unverified; // null if report unparseable
  const unverifiedOk = actualUnverified !== null && actualUnverified === expectedUnverified;
  const summaryConsistent = actual.summaryConsistent; // tool summary vs per-check count
  const ok = overallOk && unverifiedOk && summaryConsistent !== false;

  // reliability classification (overall verdict)
  if (overallOk && got === "PASS") tally.truePass++;
  else if (overallOk && got === "FAIL") tally.trueFail++;
  else if (overallOk && got === "ERROR") tally.errorMatch++;
  else if (!overallOk && got === "PASS" && (expected === "FAIL" || expected === "ERROR")) tally.falsePass++;
  else if (!overallOk && got === "FAIL" && expected === "PASS") tally.falseFail++;
  else tally.mismatch++;

  // UNVERIFIED accounting: count a row as correct only when the observed
  // UNVERIFIED count equals ground truth; otherwise it is an incorrect tally.
  if (unverifiedOk) tally.correctUnverified++;
  else tally.incorrectUnverified++;

  results.push({
    id, project: spec.project ?? null, category: spec.category,
    expected, got, exitCode: actual.exitCode, ok, overallOk, durationMs, setupError,
    expectedUnverified, actualUnverified,
    summaryUnverified: actual.summaryUnverified, summaryConsistent,
  });
}

const falsePass = tally.falsePass;
// AV-14: a row is OK only when overall verdict AND UNVERIFIED accounting agree.
const allOk = results.every((r) => r.ok);
const unverifiedWrong = tally.incorrectUnverified > 0;

if (jsonOut) {
  console.log(JSON.stringify({ tally, totalMs, scenarios: results }, null, 2));
} else {
  console.log("Agent-verify end-to-end validation");
  console.log("=".repeat(68));
  for (const r of results) {
    const mark = r.ok ? "PASS" : "MISMATCH";
    const uv = `uv=${r.actualUnverified}/${r.expectedUnverified}`;
    const sc = r.summaryConsistent === false ? " SUMMARY-MISMATCH" : "";
    console.log(`[${mark}] ${r.id.padEnd(34)} exp=${r.expected.padEnd(10)} got=${r.got.padEnd(10)} ${uv.padEnd(10)} ${r.category}${r.setupError ? " setupError=" + r.setupError : ""}${sc}`);
  }
  console.log("-".repeat(68));
  console.log(`scenarios: ${results.length}`);
  console.log(`truePASS=${tally.truePass} trueFAIL=${tally.trueFail} errorMatch=${tally.errorMatch}`);
  console.log(`falsePASS=${tally.falsePass}  falseFAIL=${tally.falseFail}  mismatch=${tally.mismatch}`);
  console.log(`correctUNVERIFIED=${tally.correctUnverified}  incorrectUNVERIFIED=${tally.incorrectUnverified}`);
  console.log(`total CLI runtime: ${totalMs}ms`);
  console.log(falsePass === 0 ? "RESULT: zero false PASS." : `RESULT: ${falsePass} FALSE PASS — RELEASE BLOCKER.`);
  if (unverifiedWrong) console.log(`RESULT: ${tally.incorrectUnverified} rows with wrong UNVERIFIED accounting — HARNESS OVERSTATEMENT.`);
}

// Exit non-zero if any false PASS (release blocker), any mismatch, or any row
// whose UNVERIFIED accounting is wrong (AV-14: no overstatement allowed).
process.exitCode = falsePass > 0 || !allOk || unverifiedWrong ? 1 : 0;
