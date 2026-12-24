// SPDX-License-Identifier: MIT
// policy.mjs — externally-controlled acceptance policy.
//
// The threat: the agent being evaluated also controls the repo, so it could
// weaken its own acceptance criteria — delete a required check, flip
// required->optional, or swap the whole verification.json. An external policy
// file (kept OUTSIDE the repo, under the reviewer's control) pins what the
// config must be:
//   - configSha256: the exact sha256 the repo's verification.json must have.
//   - requiredCheckIds: the set of check ids that MUST exist and be required.
//   - trustCommands: an out-of-band grant to run command/dependency checks.
//
// Any divergence is reported as a policy violation, which the run turns into an
// overall FAIL with a clear "acceptance policy was modified" finding. This
// cannot be overridden by the repo config.

import { readFileSync, existsSync } from "node:fs";
import { redact } from "./redact.mjs";

export class PolicyError extends Error {
  constructor(message) {
    super(message);
    this.name = "PolicyError";
  }
}

/**
 * Load and validate a policy file.
 * @param {string} absPath
 * @returns {{configSha256?:string, requiredCheckIds?:string[], trustCommands?:boolean}}
 */
export function loadPolicy(absPath) {
  if (!existsSync(absPath)) {
    throw new PolicyError(`policy file not found: ${absPath}`);
  }
  let policy;
  try {
    policy = JSON.parse(readFileSync(absPath, "utf8"));
  } catch {
    // Same file-content leak class as loadConfig: the V8 JSON.parse error text
    // carries a snippet of the raw input, which the fatal channel would emit
    // verbatim. Keep the raw parse error out of evidence (overnight-test-e B1).
    throw new PolicyError("policy file is not valid JSON");
  }
  if (policy === null || typeof policy !== "object" || Array.isArray(policy)) {
    throw new PolicyError("policy root must be a JSON object");
  }
  // AV-10: reject unknown keys. A mistyped pin (e.g. "configSha" or
  // "requiredChecks") must not be silently ignored and reported as matched —
  // an ineffective policy is worse than none because it looks enforced.
  const KNOWN = new Set(["configSha256", "requiredCheckIds", "trustCommands"]);
  const unknown = Object.keys(policy).filter((k) => !KNOWN.has(k));
  if (unknown.length > 0) {
    throw new PolicyError(`policy has unknown key(s): ${unknown.join(", ")}. Known keys: ${[...KNOWN].join(", ")}`);
  }
  // A policy that pins nothing enforces nothing — refuse it rather than
  // silently passing. A present-but-EMPTY requiredCheckIds is not a real
  // constraint either (AV-10 S5), so it only counts when non-empty.
  const hasSha = "configSha256" in policy;
  const hasIds = Array.isArray(policy.requiredCheckIds) && policy.requiredCheckIds.length > 0;
  if (!hasSha && !hasIds) {
    throw new PolicyError("policy is ineffective: set configSha256 and/or a non-empty requiredCheckIds");
  }
  if ("configSha256" in policy && (typeof policy.configSha256 !== "string" || !/^[0-9a-fA-F]{64}$/.test(policy.configSha256))) {
    throw new PolicyError("policy.configSha256 must be a 64-char hex string");
  }
  if ("requiredCheckIds" in policy &&
      (!Array.isArray(policy.requiredCheckIds) || !policy.requiredCheckIds.every((x) => typeof x === "string"))) {
    throw new PolicyError("policy.requiredCheckIds must be an array of strings");
  }
  if ("trustCommands" in policy && typeof policy.trustCommands !== "boolean") {
    throw new PolicyError("policy.trustCommands must be a boolean");
  }
  return policy;
}

/**
 * Evaluate the repo config against the policy.
 *
 * @param {{configSha256?:string, requiredCheckIds?:string[]}} policy
 * @param {{sha256:string, config:object}} loaded  from loadConfig
 * @returns {{ok:boolean, violations:string[]}}
 */
export function enforcePolicy(policy, loaded) {
  const violations = [];

  if (policy.configSha256 && policy.configSha256.toLowerCase() !== loaded.sha256.toLowerCase()) {
    violations.push(
      `acceptance policy was modified: config sha256 ${loaded.sha256} does not match pinned ${policy.configSha256}`
    );
  }

  if (Array.isArray(policy.requiredCheckIds)) {
    const byId = new Map();
    for (const c of loaded.config.checks) byId.set(c.id, c);
    for (const needId of policy.requiredCheckIds) {
      const c = byId.get(needId);
      // The interpolated id is untrusted text; redact it at construction so the
      // composed violation sentence can be emitted verbatim downstream.
      const safeId = redact(needId);
      if (!c) {
        violations.push(`acceptance policy was modified: required check "${safeId}" was removed from the config`);
      } else if (c.required === false) {
        violations.push(`acceptance policy was modified: required check "${safeId}" was downgraded to optional`);
      }
    }
  }

  return { ok: violations.length === 0, violations };
}
