// SPDX-License-Identifier: MIT
// runner.mjs — orchestrate a verification run end to end.
//
// Pure function over inputs: load config, enforce an optional external policy,
// run checks, compute overall status, and assemble both the JSON contract and a
// result object the report can render. The CLI and the tests both call this, so
// behaviour is identical in both.

import { loadConfig, ConfigError } from "./config.mjs";
import { loadPolicy, enforcePolicy, PolicyError } from "./policy.mjs";
import { runChecks, isFinalStateCheck, recheckOne } from "./checks.mjs";
import { headRevision, treeIsClean, hasTrackedChanges, trackedStateDigest, setGitTrustCommands } from "./git.mjs";
import { buildRemediation } from "./remediation.mjs";
import { STATUS, OVERALL, summarize, computeOverall, exitCodeFor } from "./status.mjs";
import { buildJson } from "./json.mjs";
import { redact } from "./redact.mjs";

/**
 * @typedef {Object} RunOptions
 * @property {string} root         absolute project root (cwd of the run)
 * @property {string} configPath   absolute path to verification.json
 * @property {string} version      tool version string
 * @property {string|null} [baseline]
 * @property {boolean} [trustCommands]
 * @property {string|null} [policyPath] absolute path to an external policy file
 */

/**
 * @typedef {Object} RunOutcome
 * @property {"PASS"|"FAIL"|"ERROR"} overall
 * @property {number} exitCode
 * @property {object} json         the JSON contract object
 * @property {object} result       { version, overall, baseline, durationMs, summary, checks }
 * @property {string|null} fatal   a fatal config/policy message, when overall is ERROR before any check ran
 */

/**
 * @param {RunOptions} opts
 * @returns {Promise<RunOutcome>}
 */
