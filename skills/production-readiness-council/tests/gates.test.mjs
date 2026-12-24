#!/usr/bin/env node
// Focused acceptance tests for the two permanent IP/licensing gates.
//
// The fixtures are built in a temp directory rather than added to tests/fixtures, because these
// gates need a full miniature repository (git repo, manifests, assets, inventory) and the shared
// fixtures exist to exercise the other rules.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const SKILL = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const HOME = mkdtempSync(join(tmpdir(), 'prc-gates-home-'));
const NO_HOOKS = mkdtempSync(join(tmpdir(), 'prc-gates-no-hooks-'));
const ENV = { ...process.env, AGENTS_HOME: HOME };
delete ENV.PRC_INVOKED;

let pass = 0;
let fail = 0;
const ok = (m) => { console.log(`PASS  ${m}`); pass++; };
const bad = (m, extra = '') => { console.log(`FAIL  ${m}${extra ? `  (${extra})` : ''}`); fail++; };
const check = (cond, m, extra) => (cond ? ok(m) : bad(m, extra));

const git = (args, cwd) => spawnSync('git', args, { cwd, encoding: 'utf8' });
const sha = (buf) => createHash('sha256').update(buf).digest('hex');

function write(dir, rel, content) {
  const abs = join(dir, rel);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content);
}

/**
 * A miniature proprietary repository: proprietary LICENSE, UNLICENSED manifests, notices, SBOM,
 * licensing history, a declared proprietary model, and two image assets with an inventory.
 */
function makeProprietaryRepo() {
  const dir = join(mkdtempSync(join(tmpdir(), 'prc-gate-repo-')), 'app');
  write(dir, 'package.json', JSON.stringify({ name: 'app', version: '1.0.0', license: 'UNLICENSED', private: true, engines: { node: '>=22' } }, null, 2));
  write(dir, 'packages/desktop/package.json', JSON.stringify({ name: 'desktop', version: '1.0.0', license: 'UNLICENSED' }, null, 2));
  write(dir, 'README.md', '# App\n');
  write(dir, 'CHANGELOG.md', '# Changelog\n');
  write(dir, 'SECURITY.md', '# Security\n');
  write(dir, 'LICENSE', 'SPDX-License-Identifier: LicenseRef-Proprietary\nCopyright (c) 2026 Example. All rights reserved.\nThis is proprietary software. No open-source licence is granted.\n');
  write(dir, 'THIRD-PARTY-NOTICES.md', '| Package | Licence |\n| --- | --- |\n| left-pad | MIT |\n');
  write(dir, 'compliance/sbom.cdx.json', JSON.stringify({ bomFormat: 'CycloneDX', specVersion: '1.6', components: [] }, null, 2));
  write(dir, 'compliance/LICENSE-HISTORY.md', '# Licensing history\n\nEarlier revisions carried an MIT notice.\n');
  write(dir, 'compliance/licensing.json', JSON.stringify({ model: 'proprietary', rightsHolder: 'Example', spdx: 'LicenseRef-Proprietary' }, null, 2));

  const iconA = Buffer.from('fake-png-icon-a');
  const iconB = Buffer.from('fake-svg-body');
  write(dir, 'assets/icon-a.png', iconA);
  write(dir, 'assets/icon-b.svg', iconB);
  writeInventory(dir, [
    { path: 'assets/icon-a.png', sha256: sha(iconA), classification: 'FIRST_PARTY_GENERATED', brandAssociation: 'own' },
    { path: 'assets/icon-b.svg', sha256: sha(iconB), classification: 'FIRST_PARTY_GENERATED', brandAssociation: 'own' },
  ]);

  git(['init', '-q', '-b', 'main'], dir);
  git(['config', 'user.email', 'test@example.invalid'], dir);
  git(['config', 'user.name', 'PRC Gate Test'], dir);
  git(['config', 'core.hooksPath', NO_HOOKS], dir);
  git(['add', '-A'], dir);
  git(['commit', '-q', '-m', 'fixture'], dir);
  return dir;
}

