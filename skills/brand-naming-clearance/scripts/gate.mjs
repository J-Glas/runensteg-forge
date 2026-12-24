import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';

const requiredChecks = {
  'closed-beta': ['thirdPartyRights', 'testerFacingSurfaces', 'evidenceIntegrity'],
  'public-commercial': ['domain', 'trademarkConflicts', 'softwareConflicts', 'distinctiveness',
    'thirdPartyRights', 'linguisticRisk', 'researchCompleteness', 'evidenceIntegrity'],
};

const unverified = (evidence) => ({ status: 'NOT VERIFIED', evidence });

export function clearanceVerdict({ scope, candidate, evidencePath, now = Date.now() }) {
  if (scope === 'internal-working') return { status: 'NOT APPLICABLE', evidence: 'internal working identity only' };
  if (!Object.hasOwn(requiredChecks, scope)) return unverified('brand activation scope is unknown');
  if (!candidate || typeof candidate !== 'string' || typeof evidencePath !== 'string') {
    return unverified(`${scope}: reviewed name and private clearance decision required`);
  }

  let decision;
  try {
    decision = JSON.parse(readFileSync(evidencePath, 'utf8'));
  } catch {
    return unverified('private clearance decision missing or unreadable');
  }
  if (decision?.candidate !== candidate || decision?.scope !== scope) {
    return unverified('decision does not cover this name and activation scope');
  }
  const checks = requiredChecks[scope].map((id) => decision.checks?.[id]);
  if (checks.some((check) => check?.status === 'FAIL') || ['HIGH', 'MEDIUM'].includes(decision.legalRisk)) {
    return { status: 'FAIL', evidence: 'unresolved rights or failed clearance check' };
  }
  if (!checks.every((check) => check?.status === 'PASS' && typeof check.evidenceRef === 'string' && check.evidenceRef.trim())) {
    return unverified('one or more mandatory checks lack a passing decision and evidence reference');
  }
  if (decision.ownerApproved !== true || decision.legalRisk !== 'LOW_PRELIMINARY') {
    return unverified('scoped owner approval or preliminary low-risk decision is missing');
  }
  const reviewedAt = Date.parse(decision.reviewedAt);
  const validUntil = Date.parse(decision.validUntil);
  if (!(reviewedAt <= now && now < validUntil)) return unverified('review dates missing, future-dated or stale');
  try {
    if (typeof decision.reportFile !== 'string' || isAbsolute(decision.reportFile)) return unverified('relative report file required');
    const report = readFileSync(resolve(dirname(evidencePath), decision.reportFile));
    if (!report.length || createHash('sha256').update(report).digest('hex') !== decision.reportSha256) {
      return unverified('clearance evidence differs from the reviewed report');
    }
    const contents = report.toString('utf8');
    if (!checks.every((check) => contents.includes(check.evidenceRef))) {
      return unverified('a referenced record could not be located in the reviewed report');
    }
  } catch {
    return unverified('reviewed evidence report unavailable');
  }
  return { status: 'PASS', evidence: `${scope}: reviewed evidence digest verified; valid until ${decision.validUntil}` };
}
