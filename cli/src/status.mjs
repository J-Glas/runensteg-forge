// SPDX-License-Identifier: MIT
// status.mjs — the five-status model and the overall-status rule.
//
// Per-check status is one of PASS, FAIL, ERROR, SKIPPED, UNVERIFIED.
// Overall status is one of PASS, FAIL, ERROR.
//
// CRITICAL RULE (enforced in computeOverall): a missing, skipped, or
// unexecuted REQUIRED check must NEVER yield overall PASS. Overall is PASS only
// when every required check is PASS. UNVERIFIED and SKIPPED on a required check
// force FAIL. Optional checks that are SKIPPED/UNVERIFIED do not block PASS.

export const STATUS = Object.freeze({
  PASS: "PASS",
  FAIL: "FAIL",
  ERROR: "ERROR",
  SKIPPED: "SKIPPED",
  UNVERIFIED: "UNVERIFIED",
});

export const OVERALL = Object.freeze({
  PASS: "PASS",
  FAIL: "FAIL",
  ERROR: "ERROR",
});

/**
 * Summarise a list of check results into counts.
 * @param {Array<{status:string, required:boolean}>} checks
 */
export function summarize(checks) {
  const summary = {
    pass: 0,
    fail: 0,
    error: 0,
    skipped: 0,
    unverified: 0,
    requiredTotal: 0,
  };
  for (const c of checks) {
    switch (c.status) {
      case STATUS.PASS: summary.pass++; break;
      case STATUS.FAIL: summary.fail++; break;
      case STATUS.ERROR: summary.error++; break;
      case STATUS.SKIPPED: summary.skipped++; break;
      case STATUS.UNVERIFIED: summary.unverified++; break;
    }
    if (c.required) summary.requiredTotal++;
  }
  return summary;
}

/**
 * Compute overall status from per-check results.
 *
 * Precedence:
 *  - any ERROR (required or not) -> overall ERROR (the harness/config broke).
 *  - else any required check not PASS -> overall FAIL.
 *  - else PASS.
 *
 * A required check that is FAIL, UNVERIFIED, or SKIPPED all force overall FAIL.
 * @param {Array<{status:string, required:boolean}>} checks
 * @returns {"PASS"|"FAIL"|"ERROR"}
 */
export function computeOverall(checks) {
  if (checks.some((c) => c.status === STATUS.ERROR)) return OVERALL.ERROR;
  for (const c of checks) {
    if (!c.required) continue;
    if (c.status !== STATUS.PASS) return OVERALL.FAIL;
  }
  return OVERALL.PASS;
}

/**
 * Map an overall status to a process exit code.
 * 0 PASS, 1 FAIL, 2 ERROR.
 * @param {"PASS"|"FAIL"|"ERROR"} overall
 */
export function exitCodeFor(overall) {
  if (overall === OVERALL.PASS) return 0;
  if (overall === OVERALL.ERROR) return 2;
  return 1;
}
