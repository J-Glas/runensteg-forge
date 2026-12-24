import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { clearanceVerdict } from '../scripts/gate.mjs';
import { evaluateGates } from '../../production-readiness-council/scripts/lib/store.mjs';

test('scoped clearance decisions fail closed through the PRC entry point', (t) => {
  const projectDir = mkdtempSync(join(tmpdir(), 'brand-gate-'));
  t.after(() => rmSync(projectDir, { recursive: true, force: true }));
  const evidencePath = join(projectDir, 'decision.json');
  const gate = (scope) => evaluateGates({ findings: [], projectDir, brand: { scope, candidate: 'Test', evidencePath } })
    .find((row) => row.id === 'BRAND_AND_TRADEMARK_CLEARANCE').status;
  assert.equal(gate('internal-working'), 'NOT APPLICABLE');
  assert.equal(gate('public-commercial'), 'NOT VERIFIED');
  assert.equal(gate('closed-beta'), 'NOT VERIFIED');

  const checks = {};
  for (const id of ['domain', 'trademarkConflicts', 'softwareConflicts', 'distinctiveness', 'thirdPartyRights',
    'linguisticRisk', 'researchCompleteness', 'evidenceIntegrity']) checks[id] = { status: 'PASS', evidenceRef: id };
  const report = [...Object.keys(checks), 'test release'].join('\n');
  writeFileSync(join(projectDir, 'evidence.md'), report);
  const now = Date.now();
  const decision = {
    scope: 'public-commercial', candidate: 'Test', checks, ownerApproved: true, legalRisk: 'LOW_PRELIMINARY',
    reviewedAt: new Date(now - 60_000).toISOString(), validUntil: new Date(now + 60_000).toISOString(),
    reportFile: 'evidence.md', reportSha256: createHash('sha256').update(report).digest('hex'),
  };
  const save = () => writeFileSync(evidencePath, JSON.stringify(decision));
  save();
  assert.equal(gate('public-commercial'), 'PASS');
  assert.equal(gate('closed-beta'), 'NOT VERIFIED');
  assert.equal(clearanceVerdict({ scope: decision.scope, candidate: 'Other', evidencePath }).status, 'NOT VERIFIED');
  assert.equal(clearanceVerdict({ scope: decision.scope, candidate: 'Test', evidencePath, now: now + 61_000 }).status, 'NOT VERIFIED');
  decision.checks.domain.status = 'FAIL';
  save();
  assert.equal(gate('public-commercial'), 'FAIL');
  decision.checks.domain.status = 'BLOCKED';
  save();
  assert.equal(gate('public-commercial'), 'NOT VERIFIED');
  decision.scope = 'closed-beta';
  decision.checks = { thirdPartyRights: checks.thirdPartyRights, testerFacingSurfaces: checks.domain, evidenceIntegrity: checks.evidenceIntegrity };
  decision.checks.testerFacingSurfaces = { status: 'PASS', evidenceRef: 'test release' };
  save();
  assert.equal(gate('closed-beta'), 'PASS');
  assert.equal(gate('public-commercial'), 'NOT VERIFIED');
  writeFileSync(join(projectDir, 'evidence.md'), 'changed');
  assert.equal(gate('closed-beta'), 'NOT VERIFIED');
});
