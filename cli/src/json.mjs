// SPDX-License-Identifier: MIT
// json.mjs — build the stable machine-readable JSON contract.
//
// Key order is fixed and deterministic. No timestamps appear inside
// checks[].detail. The whole object is deep-redacted as a final safety net.
// See cli/docs/json-schema.md for the contract.

import { redactDeep } from "./redact.mjs";

export const SCHEMA_VERSION = "1";
export const TOOL_NAME = "agent-verify";

/**
 * Assemble the JSON contract object in stable key order.
 *
 * @param {Object} args
 * @param {string} args.version       tool version (from package.json)
 * @param {"PASS"|"FAIL"|"ERROR"} args.overall
 * @param {string|null} args.baseline
 * @param {string} args.startedAt     ISO
 * @param {number} args.durationMs
 * @param {Object} args.summary       from status.summarize
 * @param {Array<object>} args.checks  result records
 * @returns {object}
 */
export function buildJson(args) {
  const checks = args.checks.map((c) => ({
    id: c.id,
    type: c.type,
    title: c.title,
    required: c.required,
    status: c.status,
    exitCode: c.exitCode ?? null,
    durationMs: c.durationMs,
    evidence: c.evidence,
    detail: c.detail ?? {},
  }));

  const obj = {
    schemaVersion: SCHEMA_VERSION,
    tool: TOOL_NAME,
    version: args.version,
    overall: args.overall,
    revision: args.revision ?? null,
    treeClean: args.treeClean ?? null,
    baseline: args.baseline ?? null,
    startedAt: args.startedAt,
    durationMs: args.durationMs,
    summary: {
      pass: args.summary.pass,
      fail: args.summary.fail,
      error: args.summary.error,
      skipped: args.summary.skipped,
      unverified: args.summary.unverified,
      requiredTotal: args.summary.requiredTotal,
    },
    checks,
    remediation: Array.isArray(args.remediation) ? args.remediation.map((r) => ({
      id: r.id,
      type: r.type,
      required: r.required,
      status: r.status,
      problem: r.problem,
      suggestion: r.suggestion,
    })) : [],
  };
  // Final defence-in-depth: redact the whole structure. Numbers/booleans pass
  // through unchanged; only strings are scrubbed.
  return redactDeep(obj);
}

/**
 * Serialise the contract as a stable 2-space JSON string.
 * @param {object} obj
 */
export function stringifyJson(obj) {
  return JSON.stringify(obj, null, 2);
}
