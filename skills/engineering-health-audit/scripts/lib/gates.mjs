// Quality gates and transparent scoring. Statuses are exactly four values:
// PASS, FAIL, NOT APPLICABLE, NOT VERIFIED. An unavailable check is never a PASS.
import { runStep } from './tools.mjs';

export const GATE_STATUS = ['PASS', 'FAIL', 'NOT APPLICABLE', 'NOT VERIFIED'];

export const DEFAULT_GATES = [
  { id: 'secrets', title: 'No exposed credentials in the working tree', blocking: true, kind: 'findings',
    // Only confirmed credentials block; suspected matches stay visible in the report
    // and need a human decision (documented in references/scoring.md).
    match: (f) => f.category === 'security' && /^builtin\.secret|^gitleaks\./.test(f.rule)
      && f.severity !== 'info' && f.confidence !== 'suspected' },
  { id: 'critical', title: 'No unresolved critical finding', blocking: true, kind: 'findings',
    match: (f) => f.severity === 'critical' && f.confidence === 'confirmed' },
  { id: 'stability', title: 'No unresolved high-severity stability finding', blocking: true, kind: 'findings',
    match: (f) => f.category === 'stability' && ['critical', 'high'].includes(f.severity) },
  { id: 'dependencies', title: 'No known high/critical dependency vulnerability', blocking: true, kind: 'scanner', scanner: 'osv' },
  { id: 'build', title: 'Production build succeeds', blocking: true, kind: 'command', command: 'build' },
  { id: 'typecheck', title: 'Type checking passes', blocking: true, kind: 'command', command: 'typecheck' },
  { id: 'tests', title: 'Mandatory tests pass', blocking: true, kind: 'command', command: 'test' },
  { id: 'lint', title: 'Lint passes', blocking: false, kind: 'command', command: 'lint' },
  { id: 'licenses', title: 'Licence obligations reviewed', blocking: false, kind: 'licenses' },
];

const FAILING = new Set(['critical', 'high']);

export function evaluateGates({ findings, scannerResults = {}, commands = {}, inventory = null, signals = {} }) {
  const open = findings.filter((f) => !['fixed', 'false-positive', 'accepted'].includes(f.status));
  const results = [];

  for (const gate of DEFAULT_GATES) {
    const base = { id: gate.id, title: gate.title, blocking: gate.blocking, evidence: '' };

    if (gate.kind === 'findings') {
      if (gate.id === 'secrets' && scannerResults.gitleaks?.status === 'NOT VERIFIED') {
        // built-in detection still ran, so the gate is evaluated but its confidence is limited
        const hits = open.filter(gate.match);
        results.push({ ...base, status: hits.length ? 'FAIL' : 'PASS',
          evidence: `${hits.length} secret finding(s); gitleaks unavailable (${scannerResults.gitleaks.reason ?? 'n/a'})` });
        continue;
      }
      const hits = open.filter(gate.match);
      results.push({ ...base, status: hits.length ? 'FAIL' : 'PASS', evidence: `${hits.length} matching finding(s)` });
      continue;
    }

    if (gate.kind === 'scanner') {
      const res = scannerResults[gate.scanner];
      if (!res) { results.push({ ...base, status: 'NOT VERIFIED', evidence: `${gate.scanner} was not executed` }); continue; }
      if (res.status === 'NOT VERIFIED') { results.push({ ...base, status: 'NOT VERIFIED', evidence: res.reason ?? 'scanner unavailable' }); continue; }
      if (res.status === 'NOT APPLICABLE') { results.push({ ...base, status: 'NOT APPLICABLE', evidence: res.reason ?? 'not applicable' }); continue; }
      const hits = (res.findings ?? []).filter((f) => FAILING.has(f.severity));
      results.push({ ...base, status: hits.length ? 'FAIL' : 'PASS', evidence: `${hits.length} high/critical advisory record(s)` });
      continue;
    }

    if (gate.kind === 'command') {
      const argv = commands[gate.command];
      if (!argv) { results.push({ ...base, status: 'NOT APPLICABLE', evidence: `no ${gate.command} command detected` }); continue; }
      const step = signals[gate.command];
      if (!step) { results.push({ ...base, status: 'NOT VERIFIED', evidence: `${gate.command} was not executed` }); continue; }
      results.push({ ...base, status: step.status, evidence: `${argv.join(' ')}${step.reason ? ` — ${step.reason}` : ''}` });
      continue;
    }

    if (gate.kind === 'licenses') {
      if (!inventory) { results.push({ ...base, status: 'NOT VERIFIED', evidence: 'no SBOM inventory (syft unavailable)' }); continue; }
      if (!inventory.components) { results.push({ ...base, status: 'NOT APPLICABLE', evidence: 'no resolvable components in this tree (no lockfile/installed dependencies)' }); continue; }
      const copyleft = open.filter((f) => f.rule === 'supply-chain.copyleft-license');
      results.push({ ...base, status: copyleft.length ? 'FAIL' : 'PASS',
        evidence: `${inventory.components} components, ${copyleft.length} copyleft licence(s) found` });
      continue;
    }
  }

  const blockingFailures = results.filter((r) => r.blocking && r.status === 'FAIL');
  const blockingUnverified = results.filter((r) => r.blocking && r.status === 'NOT VERIFIED');
  results.push({
    id: 'release-ready', title: 'Release readiness', blocking: true,
    status: blockingFailures.length ? 'FAIL' : blockingUnverified.length ? 'NOT VERIFIED' : 'PASS',
    evidence: blockingFailures.length
      ? `blocking: ${blockingFailures.map((r) => r.id).join(', ')}`
      : blockingUnverified.length
        ? `unverified blocking gates: ${blockingUnverified.map((r) => r.id).join(', ')}`
        : 'all blocking gates passed',
  });
  return results;
}

const WEIGHT = { critical: 25, high: 10, medium: 3, low: 1, info: 0 };

/** Score a dimension from its findings. Returns null when nothing was measured. */
export function scoreDimension(findings, category, measured) {
  const relevant = findings.filter((f) => f.category === category
    && !['fixed', 'false-positive', 'accepted'].includes(f.status));
  if (!measured && relevant.length === 0) return null;
  let penalty = 0;
  for (const f of relevant) {
    const w = WEIGHT[f.severity] ?? 1;
    penalty += f.confidence === 'confirmed' ? w : w / 2;
  }
  return Math.max(0, Math.round(100 - penalty));
}

/**
 * Aggregate grade. Deliberately conservative: a confirmed critical caps the
 * overall score, so no average can hide it.
 */
export function overallScore(dimensions, findings) {
  const values = Object.entries(dimensions).filter(([, v]) => typeof v === 'number');
  if (!values.length) return { score: null, capped: false, reason: 'no measurable evidence' };
  const avg = values.reduce((s, [, v]) => s + v, 0) / values.length;
  const criticalOpen = findings.filter((f) => f.severity === 'critical' && f.confidence === 'confirmed'
    && !['fixed', 'false-positive', 'accepted'].includes(f.status));
  const capped = criticalOpen.length > 0;
  return {
    score: capped ? Math.min(Math.round(avg), 40) : Math.round(avg),
    raw: Math.round(avg),
    capped,
    reason: capped ? `${criticalOpen.length} confirmed critical finding(s) cap the score at 40` : 'weighted dimension average',
  };
}

export function gradeFor(score) {
  if (score === null) return 'not measured';
  if (score >= 90) return 'A — healthy';
  if (score >= 75) return 'B — acceptable';
  if (score >= 60) return 'C — needs work';
  if (score >= 40) return 'D — at risk';
  return 'E — critical';
}
