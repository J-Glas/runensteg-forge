// SPDX-License-Identifier: MIT
// remediation.mjs — derive a structured, machine-readable remediation packet
// from the check results. This is the actionable half of a report: for every
// check that did not PASS, a stable record another tool (or an agent) can read
// to know exactly what to fix, without parsing human prose.
//
// It is derived purely from the already-computed results, so it inherits their
// redaction; it introduces no new data.

import { STATUS } from "./status.mjs";

/**
 * A short, type-aware suggestion for a non-passing check. Intentionally generic
 * and deterministic — it never invents specifics beyond the check's own fields.
 * @param {object} c  a result record
 * @returns {string}
 */
function suggest(c) {
  switch (c.status) {
    case STATUS.UNVERIFIED: {
      // AV-22: derive the advice from the actual reason (the evidence), never a
      // blanket "grant trust again" that may be wrong (e.g. a missing baseline
      // when trust was already granted).
      const ev = String(c.problem || c.evidence || "");
      if (/baseline/i.test(ev)) return "provide a reachable baseline (--baseline <ref> or a valid baselineRef)";
      if (/trust not granted/i.test(ev)) return "grant trust (--trust-commands or policy.trustCommands) so this required check can execute";
      if (/not a git repo/i.test(ev)) return "run inside a git repository, or remove the git-dependent check";
      return "supply what this check needs so it can be evaluated; an unevaluated required check cannot pass";
    }
    case STATUS.ERROR:
      return "fix the check configuration or environment so the harness can evaluate it";
    case STATUS.SKIPPED:
      return "this required check was skipped; it must run to pass";
    case STATUS.FAIL:
      switch (c.type) {
        case "command": return "make the command meet its expected exit code";
        case "file-exists": return "produce the required file/artifact";
        case "file-absent": return "remove the forbidden file";
        case "artifact": return "make the artifact meet the expected size/hash/content";
        case "git-clean":
        case "git-changed": return "adjust the change set so forbidden paths are untouched and required paths change";
        case "regression": return "ensure the test fails at the baseline and passes at the current revision";
        case "policy": return "restore the acceptance configuration to match the external policy (do not weaken criteria)";
        default: return "address the failing condition";
      }
    default:
      return "";
  }
}

/**
 * Build the remediation packet: one entry per non-PASS check, required first.
 * @param {Array<object>} checks  result records
 * @returns {Array<{id:string,type:string,required:boolean,status:string,problem:string,suggestion:string}>}
 */
export function buildRemediation(checks) {
  const items = checks
    .filter((c) => c.status !== STATUS.PASS)
    .map((c) => ({
      id: c.id,
      type: c.type,
      required: c.required,
      status: c.status,
      problem: c.evidence || "",
      suggestion: suggest(c),
    }));
  // Deterministic order: required before optional, then by original sequence.
  items.sort((a, b) => (a.required === b.required ? 0 : a.required ? -1 : 1));
  return items;
}
