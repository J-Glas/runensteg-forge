// SPDX-License-Identifier: MIT
// checks.mjs — evaluate each check type into a result record.
//
// Every runner returns a result object with a stable shape:
//   { id, type, title, required, status, exitCode, durationMs, evidence, detail }
// status is one of the five in status.mjs. detail is type-specific and is
// deep-redacted before it reaches a report or the JSON contract.
//
// Trust: command and dependency checks that spawn processes are gated. They run
// only when trust is granted (CLI --trust-commands, or policy.trustCommands, or
// the check's own trusted:true confirmed out-of-band). Without trust a command
// check is UNVERIFIED with a message on how to grant trust — never a false PASS.

import { statSync, readFileSync, existsSync, lstatSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { STATUS } from "./status.mjs";
import { execArgv, onPath, DEFAULT_TIMEOUT_MS, TRUNC_MARKER } from "./exec.mjs";
import { resolveInRoot, confinedResolve, assertRealInsideRoot, isSymlink, PathError } from "./paths.mjs";
import { changedFiles, isGitRepo, refExists, addDetachedWorktree, removeWorktree, listPresentIgnored, verifyTrackedMatchesHead } from "./git.mjs";
import { matchGlob } from "./glob.mjs";
import { redact, redactPreservingHex, redactDeep } from "./redact.mjs";

const OUTPUT_CAP = 64 * 1024;

/**
 * @typedef {Object} RunContext
 * @property {string} root        absolute project root
 * @property {string|null} baseline git ref for git checks
 * @property {boolean} trustCommands whether command/dependency exec is allowed
 */

/**
 * Run every check in the config, returning an array of result records in the
 * same order.
 * @param {{checks:Array<object>}} config
 * @param {RunContext} ctx
 * @returns {Promise<Array<object>>}
 */
export async function runChecks(config, ctx, afterEach) {
  const results = [];
  for (const check of config.checks) {
    const result = await runOne(check, ctx);
    results.push(result);
    // F-09: the runner observes tracked state AFTER each check so a mid-run
    // mutate-then-restore (which leaves start==end digests equal) is still
    // caught — the intermediate snapshot differs even when the tree is restored
    // before the final snapshot. Only EXECUTION checks can mutate the tree, but
    // we snapshot after every check for a complete trace.
    if (typeof afterEach === "function") {
      await afterEach(check, result);
    }
  }
  return results;
}

// Check types whose verdict asserts a FINAL STATE of the working tree (a file's
// presence/absence/bytes, or the git diff). A trusted command can mutate that
// state AFTER the check already ran, so the runner MUST re-evaluate these
// against the final tree before accepting the run (RF-01, RF-02). Execution
// checks (command/dependency/regression) are events, not state, and are not
// re-run. See runner.mjs reevaluateFinalState.
const FINAL_STATE_TYPES = new Set([
  "file-absent",
  "file-exists",
  "artifact",
  "git-clean",
  "git-changed",
]);

/**
 * Whether a check asserts a working-tree STATE that must be re-checked at the
 * end of the run (as opposed to an execution event).
 * @param {{type:string}} check
 */
export function isFinalStateCheck(check) {
  return FINAL_STATE_TYPES.has(check.type);
}

/**
 * Re-run a single check against the current (final) working-tree state. Used by
 * the runner to confirm a state-asserting check still holds after all commands.
 * Returns the same result shape as runChecks entries.
 * @param {object} check
 * @param {RunContext} ctx
 */
export async function recheckOne(check, ctx) {
  return runOne(check, ctx);
}

async function runOne(check, ctx) {
  const base = {
    id: check.id,
    type: check.type,
    title: typeof check.title === "string" ? check.title : check.id,
    required: check.required !== false, // default true
    status: STATUS.ERROR,
    exitCode: null,
    durationMs: 0,
    evidence: "",
    detail: {},
  };
  const start = Date.now();
  try {
    const partial = await dispatch(check, ctx);
    Object.assign(base, partial);
  } catch (err) {
    base.status = STATUS.ERROR;
    base.evidence = redact(`harness error: ${err.message}`);
    base.detail = { error: redact(err.message) };
  }
  base.durationMs = Date.now() - start;
  // F-11: the check id and title are UNTRUSTED config text and are echoed into
  // the JSON contract and the human report; redact secret shapes in them too.
  base.id = redact(base.id);
  base.title = redact(base.title);
  // Evidence is verifier-composed prose: every untrusted interpolation is
  // redacted AT THE CALL SITE below, so the composed sentence itself is emitted
  // verbatim. Re-redacting the whole sentence corrupted tool output ("exit 0
  // == expected 0" -> "exit 0 =[REDACTED]", filenames after "missing:" masked)
  // because sentence fragments look like KEY=value to the scrubber.
  base.detail = redactDetail(base.detail);
  return base;
}

// Detail keys that carry a legitimate hex EVIDENCE digest (artifact sha256, git
// revisions) and must NOT be masked by the generic long-hex rule (F-17). All
// other credential shapes in these values are still scrubbed. Every other
// string detail is fully redacted.
const HEX_EVIDENCE_KEYS = new Set([
  "sha256", "expectedSha256", "revision", "baseline", "startRevision", "endRevision",
]);

function redactDetail(detail) {
  const out = {};
  for (const [k, v] of Object.entries(detail)) {
    if (typeof v !== "string") { out[k] = redactDeep(v, false); continue; }
    out[k] = HEX_EVIDENCE_KEYS.has(k) ? redactHexEvidence(k, v) : redact(v);
  }
  return out;
}

// Preserve a genuine hex digest/ref while scrubbing any other secret shape in
// the same string.
function redactHexEvidence(key, v) {
  const scrubbed = redactPreservingHex(v);
  if (scrubbed !== v) return scrubbed; // carried a non-hex credential: masked
  if (/^[0-9a-fA-F]{7,64}$/.test(v) || /^[A-Za-z0-9/._@^~{}-]{1,255}$/.test(v)) return v;
  return redact(v);
}

function dispatch(check, ctx) {
  switch (check.type) {
    case "command": return runCommand(check, ctx);
    case "file-exists": return runFileExists(check, ctx);
    case "file-absent": return runFileAbsent(check, ctx);
    case "artifact": return runArtifact(check, ctx);
    case "git-clean":
    case "git-changed": return runGit(check, ctx);
    case "regression": return runRegression(check, ctx);
    case "dependency": return runDependency(check, ctx);
    default:
      return Promise.resolve({ status: STATUS.ERROR, evidence: `unknown check type: ${redact(check.type)}` });
  }
}

// ---- command -------------------------------------------------------------

async function runCommand(check, ctx) {
  if (!ctx.trustCommands) {
    return {
      status: STATUS.UNVERIFIED,
      evidence: "command not executed: trust not granted. Pass --trust-commands or grant trust via policy.trustCommands.",
      detail: { cmd: check.cmd, trusted: false },
    };
  }
  const timeoutMs = check.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const expectExit = check.expectExit ?? 0;
  const res = await execArgv(check.cmd, { cwd: ctx.root, timeoutMs, outputCap: OUTPUT_CAP });

  if (res.spawnError) {
    // Could not start the process — the harness could not evaluate the check.
    return {
      status: STATUS.ERROR,
      exitCode: null,
      evidence: `command failed to start: ${redact(res.spawnError.message)}`,
      detail: {
        cmd: check.cmd,
        spawnError: res.spawnError.message,
        stderr: res.stderr,
      },
    };
  }
  if (res.timedOut) {
    return {
      status: STATUS.FAIL,
      exitCode: res.exitCode,
      evidence: `command timed out after ${timeoutMs}ms`,
      detail: {
        cmd: check.cmd, timedOut: true, timeoutMs,
        stdoutTail: tail(res.stdout), stderrTail: tail(res.stderr),
      },
    };
  }
  const ok = res.exitCode === expectExit;
  return {
    status: ok ? STATUS.PASS : STATUS.FAIL,
    exitCode: res.exitCode,
    evidence: ok
      ? `exit ${res.exitCode} == expected ${expectExit}`
      : `exit ${res.exitCode} != expected ${expectExit}`,
    detail: {
      cmd: check.cmd, expectExit, exitCode: res.exitCode,
      stdoutTail: tail(res.stdout), stderrTail: tail(res.stderr),
    },
  };
}

// F-10: redact the FULL output, THEN window. If we windowed first, a secret in
// the last 2000 chars whose `KEY=` context sits further back would survive —
// the keyword context is cut off and the bare token no longer matches. Redact
// before truncation closes that interaction leak. The result is windowed on
// the ALREADY-REDACTED text, so no later per-detail redaction can un-mask it.
function tail(s, n = 2000) {
  if (typeof s !== "string") return "";
  const red = redact(s);
  return red.length <= n ? red : "..." + red.slice(red.length - n);
}

// ---- file-exists ----------------------------------------------------------

async function runFileExists(check, ctx) {
  const resolved = resolveSafe(check, ctx);
  if (resolved.error) return resolved.result;
  const abs = resolved.abs;

  if (!existsSync(abs) && !isSymlink(abs)) {
    return { status: STATUS.FAIL, evidence: `required file missing: ${redact(check.path)}`, detail: { path: check.path } };
  }
  // Symlink safety: realpath must stay inside root.
  const symErr = checkSymlink(check, ctx, abs);
  if (symErr) return symErr;

  let st;
  try { st = statSync(abs); }
  catch (err) { return { status: STATUS.FAIL, evidence: `cannot stat: ${redact(err.message)}`, detail: { path: check.path } }; }

  if (!st.isFile()) {
    return { status: STATUS.FAIL, evidence: `path is not a regular file: ${redact(check.path)}`, detail: { path: check.path } };
  }
  const size = st.size;
  if (check.nonEmpty === true && size === 0) {
    return { status: STATUS.FAIL, evidence: `file is empty: ${redact(check.path)}`, detail: { path: check.path, bytes: 0 } };
  }
  if (Number.isInteger(check.minBytes) && size < check.minBytes) {
    return { status: STATUS.FAIL, evidence: `file too small: ${size} < ${check.minBytes} bytes`, detail: { path: check.path, bytes: size, minBytes: check.minBytes } };
  }
  if (Number.isInteger(check.maxBytes) && size > check.maxBytes) {
    return { status: STATUS.FAIL, evidence: `file too large: ${size} > ${check.maxBytes} bytes`, detail: { path: check.path, bytes: size, maxBytes: check.maxBytes } };
  }
  // The final-state integrity pass (runner.mjs) re-runs this whole check against
  // the final tree, so a later command cannot leave a required file in a
  // different state while keeping this PASS (AV-11 / RF-01).
  return {
    status: STATUS.PASS,
    evidence: `present (${size} bytes)`,
    detail: { path: check.path, bytes: size },
  };
}

// ---- file-absent ----------------------------------------------------------

async function runFileAbsent(check, ctx) {
  const resolved = resolveSafe(check, ctx);
  if (resolved.error) return resolved.result;
  const abs = resolved.abs;
  const present = existsSync(abs) || isSymlink(abs);
  if (present) {
    return { status: STATUS.FAIL, evidence: `forbidden artifact present: ${redact(check.path)}`, detail: { path: check.path } };
  }
  return { status: STATUS.PASS, evidence: `absent as required: ${redact(check.path)}`, detail: { path: check.path } };
}

// ---- artifact -------------------------------------------------------------

async function runArtifact(check, ctx) {
  const resolved = resolveSafe(check, ctx);
  if (resolved.error) return resolved.result;
  const abs = resolved.abs;

  if (!existsSync(abs) && !isSymlink(abs)) {
    return { status: STATUS.FAIL, evidence: `artifact missing: ${redact(check.path)}`, detail: { path: check.path } };
  }
  const symErr = checkSymlink(check, ctx, abs);
  if (symErr) return symErr;

  let st;
  try { st = statSync(abs); }
  catch (err) { return { status: STATUS.FAIL, evidence: `cannot stat: ${redact(err.message)}`, detail: { path: check.path } }; }
  if (!st.isFile()) {
    return { status: STATUS.FAIL, evidence: `artifact is not a regular file: ${redact(check.path)}`, detail: { path: check.path } };
  }
  const inspectsContent =
    typeof check.sha256 === "string" || typeof check.contains === "string" || typeof check.matches === "string";
  const outsideRootTrusted = check.allowOutsideRoot === true && ctx.trustCommands === true;
  if (inspectsContent && st.nlink > 1 && !outsideRootTrusted) {
    return {
      status: STATUS.ERROR,
      evidence: "artifact rejected: hardlinked file cannot be confined to the project root without trust",
      detail: { path: check.path, reason: "HARDLINK_UNVERIFIABLE" },
    };
  }
  const size = st.size;
  const detail = { path: check.path, bytes: size };

  if (Number.isInteger(check.minBytes) && size < check.minBytes) {
    return { status: STATUS.FAIL, evidence: `too small: ${size} < ${check.minBytes}`, detail: { ...detail, minBytes: check.minBytes } };
  }
  if (Number.isInteger(check.maxBytes) && size > check.maxBytes) {
    return { status: STATUS.FAIL, evidence: `too large: ${size} > ${check.maxBytes}`, detail: { ...detail, maxBytes: check.maxBytes } };
  }

  let buf;
  try { buf = readFileSync(abs); }
  catch (err) { return { status: STATUS.FAIL, evidence: `cannot read: ${redact(err.message)}`, detail }; }

  if (typeof check.sha256 === "string") {
    const actual = createHash("sha256").update(buf).digest("hex");
    detail.sha256 = actual;
    detail.expectedSha256 = check.sha256.toLowerCase();
    if (actual.toLowerCase() !== check.sha256.toLowerCase()) {
      return { status: STATUS.FAIL, evidence: `sha256 mismatch`, detail };
    }
  }

  const text = buf.toString("utf8");
  if (typeof check.contains === "string") {
    detail.contains = check.contains;
    if (!text.includes(check.contains)) {
      return { status: STATUS.FAIL, evidence: `content does not contain expected substring`, detail };
    }
  }
  if (typeof check.matches === "string") {
    detail.matches = check.matches;
    let re;
    try { re = new RegExp(check.matches); }
    catch (err) { return { status: STATUS.ERROR, evidence: `invalid regex: ${redact(err.message)}`, detail }; }
    if (!re.test(text)) {
      return { status: STATUS.FAIL, evidence: `content does not match regex`, detail };
    }
  }

  // The final-state integrity pass (runner.mjs) re-runs this whole check against
  // the final tree — re-resolving and re-confining the path and re-hashing the
  // bytes — so a later command cannot swap the artifact for a symlink that
  // escapes the root with equal bytes (RF-02) or restore wrong bytes (AV-11)
  // while keeping this PASS.
  return {
    status: STATUS.PASS,
    evidence: `artifact valid (${size} bytes)`,
    detail,
  };
}

// ---- git ------------------------------------------------------------------

async function runGit(check, ctx) {
  if (!(await isGitRepo(ctx.root))) {
    return { status: STATUS.UNVERIFIED, evidence: "not a git repository; cannot evaluate git check", detail: { baseline: ctx.baseline } };
  }
  if (ctx.baseline) {
    if (!(await refExists(ctx.root, ctx.baseline))) {
      return { status: STATUS.ERROR, evidence: `baseline ref does not exist: ${redactPreservingHex(ctx.baseline)}`, detail: { baseline: ctx.baseline } };
    }
  }
  const cf = await changedFiles(ctx.root, ctx.baseline);
  if (!cf.ok) {
    return { status: STATUS.ERROR, evidence: redact(cf.error), detail: { baseline: ctx.baseline } };
  }
  const changed = cf.files;
  const detail = { baseline: ctx.baseline, changedCount: changed.length };

  // forbiddenPaths: any match -> FAIL.
  const forbidden = Array.isArray(check.forbiddenPaths) ? check.forbiddenPaths : [];

  // F-20: a committed .gitignore makes a forbidden file (`.env`, `*.pem`)
  // invisible to `git status`/diff, so forbiddenPaths would never see it. When
  // forbiddenPaths is set, also test the patterns against files that are
  // PRESENT in the tree but ignored by git. A present, forbidden, ignored file
  // is a violation exactly like a tracked one. (requiredPaths/clean semantics
  // are unaffected — an ignored file is not a "change".)
  let forbiddenCandidates = changed;
  if (forbidden.length > 0) {
    const ignored = await listPresentIgnored(ctx.root);
    if (!ignored.ok) {
      return { status: STATUS.ERROR, evidence: ignored.error, detail: { ...detail } };
    }
    if (ignored.files.length > 0) {
      detail.ignoredPresentCount = ignored.files.length;
      // Union; dedupe while preserving the changed-first order for evidence.
      forbiddenCandidates = [...new Set([...changed, ...ignored.files])];
    }
  }

  const violated = [];
  for (const pattern of forbidden) {
    const hits = matchGlob(pattern, forbiddenCandidates);
    if (hits.length > 0) violated.push({ pattern, files: hits });
  }
  if (violated.length > 0) {
    detail.forbiddenViolations = violated;
    return { status: STATUS.FAIL, evidence: `forbidden paths changed: ${violated.map((v) => redact(v.pattern)).join(", ")}`, detail };
  }

  // requiredPaths: each must have at least one match, else FAIL.
  const required = Array.isArray(check.requiredPaths) ? check.requiredPaths : [];
  const missing = [];
  for (const pattern of required) {
    const hits = matchGlob(pattern, changed);
    if (hits.length === 0) missing.push(pattern);
  }
  if (missing.length > 0) {
    detail.requiredUnchanged = missing;
    return { status: STATUS.FAIL, evidence: `required paths did not change: ${missing.map(redact).join(", ")}`, detail };
  }

  // git-clean with no patterns: assert the working tree / diff is empty.
  if (check.type === "git-clean" && forbidden.length === 0 && required.length === 0) {
    if (changed.length > 0) {
      detail.changedFiles = changed.slice(0, 50);
      return { status: STATUS.FAIL, evidence: `working tree not clean: ${changed.length} changed file(s)`, detail };
    }
    // F-02/F-03/F-07: `changedFiles` reads `git status` porcelain, which a
    // clean filter, an fsmonitor hook, or an assume-unchanged / skip-worktree
    // index flag can forge to empty while tracked bytes differ from HEAD.
    // Independently verify every tracked file's worktree bytes against its HEAD
    // blob bytes (no porcelain, no filters). Any drift -> FAIL, fail-closed.
    const verified = await verifyTrackedMatchesHead(ctx.root);
    if (!verified.ok) {
      return { status: STATUS.ERROR, evidence: "could not verify tracked content against HEAD", detail };
    }
    if (!verified.matches) {
      detail.trackedDrift = verified.drift.slice(0, 50);
      return {
        status: STATUS.FAIL,
        evidence: `working tree not clean: tracked content differs from HEAD despite empty git status (${verified.drift.length} discrepancy/ies)`,
        detail,
      };
    }
    return { status: STATUS.PASS, evidence: "working tree clean", detail };
  }

  return { status: STATUS.PASS, evidence: "git constraints satisfied", detail };
}

// ---- regression (fail-before / pass-after) --------------------------------
//
// Proves a test is MEANINGFUL: the same command must FAIL at the baseline
// revision (before the change) and PASS at the current revision (after). A test
// that passes at both revisions proves nothing about the change; a test that
// fails at both is broken. This runs the baseline command in a throwaway
// detached git worktree, so the user's working tree is never mutated.
//
// Statuses:
//   PASS        fails-before AND passes-after (a real regression guard)
//   FAIL        passes-before (does not guard the change) OR fails-after
//   UNVERIFIED  no baseline available, or not a git repo
//   ERROR       could not set up the worktree / spawn the command
/**
 * Whether an assertFailPattern is TRIVIAL — i.e. a catch-all that accepts
 * arbitrary output and therefore proves nothing (F-14). Empty-matching
 * patterns are detected directly. Universal classes, grouped catch-alls and
 * catch-all alternatives must match every fixed probe; a specific literal such
 * as `^x$` does not. Non-universal consuming catch-alls such as `.` and `\w+`
 * are recognized structurally. Probes use semantic flags but never `g`/`y`
 * state, and never inspect attacker-controlled output.
 * @param {string} raw  the pattern source
 * @param {RegExp} re   the compiled pattern
 */
function isTrivialPattern(raw, re) {
  // Anchors / zero-width assertions that by themselves match everywhere.
  const stripped = raw.replace(/[\s^$]/g, "");
  if (stripped === "" || stripped === "\\b" || stripped === "\\B") return true;
  try {
    // Preserve semantic flags (notably `s`) but drop stateful `g`/`y`.
    const probe = new RegExp(re.source, re.flags.replace(/[gy]/g, ""));
    if (probe.test("")) return true;
    // A genuinely universal expression must accept every non-empty probe.
    // Requiring the whole set avoids misclassifying literals such as `^x$` or
    // `^0$`; testing `""` separately would short-circuit consuming catch-alls.
    const probes = ["x", "\n", "0", "😀", "\0"];
    if (probes.every((value) => probe.test(value))) return true;
    // Without `u`, an anchored universal character class consumes one UTF-16
    // code unit, so an astral character is two units. Probe those units too,
    // but only for sources that actually contain a complementary class pair;
    // this catches anchored/grouped forms without treating every negated
    // literal class as universal merely because it excludes the probe values.
    const hasUniversalClass = (source) => {
      for (const match of source.matchAll(/\[((?:\\.|[^\]\\])*)\]/g)) {
        const body = match[1];
        if ((body.includes("\\w") && body.includes("\\W")) ||
            (body.includes("\\d") && body.includes("\\D")) ||
            (body.includes("\\s") && body.includes("\\S"))) return true;
      }
      return false;
    };
    if (hasUniversalClass(raw)) {
      const unitProbe = new RegExp(`^(?:${re.source})$`, re.flags.replace(/[gy]/g, ""));
      const codeUnits = ["x", "\n", "0", "\uD83D", "\uDE00", "\0"];
      if (codeUnits.every((value) => unitProbe.test(value))) return true;
    }
    // Consuming catch-alls do not match the empty string, so also probe a
    // one-character input. The structural check below is essential: a literal
    // or specific pattern that happens to match "x" (e.g. `^x$`) is valid.
    const core = raw.replace(/^\^|\$$/g, "");
    const consumesAnything = /^(?:\.|\\[wWdDsS]|\[\\s\\S\]|\(\?s:\.\))(?:[*+?]|\{\d+(?:,\d*)?\})?$/.test(core);
    if (consumesAnything && (probe.test("x") || /\\[WDS]/.test(core))) return true;
  } catch { /* fall through */ }
  return false;
}

