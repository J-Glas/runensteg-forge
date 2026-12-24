// SPDX-License-Identifier: MIT
// report.mjs — human-readable report. All strings are already redacted by the
// check runner; this only formats them.

import { STATUS, OVERALL } from "./status.mjs";
import { redact } from "./redact.mjs";

// AV-12: a check title/id is UNTRUSTED repo text. Rendered verbatim it can
// inject control characters that forge an extra "OVERALL" line, or leak a
// canary on the human channel that the JSON masked. Collapse all control
// characters (newlines, CR, tabs, escapes) to a space on every field, and
// redact secret shapes on untrusted fields, before anything reaches a line.
function stripCtrl(s) {
  if (typeof s !== "string") return "";
  // F-18: strip C0/C1 control chars AND the Unicode separators/formatters that
  // a terminal renders as a line break or that reorder text — U+2028 LINE
  // SEPARATOR and U+2029 PARAGRAPH SEPARATOR forge a fake "OVERALL: PASS" line;
  // U+202A..U+202E / U+2066..U+2069 (bidi overrides/isolates) and the zero-width
  // U+200B..U+200D / U+FEFF can reorder or hide text. Collapse them all to a
  // space so an untrusted check id/title cannot forge a report line.
  return s.replace(
    /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069\u200b-\u200d\ufeff]+/g,
    " ",
  );
}

// Untrusted config text (check id/title, baseline): strip control chars AND
// redact secret shapes.
function clean(s) {
  return redact(stripCtrl(s));
}

// Verifier-composed prose (evidence): its untrusted fragments were already
// redacted at construction, so the sentence is emitted verbatim — only control
// chars are stripped. Re-redacting the composed sentence corrupted tool output
// such as "exit 0 == expected 0" (ai-deep-test-d over-redaction).
function cleanEvidence(s) {
  return stripCtrl(s);
}

const GLYPH = {
  [STATUS.PASS]: "PASS",
  [STATUS.FAIL]: "FAIL",
  [STATUS.ERROR]: "ERR ",
  [STATUS.SKIPPED]: "SKIP",
  [STATUS.UNVERIFIED]: "UNVR",
};

/**
 * Render a full human-readable report.
 * @param {Object} result  { version, overall, baseline, durationMs, summary, checks }
 * @returns {string}
 */
export function renderReport(result) {
  const lines = [];
  lines.push(`agent-verify ${clean(result.version)}`);
  lines.push(`baseline: ${result.baseline ? clean(result.baseline) : "(none)"}`);
  lines.push("");
  for (const c of result.checks) {
    const req = c.required ? "required" : "optional";
    lines.push(`[${GLYPH[c.status] ?? "????"}] ${clean(c.id)} (${clean(c.type)}, ${req})`);
    lines.push(`       ${clean(c.title)}`);
    if (c.evidence) lines.push(`       -> ${cleanEvidence(c.evidence)}`);
  }
  lines.push("");
  const s = result.summary;
  lines.push(
    `summary: ${s.pass} pass, ${s.fail} fail, ${s.error} error, ` +
    `${s.skipped} skipped, ${s.unverified} unverified (${s.requiredTotal} required)`
  );
  lines.push(`duration: ${result.durationMs}ms`);
  lines.push("");
  lines.push(`OVERALL: ${result.overall}${explain(result.overall)}`);
  return lines.join("\n");
}

function explain(overall) {
  if (overall === OVERALL.PASS) return "  (all required checks passed)";
  if (overall === OVERALL.ERROR) return "  (a check or the config could not be evaluated)";
  return "  (a required check did not pass)";
}