function writeInventory(dir, entries) {
  write(dir, 'compliance/asset-inventory.json', `${JSON.stringify({
    version: 1,
    source: 'test fixture',
    assetCount: entries.length,
    unknownProvenance: entries.filter((e) => /UNKNOWN|UNPROVENANCED/.test(e.classification)).length,
    entries,
  }, null, 2)}\n`);
}

function audit(dir) {
  const r = spawnSync(process.execPath, [join(SKILL, 'scripts', 'prc.mjs'), 'audit', '--project', dir, '--invoked', '--json', '--no-commands'], {
    encoding: 'utf8', env: ENV, timeout: 180000,
  });
  try { return { code: r.status, data: JSON.parse(r.stdout), err: r.stderr }; } catch { return { code: r.status, data: null, err: r.stderr, out: r.stdout }; }
}

const gate = (data, id) => (data?.gates ?? []).find((g) => g.id === id);

// ---------------------------------------------------------------- asset-ip-compliance

{
  const dir = makeProprietaryRepo();
  const { data } = audit(dir);
  const g = gate(data, 'asset-ip-compliance');
  check(g?.status === 'PASS', 'G1 a recorded, hash-verified asset set passes the asset gate', `${g?.status}: ${g?.evidence}`);
  check(/hash-verified/.test(g?.evidence ?? ''), 'G2 the evidence states that hashes were verified', g?.evidence);
  rmSync(dir, { recursive: true, force: true });
}

{
  const dir = makeProprietaryRepo();
  writeFileSync(join(dir, 'assets/icon-a.png'), 'tampered bytes');
  const g = gate(audit(dir).data, 'asset-ip-compliance');
  check(g?.status === 'FAIL', 'G3 an asset whose bytes changed after the inventory fails', `${g?.status}: ${g?.evidence}`);
  check(/changed since the inventory/.test(g?.evidence ?? ''), 'G4 the finding names the reason', g?.evidence);
  rmSync(dir, { recursive: true, force: true });
}

{
  const dir = makeProprietaryRepo();
  write(dir, 'assets/new-logo.png', 'a brand new asset nobody reviewed');
  git(['add', '-A'], dir);
  git(['commit', '-q', '-m', 'add asset'], dir);
  const g = gate(audit(dir).data, 'asset-ip-compliance');
  check(g?.status === 'FAIL', 'G5 a new asset without a provenance entry fails', `${g?.status}: ${g?.evidence}`);
  rmSync(dir, { recursive: true, force: true });
}

{
  const dir = makeProprietaryRepo();
  writeInventory(dir, [
    { path: 'assets/icon-a.png', sha256: sha(readFileSync(join(dir, 'assets/icon-a.png'))), classification: 'UNKNOWN_PROVENANCE', brandAssociation: 'none' },
    { path: 'assets/icon-b.svg', sha256: sha(readFileSync(join(dir, 'assets/icon-b.svg'))), classification: 'FIRST_PARTY_GENERATED', brandAssociation: 'own' },
  ]);
  const g = gate(audit(dir).data, 'asset-ip-compliance');
  check(g?.status === 'FAIL', 'G6 an unknown provenance blocks the gate even with a correct hash', `${g?.status}: ${g?.evidence}`);
  check(/open classification/.test(g?.evidence ?? ''), 'G7 the unknown asset is named', g?.evidence);
  rmSync(dir, { recursive: true, force: true });
}

{
  const dir = makeProprietaryRepo();
  writeInventory(dir, [
    { path: 'assets/icon-a.png', sha256: sha(readFileSync(join(dir, 'assets/icon-a.png'))), classification: 'OWNER_PROVIDED_UNPROVENANCED', brandAssociation: 'own' },
    { path: 'assets/icon-b.svg', sha256: sha(readFileSync(join(dir, 'assets/icon-b.svg'))), classification: 'FIRST_PARTY_GENERATED', brandAssociation: 'own' },
  ]);
  const g = gate(audit(dir).data, 'asset-ip-compliance');
  check(g?.status === 'FAIL', 'G8 an asset with unprovenanced origin cannot reach a release', `${g?.status}: ${g?.evidence}`);
  rmSync(dir, { recursive: true, force: true });
}