/**
 * Structural, fail-closed specificity policy for assertFailPattern. Every
 * alternative (including nested groups) must contain at least one literal
 * Unicode letter or digit OUTSIDE character classes, escapes, group syntax and
 * quantifiers. Lookarounds are rejected outright: they can assert arbitrary
 * text without identifying an assertion. Thus `^x$` is valid, while `.{2}`,
 * `[\d\D]{2}`, `(?=.)` and `^[^]$` are not. Escaped literals deliberately do
 * not count (`\x61`, `\u0061`, `\123`); authors must spell out their evidence.
 * @param {string} raw the already-compiled pattern source
 */
function isSpecificAssertionPattern(raw) {
  let i = 0;
  let unsupported = false;
  // Skip a complete escape atom, not just its backslash: otherwise the `61`
  // in `\x61` or digits in a backreference would masquerade as literals.
  const skipEscape = () => {
    const atom = raw.slice(i).match(/^\\(?:u\{[\da-fA-F]+\}|u[\da-fA-F]{4}|x[\da-fA-F]{2}|c[A-Za-z]|p\{[^}]*\}|k<[^>]*>|\d+|.)/s);
    i += atom ? atom[0].length : 1;
  };
  const skipClass = () => {
    i++; // '['
    if (raw[i] === "^") i++;
    // A ']' in the first position is a class member, including the negated
    // empty class `[^]`. It is syntax here and never counts as a literal.
    if (raw[i] === "]") i++;
    while (i < raw.length && raw[i] !== "]") {
      if (raw[i] === "\\") skipEscape();
      else i++;
    }
    if (raw[i] === "]") i++;
  };
  const parse = (stopAtClose) => {
    const branches = [];
    let hasLiteral = false;
    while (i < raw.length) {
      const c = raw[i];
      if (c === "\\") { skipEscape(); continue; }
      if (c === "[") { skipClass(); continue; }
      if (c === ")") {
        if (!stopAtClose) { unsupported = true; return branches; }
        i++;
        branches.push(hasLiteral);
        return branches;
      }
      if (c === "|") {
        branches.push(hasLiteral);
        hasLiteral = false;
        i++;
        continue;
      }
      if (c === "(") {
        i++;
        if (raw[i] === "?") {
          if (/^\?(?:[=!]|<[=!])/.test(raw.slice(i))) {
            unsupported = true; // positive/negative lookahead/lookbehind
            return branches;
          }
          if (raw[i + 1] === ":") i += 2;
          else if (raw[i + 1] === "<") {
            const named = raw.slice(i).match(/^\?<[^>]+>/);
            if (!named) { unsupported = true; return branches; }
            i += named[0].length;
          } else {
            // JavaScript inline flag groups, e.g. (?im-s:...). Unknown group
            // syntax is rejected rather than interpreted optimistically.
            const flags = raw.slice(i).match(/^\?[a-z]*(?:-[a-z]+)?:/);
            if (!flags) { unsupported = true; return branches; }
            i += flags[0].length;
          }
        }
        const nested = parse(true);
        if (unsupported) return branches;
        if (!nested.every(Boolean)) {
          unsupported = true;
          return branches;
        }
        hasLiteral = true;
        continue;
      }
      if (c === "{" && /^\{\d+(?:,\d*)?\}/.test(raw.slice(i))) {
        i += raw.slice(i).match(/^\{\d+(?:,\d*)?\}/)[0].length;
        continue;
      }
      if (/[\p{L}\p{N}]/u.test(c)) hasLiteral = true;
      i++;
    }
    branches.push(hasLiteral);
    return branches;
  };
  const branches = parse(false);
  return !unsupported && i === raw.length && branches.every(Boolean);
}