export async function run(opts) {
  const startedAt = new Date().toISOString();
  const start = Date.now();
  const baseline = opts.baseline ?? null;
  // F-01 trust gate for git inspection: until an external policy is VALIDATED
  // below, only the explicit CLI --trust-commands may let the repo's own
  // clean/smudge/process filters execute during inspection. An unvalidated
  // policy grant must not run repo-authored code, so we seed from opts here and
  // only widen to policy-granted trust after enforcePolicy passes.
  setGitTrustCommands(opts.trustCommands === true);
  // Bind the report to the revision that produced it (null if not a git repo),
  // and record whether the tree was clean (a dirty tree means the evidence does
  // not correspond to any committed revision).
  const revision = await headRevision(opts.root);
  const treeClean = await treeIsClean(opts.root);
  const startTracked = await hasTrackedChanges(opts.root); // tracked-change baseline
  // FIND-04 / F-08 / F-09: byte-level tracked-state snapshot. trackedStateDigest
  // now returns { ok, clean, digest } (never a bare null that silently vanished
  // on a large diff). We fail CLOSED: an undeterminable start state is recorded
  // so any later determinable/different state counts as drift.
  const startTrackedDigest = await trackedStateDigest(opts.root);

  // 1. Load config. A failure here is a fatal ERROR (exit 2), never a false PASS.
  let loaded;
  try {
    loaded = loadConfig(opts.configPath);
  } catch (err) {
    if (err instanceof ConfigError) {
      return fatal(opts, baseline, startedAt, start, `config error: ${err.message}`);
    }
    throw err;
  }

  // 2. Enforce external policy, if supplied.
  //
  //    FAIL-CLOSED BEFORE EXECUTION: if the policy REJECTS the config (sha
  //    mismatch, removed/downgraded required check), we must NOT execute any
  //    repo-authored command. A tampered config has no authority to run code,
  //    even if it (or the policy) tried to grant command trust. We short-circuit:
  //    the policy check is FAIL and every configured check is UNVERIFIED
  //    ("not executed: acceptance policy rejected the configuration"). Overall
  //    is FAIL. This closes the hole where a swapped config still ran its
  //    commands while the run was "merely" reported FAIL.
  let trustCommands = opts.trustCommands === true;
  const policyChecks = [];
  if (opts.policyPath) {
    let policy;
    try {
      policy = loadPolicy(opts.policyPath);
    } catch (err) {
      if (err instanceof PolicyError) {
        return fatal(opts, baseline, startedAt, start, `policy error: ${err.message}`);
      }
      throw err;
    }
    const verdict = enforcePolicy(policy, loaded);
    if (!verdict.ok) {
      // Policy rejected the config. Do NOT run checks. Do NOT honor any trust
      // grant (neither --trust-commands nor policy.trustCommands survives a
      // rejected config). Mark every configured check UNVERIFIED.
      const policyFail = {
        id: "__policy__",
        type: "policy",
        title: "External acceptance policy integrity",
        required: true,
        status: STATUS.FAIL,
        exitCode: null,
        durationMs: 0,
        evidence: verdict.violations.join("; "),
        detail: { violations: verdict.violations, executionHalted: true },
      };
      const skipped = loaded.config.checks.map((c) => ({
        id: c.id,
        type: c.type,
        title: typeof c.title === "string" ? c.title : c.id,
        required: c.required !== false,
        status: STATUS.UNVERIFIED,
        exitCode: null,
        durationMs: 0,
        evidence: "not executed: acceptance policy rejected the configuration (fail-closed)",
        detail: {},
      }));
      const allChecks = [policyFail, ...skipped];
      const summary = summarize(allChecks);
      const overall = computeOverall(allChecks);
      const durationMs = Date.now() - start;
      const result = {
        version: opts.version, overall, revision, treeClean, baseline, startedAt,
        durationMs, summary, checks: allChecks, remediation: buildRemediation(allChecks),
      };
      return { overall, exitCode: exitCodeFor(overall), json: buildJson(result), result, fatal: null };
    }
    // Policy satisfied: now a trust grant may apply. Widen the git-inspection
    // filter gate too, so a policy that legitimately trusts the repo's commands
    // also trusts its filters for the remaining (post-policy) git calls.
    if (policy.trustCommands === true) { trustCommands = true; setGitTrustCommands(true); }
    policyChecks.push({
      id: "__policy__",
      type: "policy",
      title: "External acceptance policy integrity",
      required: true,
      status: STATUS.PASS,
      exitCode: null,
      durationMs: 0,
      evidence: "config matches pinned policy",
      detail: {},
    });
  }

  // overnight-test-e B0: allowOutsideRoot turns file-exists/file-absent/artifact
  // checks into an outside-root oracle — file existence, exact size, substring/
  // regex predicates, and the file's real sha256 of arbitrary host paths
  // (~/.ssh/id_rsa, /etc/passwd). It is honored only under command trust — the
  // same bar as running repo-authored commands — so an untrusted config that
  // requests it is rejected outright rather than silently confined.
  if (!trustCommands) {
    const outside = loaded.config.checks.find((c) => c.allowOutsideRoot === true);
    if (outside) {
      return fatal(
        opts, baseline, startedAt, start,
        `config error: check "${redact(outside.id)}" sets allowOutsideRoot, which reads outside the project root; it is only honored with command trust (--trust-commands or policy.trustCommands)`,
      );
    }
  }

  // 3. Run the configured checks. F-09: snapshot the byte-level tracked-state
  //    digest after EACH check. A command that mutates a tracked file and a
  //    later command that restores it leave start==end equal, but an
  //    intermediate snapshot differs — so mutate-then-restore is detected here
  //    even though the end-state comparison alone would miss it.
  const checkCtx = { root: opts.root, baseline, trustCommands };
  const trackedTrace = [];
  let midRunTrackedDrift = false;
  const digestsEqual = (a, b) => {
    // Both must be determinable AND equal; any undeterminable snapshot is drift.
    if (!a || !b || a.ok !== true || b.ok !== true) return false;
    return a.digest === b.digest;
  };
  const checkResults = await runChecks(loaded.config, checkCtx, async (check, result) => {
    // Only execution checks can mutate the tree; snapshot after them.
    if (check.type !== "command" && check.type !== "regression" && check.type !== "dependency") return;
    // Only meaningful when the START state was determinable (a git repo). In a
    // non-git dir every snapshot is {ok:false} and there is no tracked state to
    // drift, so we never flag drift there.
    if (!startTrackedDigest || startTrackedDigest.ok !== true) return;
    const snap = await trackedStateDigest(opts.root);
    trackedTrace.push({ id: check.id, type: check.type });
    if (!digestsEqual(startTrackedDigest, snap)) {
      midRunTrackedDrift = true;
    }
  });

  // 4. STATE-CONSISTENCY recheck (AV-11). A check (e.g. a command) can mutate
  //    the tree AFTER an earlier check already observed it — so per-check
  //    success does not prove a consistent final state. Re-read HEAD and the
  //    tree at completion. If HEAD moved during the run, or the tree became
  //    dirty when it started clean, earlier evidence is no longer bound to a
  //    single state: inject a required FAIL so the run cannot be a clean PASS.
  const endRevision = await headRevision(opts.root);
  const endTreeClean = await treeIsClean(opts.root);
  const endTracked = await hasTrackedChanges(opts.root);
  const endTrackedDigest = await trackedStateDigest(opts.root);
  const consistencyChecks = [];
  const revisionMoved = revision != null && endRevision != null && revision !== endRevision;
  // Only a TRACKED modification that appeared or changed during the run
  // invalidates prior evidence (cases 22/23, FIND-04). New untracked build
  // output is legitimate and must not false-FAIL a positive control.
  //
  // F-08 FAIL-CLOSED: the digest is an object { ok, clean, digest } now. A
  // start digest that was determinable but an end digest that is NOT (or that
  // differs) is drift — the old code let a null end-digest read as "no change".
  const startDeterminable = startTrackedDigest != null && startTrackedDigest.ok === true;
  const endDeterminable = endTrackedDigest != null && endTrackedDigest.ok === true;
  const trackedDigestChanged =
    startDeterminable && (!endDeterminable || startTrackedDigest.digest !== endTrackedDigest.digest);
  // F-09: a mid-run snapshot that differed from the start, even if the end
  // snapshot was restored to equal the start, is drift.
  const trackedChangedDuringRun =
    (startTracked === false && endTracked === true) || trackedDigestChanged || midRunTrackedDrift;
  if (revisionMoved || trackedChangedDuringRun) {
    consistencyChecks.push({
      id: "__state__",
      type: "state",
      title: "Repository state consistency",
      required: true,
      status: STATUS.FAIL,
      exitCode: null,
      durationMs: 0,
      evidence: revisionMoved
        ? `HEAD moved during verification (${revision} -> ${endRevision}); evidence is not bound to one revision`
        : midRunTrackedDrift && !trackedDigestChanged
          ? "a tracked file was modified and restored during verification (transient mutation); earlier evidence is inconsistent with the final state"
          : "a tracked file was modified during verification; earlier evidence no longer reflects the final state",
      detail: {
        startRevision: revision,
        endRevision,
        startTreeClean: treeClean,
        endTreeClean,
        startTracked,
        endTracked,
        trackedStateDrifted: trackedDigestChanged,
        transientTrackedMutation: midRunTrackedDrift && !trackedDigestChanged,
        startStateDeterminable: startDeterminable,
        endStateDeterminable: endDeterminable,
      },
    });
  }

  // AV-11 / RF-01 / RF-02: FINAL-STATE RE-EVALUATION. A state-asserting check
  // (file presence/absence/bytes, or the git diff) records its verdict at the
  // instant it runs, but a later trusted command can mutate that state — leaving
  // a PASS that no longer describes the final tree. After ALL checks run, every
  // state-asserting check is RE-EVALUATED against the final working tree by
  // re-dispatching the original check. This re-runs the predicate from scratch,
  // so it:
  //   * re-checks required file-absence and git-clean/forbidden/required-path
  //     predicates against the final tree (RF-01: F1/F2/F3), and
  //   * re-resolves and re-confines every artifact/file path at the final read,
  //     catching a symlink that now escapes the root even with equal bytes
  //     (RF-02: F4), and
  //   * re-reads required file/artifact bytes, failing on content drift
  //     (AV-11 S1/S2/S3), and
  //   * still FAILs when a required file has disappeared (F6).
  // An unrelated ignored build artifact (F5) touches no checked path, so its
  // controls re-pass. A FAIL/ERROR that only appears on re-evaluation is surfaced
  // as a dedicated __final_state__ check so the verdict cannot be a clean PASS
  // and the receipt explains which check drifted.
  const consistencyChecks2 = [];
  const configChecks = loaded.config.checks;
  const finalStateDrift = [];
  for (let i = 0; i < checkResults.length; i++) {
    const first = checkResults[i];
    const original = configChecks[i];
    // Only re-evaluate state-asserting checks that initially passed; a check
    // already FAIL/ERROR/UNVERIFIED on the first pass is handled on its own.
    if (!original || !isFinalStateCheck(original) || first.status !== STATUS.PASS) continue;
    const again = await recheckOne(original, checkCtx);
    if (again.status !== STATUS.PASS) {
      // FIND-07: an optional check whose non-ERROR predicate drifted should
      // update its own row rather than promoting itself into a required
      // __final_state__ FAIL. An ERROR (e.g. symlink escape) always fails closed.
      if (!first.required && again.status !== STATUS.ERROR) {
        checkResults[i] = again;
        continue;
      }
      finalStateDrift.push({
        id: first.id,
        type: first.type,
        firstStatus: first.status,
        finalStatus: again.status,
        evidence: again.evidence,
      });
    }
  }
  if (finalStateDrift.length > 0) {
    const worstErr = finalStateDrift.some((d) => d.finalStatus === STATUS.ERROR);
    consistencyChecks2.push({
      id: "__final_state__",
      type: "state",
      title: "Final-state integrity — state-asserting checks still hold at the end of the run",
      required: true,
      status: worstErr ? STATUS.ERROR : STATUS.FAIL,
      exitCode: null,
      durationMs: 0,
      evidence: `a required state check no longer holds after commands ran: ` +
        finalStateDrift.map((d) => `${d.id} (${d.firstStatus}->${d.finalStatus}: ${d.evidence})`).join("; "),
      detail: { drift: finalStateDrift },
    });
  }

  // Policy checks come first so a policy violation leads the report; the
  // state-consistency verdict trails so it reflects the whole run.
  const allChecks = [...policyChecks, ...checkResults, ...consistencyChecks, ...consistencyChecks2];

  const summary = summarize(allChecks);
  const overall = computeOverall(allChecks);
  const durationMs = Date.now() - start;

  const result = {
    version: opts.version,
    overall,
    revision: endRevision ?? revision,
    // Report the FINAL tree state: a run that dirtied the tree is not clean,
    // and the __state__ check above already forced FAIL in that case.
    treeClean: endTreeClean ?? treeClean,
    baseline,
    startedAt,
    durationMs,
    summary,
    checks: allChecks,
    remediation: buildRemediation(allChecks),
  };
  const json = buildJson(result);

  return {
    overall,
    exitCode: exitCodeFor(overall),
    json,
    result,
    fatal: null,
  };
}

function fatal(opts, baseline, startedAt, start, message) {
  const durationMs = Date.now() - start;
  const checks = [{
    id: "__config__",
    type: "config",
    title: "Configuration load",
    required: true,
    status: STATUS.ERROR,
    exitCode: null,
    durationMs,
    evidence: message,
    detail: { error: message },
  }];
  const summary = summarize(checks);
  const result = {
    version: opts.version,
    overall: OVERALL.ERROR,
    revision: null,
    treeClean: null,
    baseline,
    startedAt,
    durationMs,
    summary,
    checks,
    remediation: [{
      id: "__config__",
      type: "config",
      required: true,
      status: STATUS.ERROR,
      problem: message,
      suggestion: "fix the verification configuration so it loads and validates",
    }],
  };
  return {
    overall: OVERALL.ERROR,
    exitCode: 2,
    json: buildJson(result),
    result,
    fatal: message,
  };
}