{
  const dir = makeProprietaryRepo();
  writeInventory(dir, [{ path: 'assets/icon-a.png', sha256: sha(readFileSync(join(dir, 'assets/icon-a.png'))), classification: 'FIRST_PARTY_GENERATED', brandAssociation: 'own' }]);
  const g = gate(audit(dir).data, 'asset-ip-compliance');
  check(g?.status === 'FAIL', 'G9 an inventory that misses a tracked asset is out of date', `${g?.status}: ${g?.evidence}`);
  check(/no longer tracked|without a provenance entry/.test(g?.evidence ?? ''), 'G10 the reason distinguishes missing from stale', g?.evidence);
  rmSync(dir, { recursive: true, force: true });
}

{
  const dir = makeProprietaryRepo();
  rmSync(join(dir, 'compliance', 'asset-inventory.json'));
  const g = gate(audit(dir).data, 'asset-ip-compliance');
  check(g?.status === 'NOT VERIFIED', 'G11 a missing inventory is never a pass', `${g?.status}: ${g?.evidence}`);
  rmSync(dir, { recursive: true, force: true });
}

{
  const dir = makeProprietaryRepo();
  write(dir, 'compliance/asset-inventory.json', 'not json at all');
  const g = gate(audit(dir).data, 'asset-ip-compliance');
  check(g?.status === 'NOT VERIFIED', 'G12 an unreadable inventory is never a pass', `${g?.status}: ${g?.evidence}`);
  rmSync(dir, { recursive: true, force: true });
}

// ---------------------------------------------------------------- proprietary-license-compliance

{
  const dir = makeProprietaryRepo();
  const g = gate(audit(dir).data, 'proprietary-license-compliance');
  check(g?.status === 'PASS', 'G13 a consistent proprietary declaration passes', `${g?.status}: ${g?.evidence}`);
  rmSync(dir, { recursive: true, force: true });
}

{
  const dir = makeProprietaryRepo();
  write(dir, 'package.json', JSON.stringify({ name: 'app', version: '1.0.0', license: 'MIT', private: true }, null, 2));
  const g = gate(audit(dir).data, 'proprietary-license-compliance');
  check(g?.status === 'FAIL', 'G14 an MIT declaration on a proprietary project fails', `${g?.status}: ${g?.evidence}`);
  rmSync(dir, { recursive: true, force: true });
}

{
  const dir = makeProprietaryRepo();
  write(dir, 'packages/desktop/package.json', JSON.stringify({ name: 'desktop', version: '1.0.0', license: 'Apache-2.0' }, null, 2));
  git(['add', '-A'], dir); git(['commit', '-q', '-m', 'change manifest'], dir);
  const g = gate(audit(dir).data, 'proprietary-license-compliance');
  check(g?.status === 'FAIL', 'G15 a workspace manifest with an open-source licence fails', `${g?.status}: ${g?.evidence}`);
  check(/packages\/desktop\/package\.json/.test(g?.evidence ?? ''), 'G16 the offending manifest is named', g?.evidence);
  rmSync(dir, { recursive: true, force: true });
}

{
  const dir = makeProprietaryRepo();
  write(dir, 'LICENSE', 'MIT License\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\n');
  const g = gate(audit(dir).data, 'proprietary-license-compliance');
  check(g?.status === 'FAIL', 'G17 an open-source grant in the root LICENSE fails', `${g?.status}: ${g?.evidence}`);
  rmSync(dir, { recursive: true, force: true });
}