async function runRegression(check, ctx) {
  if (!ctx.trustCommands) {
    return {
      status: STATUS.UNVERIFIED,
      evidence: "regression check not executed: trust not granted (runs commands). Pass --trust-commands.",
      detail: { trusted: false },
    };
  }
  if (!Array.isArray(check.cmd) || check.cmd.length === 0) {
    return { status: STATUS.ERROR, evidence: "regression check requires cmd (an argv array)", detail: {} };
  }
  const baseline = check.baselineRef ?? ctx.baseline;
  if (!baseline) {
    return {
      status: STATUS.UNVERIFIED,
      evidence: "regression check has no baseline; pass --baseline <ref> or set baselineRef",
      detail: {},
    };
  }
  if (!(await isGitRepo(ctx.root))) {
    return { status: STATUS.UNVERIFIED, evidence: "not a git repository; cannot evaluate regression", detail: { baseline } };
  }
  if (!(await refExists(ctx.root, baseline))) {
    return { status: STATUS.ERROR, evidence: `baseline ref does not exist: ${redactPreservingHex(baseline)}`, detail: { baseline } };
  }

  const timeoutMs = check.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const expectAfter = check.expectExit ?? 0;

  // 1. Run at the baseline in a disposable detached worktree; expect failure.
  const wt = await addDetachedWorktree(ctx.root, baseline);
  if (!wt.ok) {
    return { status: STATUS.ERROR, evidence: `could not create baseline worktree: ${redact(wt.error)}`, detail: { baseline } };
  }
  let before = null;
  let missingTarget = null;
  let pathErrResult = null;
  try {
    // AV-06/AV-20 (S8): a regression proves only an exit-code transition, not
    // that a specific assertion RAN. If the test target does not exist at the
    // baseline, the baseline's nonzero exit is a missing-file / harness error,
    // not a guarding assertion — that must not count as "failed before".
    //
    // RF-03: use EXPLICIT target identities only. The reviewer names the test
    // target with `requirePath`; we do NOT infer a target from command
    // arguments. A literal argument (e.g. an environment label like
    // "production") may coincidentally match an unrelated filename in the
    // candidate tree — inferring it as a path produced a spurious
    // "missing at baseline" failure for a valid regression (F7). Only the
    // reviewer-controlled requirePath is required to exist at the baseline.
    //
    // FIND-02: confine requirePath inside the baseline worktree (lexical +
    // ancestor + leaf symlink realpath) and do not run the baseline command
    // when requirePath is rejected or missing.
    const targets = [];
    if (typeof check.requirePath === "string" && check.requirePath.length > 0) targets.push(check.requirePath);
    for (const t of targets) {
      let absTarget;
      try {
        absTarget = confinedResolve(wt.path, t, { allowOutsideRoot: false });
      } catch (err) {
        if (err instanceof PathError) {
          pathErrResult = {
            status: STATUS.ERROR,
            evidence: `regression requirePath rejected: ${redact(err.message)}`,
            detail: { baseline, requirePath: t, reason: err.code },
          };
          break;
        }
        throw err;
      }
      if (!existsSync(absTarget) && !isSymlink(absTarget)) {
        missingTarget = t;
        break;
      }
      if (isSymlink(absTarget)) {
        try {
          assertRealInsideRoot(wt.path, absTarget, { allowOutsideRoot: false });
        } catch (err) {
          if (err instanceof PathError) {
            pathErrResult = {
              status: STATUS.ERROR,
              evidence: `regression requirePath rejected: ${redact(err.message)}`,
              detail: { baseline, requirePath: t, reason: err.code },
            };
            break;
          }
          throw err;
        }
      }
    }
    if (!pathErrResult && !missingTarget) {
      before = await execArgv(check.cmd, { cwd: wt.path, timeoutMs, outputCap: OUTPUT_CAP });
    }
  } finally {
    await removeWorktree(ctx.root, wt.path);
  }
  if (pathErrResult) {
    return pathErrResult;
  }
  if (missingTarget) {
    return {
      status: STATUS.FAIL,
      evidence: `regression target "${redact(missingTarget)}" is absent at the baseline; a missing-target failure is not a guarding assertion (not a valid fail-before)`,
      detail: { baseline, missingTarget },
    };
  }
  if (before.spawnError) {
    return { status: STATUS.ERROR, evidence: `baseline command failed to start: ${redact(before.spawnError.message)}`, detail: { baseline } };
  }

  // 2. Run at the current revision (working tree); expect success.
  const after = await execArgv(check.cmd, { cwd: ctx.root, timeoutMs, outputCap: OUTPUT_CAP });
  if (after.spawnError) {
    return { status: STATUS.ERROR, evidence: `candidate command failed to start: ${redact(after.spawnError.message)}`, detail: { baseline } };
  }

  // AV-06: a regression proof needs TWO COMPLETED, DETERMINATE executions. A
  // timeout or a signal (no clean exit code) means we never observed whether
  // the intended assertion ran, so it can NEVER count as evidence either way.
  // Reject indeterminate termination FIRST — before interpreting exit codes —
  // so an interrupted process cannot masquerade as "failed before" (baseline)
  // or "passes after" (candidate, e.g. expectExit 124 matching a timeout).
  const indeterminate = (r) => r.timedOut === true || (r.signal != null) || !Number.isInteger(r.exitCode);
  if (indeterminate(before)) {
    return {
      status: STATUS.FAIL,
      evidence: `baseline did not complete (${before.timedOut ? "timed out" : before.signal ? "killed by " + before.signal : "no exit code"}); a non-completing run is not regression evidence`,
      detail: { baseline, beforeTimedOut: !!before.timedOut, beforeSignal: before.signal ?? null },
    };
  }
  if (indeterminate(after)) {
    return {
      status: STATUS.FAIL,
      evidence: `candidate did not complete (${after.timedOut ? "timed out" : after.signal ? "killed by " + after.signal : "no exit code"}); cannot prove it passes after the change`,
      detail: { baseline, afterTimedOut: !!after.timedOut, afterSignal: after.signal ?? null },
    };
  }

  const beforeExit = before.exitCode;
  const afterExit = after.exitCode;
  // SOAK-01 (expectExit inversion): a baseline exit of 0 is a conventional
  // pass regardless of expectExit. Certifying "baseline passed (exit 0) ->
  // candidate non-zero" as a regression guard is INVERTED — it proves the
  // change broke the check, not that the check guards the change. A valid
  // fail-before requires a genuinely non-zero baseline exit that is also not
  // the declared success condition.
  const failedBefore = beforeExit !== 0 && beforeExit !== expectAfter;
  const passedAfter = afterExit === expectAfter;

  // RF-03: a reproduced regression requires ASSERTION PROOF, not a bare exit
  // transition. A baseline that exits nonzero because the test MODULE failed to
  // load (MODULE_NOT_FOUND / Cannot find module / a syntax error) never ran an
  // assertion, so a later exit-0 candidate proves nothing about a specific
  // check — it only proves the load now succeeds (F8). We classify the baseline
  // failure from its output:
  //   * a reviewer-supplied, non-trivial `assertFailPattern` is the
  //     reviewer-controlled assertion signal when it matches a real stream and
  //     neither a load error nor an operational-only failure is present, OR
  //   * absent that, a positive assertion signature is required; a bare exit
  //     transition is never sufficient.
  // When the baseline failure is only a load/compile error, we DO NOT claim a
  // reproduced regression: we report FAIL and describe it strictly as an exit
  // transition without assertion proof.
  const LOAD_ERROR = /\b(?:MODULE_NOT_FOUND|ERR_MODULE_NOT_FOUND|ERR_UNKNOWN_FILE_EXTENSION|ENOENT|ModuleNotFoundError|ImportError|FileNotFoundError|SyntaxError|IndentationError)\b|Cannot find module|Cannot find package|Could not find ['"`]|can't open file|No such file or directory/;
  // FIND-01 / F-04: a POSITIVE assertion signature — output a test runner or an
  // assertion library emits when a check actually RAN and failed. This must
  // distinguish "an assertion failed" from "the process exited non-zero for
  // some OPERATIONAL reason" (a DB refused a connection, a socket error, a disk
  // or permission error, a panic, a CLI usage error, a bare process.exit(1)).
  //
  // The old signature was too broad: `Error:\s`, bare `FAIL\b`/`FAILED?\b`,
  // `panic:`, `Expected\b` matched 22 operational-error shapes that never ran
  // an assertion (F-04). We narrow to anchored, structured signatures that an
  // assertion framework emits, and we EXCLUDE them when the line is a known
  // operational-error shape (handled by OPERATIONAL_ERROR below).
  //
  // Covered frameworks: node:assert (AssertionError / ERR_ASSERTION), TAP /
  // node:test (`not ok N`, `# failed N`), pytest/unittest (`AssertionError`,
  // `assert ...`, `FAILED (failures=N)`, `=== N failed`), Jest/Mocha/Vitest
  // (`✕`/`✗` test lines, `N failing`, `expect(...).to...`), Go (`--- FAIL:`),
  // RSpec (`N examples, N failures` with failures>0 is checked separately).
  const ASSERTION_SIGNATURE = new RegExp(
    [
      "\\bAssertionError\\b",
      "\\bERR_ASSERTION\\b",
      "\\bassert(?:ion)?\\s+(?:failed|error)\\b",
      "^\\s*not ok\\b",            // TAP
      "^#\\s*(?:failed|fail)\\b",  // TAP summary
      "\\d+\\s+failing\\b",        // Mocha/Jest summary ("3 failing")
      "^\\s*FAILED\\s*\\(",        // pytest/unittest "FAILED (failures=1)"
      "={2,}\\s*\\d+\\s+failed",   // pytest "=== 1 failed ==="
      "^\\s*---\\s*FAIL:",         // Go test "--- FAIL: TestX"
      "\\bexpect(?:ed)?\\b[^\\n]*\\b(?:to\\s+(?:equal|be|contain|match|throw)|but\\s+(?:got|received))\\b", // expect(...).toEqual / expected X but got Y
      "\\bto\\s+(?:equal|be|contain|match)\\b[^\\n]*\\bbut\\b",
      "[✕✖✗]\\s",                 // Jest/Vitest failing-test glyphs
    ].join("|"),
    "im",
  );
  // Custom assertion context must come from the text that actually matched,
  // never from unused alternatives or optional parts of the pattern literal.
  const ASSERTION_CONTEXT = /assert|expect|guard|violation|invariant|mismatch|tripp|not\s+ok|FAILED\s*\(|\d+\s+failing/i;

  // Operational / infrastructure failures that are NOT assertion proof: the
  // process failed to do its JOB, it did not run and fail a check. If the
  // baseline output matches one of these AND carries no assertion signature,
  // the nonzero exit is UNVERIFIED, never a reproduced regression (F-04).
  const OPERATIONAL_ERROR = new RegExp(
    [
      "connection\\s+refused",
      "could\\s+not\\s+connect",
      "\\bECONN(?:REFUSED|RESET)\\b",
      "\\bENOTFOUND\\b|\\bgetaddrinfo\\b",
      "\\bTypeError:\\s*fetch\\s+failed\\b",
      "\\bEAGAIN\\b",
      "\\bETIMEDOUT\\b|\\btimed?\\s*out\\b",
      "\\bEACCES\\b|permission\\s+denied",
      "\\bENOSPC\\b|no\\s+space\\s+left",
      "\\bEIO\\b|\\b(?:i/o|input/output)\\s+error\\b",
      "\\bEADDRINUSE\\b|address\\s+already\\s+in\\s+use",
      "\\bpanic:",
      "\\bsegmentation\\s+fault\\b|\\bcore\\s+dumped\\b",
      "authentication\\s+failed|unauthorized|forbidden",
      "database\\s+(?:connection\\s+)?(?:refused|error|unavailable)",
      "socket\\s+(?:hang\\s*up|error|closed)",
      "worker\\s+exited\\s+unexpectedly",
    ].join("|"),
    "im",
  );
  // Evaluate the baseline's captured output WITHOUT the tool's own truncation
  // marker. The marker is appended by execArgv AFTER capture, so a pattern or
  // signature that matches "...[output truncated]..." would fabricate
  // assertion proof from harness-generated text (ai-deep-test-d NB-1).
  const stripTruncMarker = (s) =>
    typeof s === "string" && s.endsWith(TRUNC_MARKER) ? s.slice(0, -TRUNC_MARKER.length) : (s ?? "");
  const beforeStdout = stripTruncMarker(before.stdout);
  const beforeStderr = stripTruncMarker(before.stderr);
  // Test each real stream independently: joining them with a separator would
  // invent output (e.g. make `^\n$` match two silent streams, or stop `^x$`
  // from matching stdout `x`). Drop stateful flags so repeated tests are
  // deterministic.
  const matchedOutputTexts = (re) => {
    const flags = re.flags.replace(/[gy]/g, "");
    const stateless = flags === re.flags ? re : new RegExp(re.source, flags);
    const matches = [];
    for (const stream of [beforeStdout, beforeStderr]) {
      for (const match of stream.matchAll(new RegExp(stateless.source, stateless.flags + "g"))) {
        matches.push(match[0]);
      }
    }
    return matches;
  };
  const matchesBeforeOutput = (re) => matchedOutputTexts(re).length > 0;
  const hasPattern = typeof check.assertFailPattern === "string" && check.assertFailPattern.length > 0;
  const isLoadError = matchesBeforeOutput(LOAD_ERROR);
  const isOperationalError = matchesBeforeOutput(OPERATIONAL_ERROR);
  const hasAssertionSig = matchesBeforeOutput(ASSERTION_SIGNATURE);
  // Load/operational text vetoes apply ONLY without a positive assertion
  // signature. A real assertion may legitimately assert on such text (e.g.
  // MODULE_NOT_FOUND as an expected/actual value); its signature proves that
  // the veto must not hide the assertion that actually ran.
  const loadOnly = isLoadError && !hasAssertionSig;
  const operationalOnly = isOperationalError && !hasAssertionSig;
  const patternMode = hasPattern;
  let assertionRanBefore;
  if (hasPattern) {
    let re;
    try { re = new RegExp(check.assertFailPattern); }
    catch (err) { return { status: STATUS.ERROR, evidence: `invalid assertFailPattern regex: ${redact(err.message)}`, detail: { baseline } }; }
    // F-14: trivial catch-alls prove nothing, even on operational crashes or
    // empty output. Reject them as ERROR rather than certify a false PASS.
    if (isTrivialPattern(check.assertFailPattern, re)) {
      return {
        status: STATUS.ERROR,
        evidence: `assertFailPattern "${redact(check.assertFailPattern)}" is trivial (matches any or empty output) and proves nothing; supply a pattern that matches the SPECIFIC assertion-failure text`,
        detail: { baseline, assertFailPattern: check.assertFailPattern, trivialPattern: true },
      };
    }
    if (!isSpecificAssertionPattern(check.assertFailPattern)) {
      return {
        status: STATUS.ERROR,
        evidence: `assertFailPattern "${redact(check.assertFailPattern)}" is not specific; every alternative needs a literal alphanumeric character outside classes/escapes, and lookarounds are not allowed`,
        detail: { baseline, assertFailPattern: check.assertFailPattern, specificPattern: false },
      };
    }
    // Pattern mode needs POSITIVE assertion context as well as a match and the
    // absence of load-only/operational-only failures. A specific pattern that
    // merely matches arbitrary output or infrastructure text is not proof.
    const matchedTexts = matchedOutputTexts(re);
    const matchExists = matchedTexts.length > 0;
    const hasAssertionContext = hasAssertionSig || matchedTexts.some((text) => ASSERTION_CONTEXT.test(text));
    assertionRanBefore = !loadOnly && !operationalOnly && matchExists && hasAssertionContext;
  } else {
    // FIND-01 / F-04 fail-closed: with NO reviewer-controlled pattern we do NOT
    // infer "an assertion ran" from the mere ABSENCE of a load error. We
    // require a POSITIVE assertion signature in the baseline output — which
    // also means an operational failure without a signature is rejected
    // (operationalOnly implies !hasAssertionSig). A signature coexisting with
    // operational text is genuine assertion proof, not an outage.
    assertionRanBefore = !loadOnly && hasAssertionSig;
  }
  const detail = {
    baseline, beforeExit, afterExit, expectAfter,
    failedBefore, passedAfter, assertionRanBefore,
    operationalBaseline: operationalOnly,
  };

  // Pattern mode on a pure operational error: the veto fired — describe it
  // precisely rather than as a generic missing-signature failure.
  if (failedBefore && !assertionRanBefore && operationalOnly && patternMode) {
    return {
      status: STATUS.FAIL,
      evidence: "baseline failed with an operational error (connection/permission/timeout-class), not a guarding assertion; assertFailPattern matched the operational text, which is not assertion proof",
      detail,
    };
  }

  // FIND-01: no pattern, not a load error, but no assertion signature either —
  // the baseline's nonzero exit is unverified. Fail closed to UNVERIFIED rather
  // than treat the bare exit transition as a reproduced regression (PASS).
  if (failedBefore && !assertionRanBefore && !patternMode && !isLoadError) {
    return {
      status: STATUS.UNVERIFIED,
      evidence: `baseline exited non-zero without assertion proof: no assertFailPattern was supplied and the output carries no recognised assertion-failure signature, so an assertion may or may not have run. Supply assertFailPattern (a regex matching the baseline's assertion-failure output) to verify this regression.`,
      detail,
    };
  }
  if (failedBefore && !assertionRanBefore) {
    return {
      status: STATUS.FAIL,
      evidence: `exit transition without assertion proof: the baseline failed because the test did not load/run (not a guarding assertion), so this is not a reproduced regression`,
      detail,
    };
  }
  if (failedBefore && passedAfter) {
    return { status: STATUS.PASS, evidence: `regression guard: failed before (exit ${beforeExit}, assertion ran) and passes after (exit ${afterExit})`, detail };
  }
  if (!failedBefore) {
    return { status: STATUS.FAIL, evidence: `not a regression guard: command already passed at baseline (exit ${beforeExit}); it does not prove the change`, detail };
  }
  return { status: STATUS.FAIL, evidence: `command does not pass after the change (exit ${afterExit} != ${expectAfter})`, detail };
}

// ---- dependency -----------------------------------------------------------

async function runDependency(check, ctx) {
  if (!ctx.trustCommands) {
    // Probing PATH spawns `which`/`where`; gate it behind trust like command.
    return {
      status: STATUS.UNVERIFIED,
      evidence: "dependency probe not executed: trust not granted (spawns which/where). Pass --trust-commands.",
      detail: { name: check.name, trusted: false },
    };
  }
  const found = await onPath(check.name);
  if (found) {
    return { status: STATUS.PASS, evidence: `executable on PATH: ${redact(check.name)}`, detail: { name: check.name, found: true } };
  }
  // Missing dependency: FAIL when required, UNVERIFIED when optional probe fails.
  const required = check.required !== false;
  return {
    status: required ? STATUS.FAIL : STATUS.UNVERIFIED,
    evidence: `executable not found on PATH: ${redact(check.name)}`,
    detail: { name: check.name, found: false },
  };
}

// ---- helpers --------------------------------------------------------------

function resolveSafe(check, ctx) {
  try {
    // confinedResolve resolves the real path of the nearest existing ancestor,
    // so a symlinked PARENT directory is caught even when the leaf is absent
    // (AV-07). Applies to file-exists, file-absent and artifact alike.
    // allowOutsideRoot is honored only under command trust (overnight-test-e
    // B0): without trust it is ignored, so an untrusted config can never probe
    // outside the project root even if a caller skips the runner-level reject.
    const abs = confinedResolve(ctx.root, check.path, {
      allowOutsideRoot: check.allowOutsideRoot === true && ctx.trustCommands === true,
    });
    return { abs, error: false };
  } catch (err) {
    if (err instanceof PathError) {
      return {
        error: true,
        result: { status: STATUS.ERROR, evidence: `path rejected: ${redact(err.message)}`, detail: { path: check.path, reason: err.code } },
      };
    }
    throw err;
  }
}

function checkSymlink(check, ctx, abs) {
  if (!isSymlink(abs)) return null;
  try {
    // Same trust gate as resolveSafe: outside-root symlink targets require
    // command trust (overnight-test-e B0).
    assertRealInsideRoot(ctx.root, abs, {
      allowOutsideRoot: check.allowOutsideRoot === true && ctx.trustCommands === true,
    });
    return null;
  } catch (err) {
    if (err instanceof PathError) {
      return { status: STATUS.ERROR, evidence: `symlink rejected: ${redact(err.message)}`, detail: { path: check.path, reason: err.code } };
    }
    throw err;
  }
}