{
  const dir = makeProprietaryRepo();
  rmSync(join(dir, 'THIRD-PARTY-NOTICES.md'));
  const g = gate(audit(dir).data, 'proprietary-license-compliance');
  check(g?.status === 'FAIL', 'G18 missing third-party notices fail the gate', `${g?.status}: ${g?.evidence}`);
  rmSync(dir, { recursive: true, force: true });
}

{
  const dir = makeProprietaryRepo();
  rmSync(join(dir, 'compliance', 'sbom.cdx.json'));
  const g = gate(audit(dir).data, 'proprietary-license-compliance');
  check(g?.status === 'NOT VERIFIED', 'G19 a missing SBOM is not a pass', `${g?.status}: ${g?.evidence}`);
  rmSync(dir, { recursive: true, force: true });
}

{
  const dir = makeProprietaryRepo();
  rmSync(join(dir, 'compliance', 'LICENSE-HISTORY.md'));
  const g = gate(audit(dir).data, 'proprietary-license-compliance');
  check(g?.status === 'NOT VERIFIED', 'G20 a missing licensing history is not a pass', `${g?.status}: ${g?.evidence}`);
  rmSync(dir, { recursive: true, force: true });
}

{
  // The gate must not impose a proprietary model on a project that never claimed one.
  const dir = makeProprietaryRepo();
  rmSync(join(dir, 'compliance', 'licensing.json'));
  const g = gate(audit(dir).data, 'proprietary-license-compliance');
  check(g?.status === 'NOT APPLICABLE', 'G21 an undeclared licensing model is not judged', `${g?.status}: ${g?.evidence}`);
  rmSync(dir, { recursive: true, force: true });
}

{
  const dir = makeProprietaryRepo();
  write(dir, 'compliance/licensing.json', JSON.stringify({ model: 'mit' }, null, 2));
  const g = gate(audit(dir).data, 'proprietary-license-compliance');
  check(g?.status === 'NOT APPLICABLE', 'G22 a project that declares a permissive model is not judged by the proprietary gate', `${g?.status}: ${g?.evidence}`);
  rmSync(dir, { recursive: true, force: true });
}

{
  // Both gates are blocking: a failure has to make the whole thing not-ready.
  const dir = makeProprietaryRepo();
  write(dir, 'package.json', JSON.stringify({ name: 'app', version: '1.0.0', license: 'MIT', private: true }, null, 2));
  const { data } = audit(dir);
  const ready = gate(data, 'production-ready');
  check(ready?.status === 'FAIL', 'G23 a failed licensing gate blocks production readiness', `${ready?.status}: ${ready?.evidence}`);
  check(/proprietary-license-compliance/.test(ready?.evidence ?? ''), 'G24 the readiness verdict names the blocking gate', ready?.evidence);
  rmSync(dir, { recursive: true, force: true });
}

// ---------------------------------------------------------------- feature-verification

function registry(dir, features) {
  write(dir, 'quality/features.json', JSON.stringify({
    version: 1,
    supportedStatuses: ['verified', 'partially-verified', 'not-verified', 'not-implemented'],
    modules: { tasks: { title: 'Tasks', features } },
  }, null, 2));
}

{
  const dir = makeProprietaryRepo();
  const g = gate(audit(dir).data, 'feature-verification');
  check(g?.status === 'NOT APPLICABLE', 'G25 a project without a registry is not judged', `${g?.status}: ${g?.evidence}`);
  rmSync(dir, { recursive: true, force: true });
}

{
  const dir = makeProprietaryRepo();
  registry(dir, [{ id: 'T.CREATE', title: 'create', acceptance: 'a row appears', tests: ['README.md'], status: 'verified' }]);
  const g = gate(audit(dir).data, 'feature-verification');
  check(g?.status === 'PASS', 'G26 a verified feature naming an existing file passes', `${g?.status}: ${g?.evidence}`);
  check(/1 declared feature/.test(g?.evidence ?? ''), 'G27 the evidence states how many features were checked', g?.evidence);
  rmSync(dir, { recursive: true, force: true });
}

{
  const dir = makeProprietaryRepo();
  registry(dir, [{ id: 'T.LIAR', title: 'claims a test', acceptance: 'x', tests: [], status: 'verified' }]);
  const g = gate(audit(dir).data, 'feature-verification');
  check(g?.status === 'FAIL', 'G28 a verified claim without a test fails', `${g?.status}: ${g?.evidence}`);
  rmSync(dir, { recursive: true, force: true });
}

{
  const dir = makeProprietaryRepo();
  registry(dir, [{ id: 'T.GHOST', title: 'ghost test', acceptance: 'x', tests: ['tests/ghost.test.ts'], status: 'verified' }]);
  const g = gate(audit(dir).data, 'feature-verification');
  check(g?.status === 'FAIL', 'G29 a cited test file that does not exist fails', `${g?.status}: ${g?.evidence}`);
  rmSync(dir, { recursive: true, force: true });
}

{
  const dir = makeProprietaryRepo();
  registry(dir, [{ id: 'T.WEIRD', title: 'unknown status', acceptance: 'x', tests: ['README.md'], status: 'looks-fine' }]);
  const g = gate(audit(dir).data, 'feature-verification');
  check(g?.status === 'FAIL', 'G30 an undocumented status value fails', `${g?.status}: ${g?.evidence}`);
  rmSync(dir, { recursive: true, force: true });
}

{
  const dir = makeProprietaryRepo();
  registry(dir, [
    { id: 'T.ONE', title: 'one', acceptance: 'a', tests: ['README.md'], status: 'verified' },
    { id: 'T.ONE', title: 'duplicate', acceptance: 'b', tests: ['README.md'], status: 'verified' },
  ]);
  const g = gate(audit(dir).data, 'feature-verification');
  check(g?.status === 'FAIL', 'G31 a duplicate feature id fails', `${g?.status}: ${g?.evidence}`);
  rmSync(dir, { recursive: true, force: true });
}

{
  const dir = makeProprietaryRepo();
  registry(dir, [{ id: 'T.HONEST', title: 'honest', acceptance: 'x', tests: [], status: 'not-verified' }]);
  const g = gate(audit(dir).data, 'feature-verification');
  check(g?.status === 'PASS', 'G32 an honestly unverified feature does not fail the gate', `${g?.status}: ${g?.evidence}`);
  check(/not verified/.test(g?.evidence ?? ''), 'G33 the evidence still names the unverified feature', g?.evidence);
  rmSync(dir, { recursive: true, force: true });
}

{
  const { GATES } = await import(pathToFileURL(join(SKILL, 'scripts', 'lib', 'store.mjs')).href);
  const identityGate = GATES.find((gate) => gate.id === 'git-identity-and-repository-security');
  check(identityGate?.blocking === true && identityGate?.kind === 'identity', 'G34 the Git identity gate is present and blocking');
}

{
  const dir = makeProprietaryRepo();
  const registryDir = join(HOME, 'lifecycle');
  mkdirSync(registryDir, { recursive: true });
  const registryFile = join(registryDir, 'repositories.json');
  writeFileSync(registryFile, JSON.stringify({ version: 1, repositories: [{ name: 'app', enabled: true, paths: [dir], profile: 'LOCAL_ONLY' }] }, null, 2));
  const registered = gate(audit(dir).data, 'git-identity-and-repository-security');
  check(registered?.status === 'FAIL', 'G35 deleting the identity policy cannot make a registered project releasable', `${registered?.status}: ${registered?.evidence}`);
  rmSync(registryFile);
  const unregistered = gate(audit(dir).data, 'git-identity-and-repository-security');
  check(unregistered?.status === 'NOT APPLICABLE', 'G36 a project outside the registry is honestly not applicable', `${unregistered?.status}: ${unregistered?.evidence}`);
  rmSync(dir, { recursive: true, force: true });
}

rmSync(HOME, { recursive: true, force: true });
console.log(`\n${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
