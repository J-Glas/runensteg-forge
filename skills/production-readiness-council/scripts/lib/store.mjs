// Readiness state: run history under ~/.agents/readiness, plus gates and area scoring.
// The primitives (atomic writes, locking, hashing) come from the engineering-health-audit
// library so both skills share one implementation of "how state is stored".
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { readdirSync, statSync, existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import {
  AGENTS_HOME, sha, readJson, writeJson, writeText, ensureDir, isDir, slug, lockFile, nowId,
} from '../../../engineering-health-audit/scripts/lib/util.mjs';
import { clearanceVerdict } from '../../../brand-naming-clearance/scripts/gate.mjs';
import { AREAS } from './readiness.mjs';

export const READINESS_ROOT = join(AGENTS_HOME, 'readiness');

export const GATE_STATUS = ['PASS', 'FAIL', 'NOT APPLICABLE', 'NOT VERIFIED'];

export function projectState(dir) {
  return join(READINESS_ROOT, slug(dir));
}

export function runsDir(dir) {
  return join(projectState(dir), 'runs');
}

export function listRuns(dir) {
  const d = runsDir(dir);
  if (!isDir(d)) return [];
  return readdirSync(d, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
}

export function latestRun(dir, { before = null } = {}) {
  const runs = listRuns(dir).filter((r) => (before ? r < before : true));
  return runs.length ? readJson(join(runsDir(dir), runs[runs.length - 1], 'run.json'), null) : null;
}

export function loadRun(dir, runId) {
  return readJson(join(runsDir(dir), runId, 'run.json'), null);
}

export function saveRun(dir, run) {
  const target = ensureDir(join(runsDir(dir), run.runId));
  writeJson(join(target, 'run.json'), run);
  return target;
}

export function writeArtifact(dir, runId, name, text) {
  writeText(join(runsDir(dir), runId, name), text);
}

export function pruneRuns(dir, keep = 30) {
  const runs = listRuns(dir);
  const drop = runs.slice(0, Math.max(0, runs.length - keep));
  for (const r of drop) {
    try { statSync(join(runsDir(dir), r)); writeText(join(runsDir(dir), r, '.pruned'), 'pruned\n'); } catch { /* ignore */ }
  }
  return drop.length;
}

export function acquireLock(dir) {
  const state = ensureDir(projectState(dir));
  const unlock = lockFile(join(state, '.lock'));
  return { unlock, path: join(state, '.lock') };
}

/** Cheap tree fingerprint used to skip re-analysis of an unchanged repository. */
export function treeFingerprint(dir, files) {
  return sha(`${files.length}|${files.slice(0, 500).join(',')}`, 12);
}

/**
 * Gates. Blocking gates answer "may this leave the building?" — the others are advisory.
 * A check that could not run is NOT VERIFIED, never PASS.
 */
export const GATES = [
  { id: 'release-metadata', title: 'Release metadata complete (version, README, CHANGELOG)', blocking: true,
    areas: ['release'], maxSeverity: 'medium' },
  { id: 'licence', title: 'Licence present, SPDX-consistent and compatible', blocking: true,
    areas: ['licensing'], maxSeverity: 'medium' },
  { id: 'legal-artefacts', title: 'Terms and third-party notices present', blocking: true,
    areas: ['legal'], maxSeverity: 'medium' },
  { id: 'privacy', title: 'Privacy obligations covered (policy, retention, telemetry)', blocking: true,
    areas: ['privacy'], maxSeverity: 'medium' },
  { id: 'distribution', title: 'Distribution configuration is safe to ship', blocking: true,
    areas: ['distribution'], maxSeverity: 'medium' },
  { id: 'commercial', title: 'No commercial-protection defect (secrets, entitlement, integrity)', blocking: true,
    areas: ['commercial'], maxSeverity: 'medium' },
  { id: 'security', title: 'No high release-hardening defect', blocking: true,
    areas: ['security'], maxSeverity: 'high' },
  { id: 'secrets', title: 'No credential in the working tree', blocking: true, kind: 'secrets' },
  { id: 'repositories-private', title: 'Repository is not configured for public publication', blocking: true, kind: 'private' },
  { id: 'git-identity-and-repository-security', title: 'Canonical first-party Git identity and private repository security', blocking: true, kind: 'identity' },
  { id: 'tests', title: 'Mandatory tests pass', blocking: true, kind: 'command', command: 'test' },
  { id: 'typecheck', title: 'Type checking passes', blocking: true, kind: 'command', command: 'typecheck' },
  { id: 'build', title: 'Production build succeeds', blocking: false, kind: 'command', command: 'build' },
  { id: 'BRAND_AND_TRADEMARK_CLEARANCE', title: 'Brand reviewed for the intended activation scope', blocking: true, kind: 'brand-clearance' },
  { id: 'asset-ip-compliance', title: 'Every shipped asset has recorded, compatible provenance', blocking: true, kind: 'asset-ip' },
  { id: 'proprietary-license-compliance', title: 'First-party licensing is consistently proprietary', blocking: true, kind: 'licence-model' },
  { id: 'feature-verification', title: 'Declared features are backed by identified tests', blocking: true, kind: 'feature-registry' },
];

const ASSET_PATTERN = /\.(svg|png|jpe?g|webp|ico|icns|gif|woff2?|ttf|otf)$/i;
const INVENTORY_PATH = 'compliance/asset-inventory.json';
const OPEN_CLASSIFICATION = /UNKNOWN|UNPROVENANCED/;

function sha256File(path) {
  try { return createHash('sha256').update(readFileSync(path)).digest('hex'); } catch { return null; }
}

/**
 * Feature-verification gate. It does not run the test suite -- "the tests passed" is evidence the
 * pipeline produces -- it answers the question a release depends on and a green suite does not:
 * is every claim in the registry backed by something that exists?
 *
 * A project with no registry is not judged. A project with a registry is held to it, including
 * the entries it honestly marks unverified: those are reported so nobody mistakes the registry
 * for a clean bill of health.
 */
export function featureRegistryVerdict({ projectDir }) {
  if (!projectDir) return { status: 'NOT VERIFIED', evidence: 'project directory unavailable' };
  const registryFile = join(projectDir, 'quality', 'features.json');
  if (!existsSync(registryFile)) {
    return { status: 'NOT APPLICABLE', evidence: 'no feature registry at quality/features.json' };
  }
  let registry;
  try { registry = JSON.parse(readFileSync(registryFile, 'utf8')); } catch (e) {
    return { status: 'NOT VERIFIED', evidence: `the feature registry is unreadable: ${e.message}` };
  }
  const allowed = new Set(registry?.supportedStatuses ?? []);
  const problems = [];
  const seen = new Set();
  const counts = {};
  let total = 0;
  for (const [moduleName, module] of Object.entries(registry?.modules ?? {})) {
    for (const feature of module?.features ?? []) {
      total += 1;
      const where = `${moduleName}/${feature?.id ?? '(no id)'}`;
      if (!feature?.id) { problems.push(`${where}: no id`); continue; }
      if (seen.has(feature.id)) problems.push(`${where}: duplicate id`);
      seen.add(feature.id);
      if (!feature.acceptance) problems.push(`${where}: no acceptance criteria`);
      if (allowed.size && !allowed.has(feature.status)) problems.push(`${where}: unknown status "${feature.status}"`);
      counts[feature.status] = (counts[feature.status] ?? 0) + 1;
      const tests = Array.isArray(feature.tests) ? feature.tests : [];
      const missing = tests.filter((file) => !existsSync(join(projectDir, String(file))));
      if (missing.length) problems.push(`${where}: names test file(s) that do not exist: ${missing.slice(0, 3).join(', ')}`);
      if (/^(verified|partially-verified)$/.test(String(feature.status)) && tests.length === 0) {
        problems.push(`${where}: claims "${feature.status}" without naming a test`);
      }
    }
  }
  if (!total) return { status: 'NOT VERIFIED', evidence: 'the feature registry lists no features' };
  if (problems.length) return { status: 'FAIL', evidence: problems.slice(0, 5).join('; ') };

  const unverified = counts['not-verified'] ?? 0;
  const missingFeatures = counts['not-implemented'] ?? 0;
  return {
    status: 'PASS',
    evidence: `${total} declared feature(s) backed by existing tests (${Object.entries(counts).sort().map(([k, v]) => `${k} ${v}`).join(', ')})`
      + (unverified ? `; ${unverified} feature(s) are declared but not verified` : '')
      + (missingFeatures ? `; ${missingFeatures} declared as not implemented` : ''),
  };
}

/**
 * Asset provenance gate. It answers three questions, and a missing answer is never a pass:
 * does every tracked asset have a recorded provenance, is the recorded hash still the hash on
 * disk, and does any asset carry a classification that must not ship.
 *
 * The hash comparison is the part that keeps an approval honest: without it a review silently
 * outlives the file it described.
 */
export function assetIpVerdict({ projectDir, trackedFiles }) {
  if (!projectDir) return { status: 'NOT VERIFIED', evidence: 'project directory unavailable' };
  const tracked = [...(trackedFiles instanceof Set ? trackedFiles : [])]
    .map((p) => String(p).replace(/\\/g, '/'))
    .filter((p) => ASSET_PATTERN.test(p));
  // A repository that ships no image or font assets has no asset-provenance question to answer.
  if (!tracked.length) return { status: 'NOT APPLICABLE', evidence: 'the project ships no image or font assets' };
  const inventoryFile = join(projectDir, INVENTORY_PATH);
  if (!existsSync(inventoryFile)) {
    return { status: 'NOT VERIFIED', evidence: `${tracked.length} asset(s) are tracked but there is no inventory at ${INVENTORY_PATH}` };
  }
  let inventory;
  try { inventory = JSON.parse(readFileSync(inventoryFile, 'utf8')); } catch (e) {
    return { status: 'NOT VERIFIED', evidence: `asset inventory is unreadable: ${e.message}` };
  }
  const entries = Array.isArray(inventory?.entries) ? inventory.entries : [];
  if (!entries.length) return { status: 'NOT VERIFIED', evidence: 'asset inventory lists no assets' };

  const known = new Map(entries.map((e) => [String(e.path), e]));

  const unrecorded = tracked.filter((p) => !known.has(p));
  const stale = entries.filter((e) => !tracked.includes(String(e.path))).map((e) => String(e.path));
  const changed = [];
  for (const [path, entry] of known) {
    if (!tracked.includes(path)) continue;
    const actual = sha256File(join(projectDir, path));
    if (!actual) { changed.push(`${path} (unreadable)`); continue; }
    if (entry.sha256 && actual !== entry.sha256) changed.push(path);
  }
  const open = entries.filter((e) => OPEN_CLASSIFICATION.test(String(e.classification ?? '')));

  const problems = [];
  if (unrecorded.length) problems.push(`${unrecorded.length} asset(s) without a provenance entry: ${unrecorded.slice(0, 4).join(', ')}`);
  if (changed.length) problems.push(`${changed.length} asset(s) changed since the inventory was written: ${changed.slice(0, 4).join(', ')}`);
  if (open.length) problems.push(`${open.length} asset(s) carry an open classification: ${open.map((e) => `${e.path} (${e.classification})`).slice(0, 4).join(', ')}`);
  if (stale.length) problems.push(`${stale.length} recorded asset(s) are no longer tracked, so the inventory is out of date`);

  if (problems.length) return { status: 'FAIL', evidence: problems.join('; ') };

  const counts = entries.reduce((acc, e) => ({ ...acc, [e.classification]: (acc[e.classification] ?? 0) + 1 }), {});
  const screenshots = counts.OWNER_PROVIDED_SCREENSHOT ?? 0;
  return {
    status: 'PASS',
    evidence: `${entries.length} asset(s) recorded and hash-verified (${Object.entries(counts).sort().map(([k, v]) => `${k} ${v}`).join(', ')})`
      + (screenshots ? `; ${screenshots} screenshot(s) still need capturing with synthetic data before a store submission` : ''),
  };
}

const FOSS_GRANT = [
  /Permission is hereby granted, free of charge/i,
  /Apache License\s*,?\s*Version 2\.0/i,
  /GNU (LESSER )?GENERAL PUBLIC LICENSE/i,
  /Mozilla Public License/i,
  /Redistribution and use in source and binary forms/i,
];
// The trailing boundary matters: without it "UNLICENSED" reads as "Unlicense" and every
// correctly declared proprietary manifest would be reported as open source.
const FOSS_LICENCE_FIELD = /^(MIT|ISC|BSD-2-Clause|BSD-3-Clause|Apache-2\.0|GPL-|LGPL-|AGPL-|MPL-|0BSD|Unlicense)(\b|$)/i;

/**
 * Proprietary licensing gate. It does not re-litigate whether a dependency may be bundled --
 * that is the licensing area's findings -- it answers whether the *first-party* declaration is
 * still the proprietary one, everywhere a consumer would look.
 */
export function licenceModelVerdict({ projectDir, trackedFiles }) {
  if (!projectDir) return { status: 'NOT VERIFIED', evidence: 'project directory unavailable' };
  // The model has to be *declared*: this gate must not impose a proprietary model on a project
  // that never claimed one, and a project that declares it is then held to it. Deleting the
  // declaration is visible as a diff in review, which is the honest limit of a file-based check.
  const declarationFile = join(projectDir, 'compliance', 'licensing.json');
  if (!existsSync(declarationFile)) {
    return { status: 'NOT APPLICABLE', evidence: 'no licensing model is declared in compliance/licensing.json' };
  }
  let declaration;
  try { declaration = JSON.parse(readFileSync(declarationFile, 'utf8')); } catch (e) {
    return { status: 'NOT VERIFIED', evidence: `compliance/licensing.json is unreadable: ${e.message}` };
  }
  const model = String(declaration?.model ?? '').toLowerCase();
  if (model !== 'proprietary') {
    return { status: 'NOT APPLICABLE', evidence: `the declared licensing model is "${model || 'unspecified'}", not proprietary` };
  }

  const problems = [];
  const rootFile = join(projectDir, 'package.json');
  if (!existsSync(rootFile)) return { status: 'NOT VERIFIED', evidence: 'no package.json to read the declared licence from' };
  let root;
  try { root = JSON.parse(readFileSync(rootFile, 'utf8')); } catch (e) { return { status: 'NOT VERIFIED', evidence: `package.json is unreadable: ${e.message}` }; }

  const declared = String(root.license ?? '');
  const proprietaryField = declared === 'UNLICENSED' || /^SEE LICEN[CS]E IN /i.test(declared) || /^LicenseRef-/i.test(declared);
  if (!declared) problems.push('root package.json declares no licence');
  else if (!proprietaryField) problems.push(`root package.json declares "${declared}", which is not a proprietary declaration`);

  const licenceFile = ['LICENSE', 'LICENSE.md', 'LICENCE', 'LICENSE.txt'].map((f) => join(projectDir, f)).find((f) => existsSync(f));
  if (!licenceFile) problems.push('no LICENSE file at the repository root');
  else {
    const text = readFileSync(licenceFile, 'utf8');
    const grant = FOSS_GRANT.find((re) => re.test(text));
    if (grant) problems.push(`the root LICENSE contains an open-source grant (${grant})`);
    if (!/All rights reserved|Alle Rechte vorbehalten|proprietary/i.test(text)) problems.push('the root LICENSE does not state that rights are reserved');
  }

  const manifests = [...(trackedFiles instanceof Set ? trackedFiles : [])]
    .map((p) => String(p).replace(/\\/g, '/'))
    .filter((p) => /(^|\/)package\.json$/.test(p) && !p.includes('node_modules/'));
  const inconsistent = [];
  for (const rel of manifests) {
    const abs = join(projectDir, rel);
    if (!existsSync(abs)) continue;
    let pkg; try { pkg = JSON.parse(readFileSync(abs, 'utf8')); } catch { continue; }
    const field = String(pkg.license ?? '');
    if (FOSS_LICENCE_FIELD.test(field)) inconsistent.push(`${rel} declares "${field}"`);
  }
  if (inconsistent.length) problems.push(`first-party manifests carry an open-source licence: ${inconsistent.slice(0, 4).join(', ')}`);

  if (!existsSync(join(projectDir, 'THIRD-PARTY-NOTICES.md'))) problems.push('no THIRD-PARTY-NOTICES.md, so third-party attribution cannot be shipped');

  if (problems.length) return { status: 'FAIL', evidence: problems.join('; ') };

  // An artefact that a release can generate is not a structural defect, but an absent one is
  // not evidence either.
  const sbom = ['compliance/sbom.cdx.json', 'sbom.cdx.json', 'sbom.spdx.json'].some((p) => existsSync(join(projectDir, p)));
  const history = ['compliance/LICENSE-HISTORY.md', 'LICENSE-HISTORY.md'].some((p) => existsSync(join(projectDir, p)));
  if (!sbom) return { status: 'NOT VERIFIED', evidence: 'proprietary declaration is consistent, but no SBOM was found' };
  if (!history) return { status: 'NOT VERIFIED', evidence: 'proprietary declaration is consistent, but no record of the earlier licensing history was found' };
  return { status: 'PASS', evidence: `proprietary declaration consistent across ${manifests.length} manifest(s); notices, SBOM and licensing history present` };
}

const RANK = { info: 0, low: 1, medium: 2, high: 3, critical: 4 };

export function evaluateGates({ findings, secretScan, repoFacts, signals = {}, trackedFiles = null, projectDir = null, brand = {} }) {
  const open = findings.filter((f) => f.status === 'open' && f.confidence !== 'false-positive');
  const results = [];

  for (const gate of GATES) {
    const base = { id: gate.id, title: gate.title, blocking: gate.blocking, evidence: '' };

    if (gate.areas) {
      const cap = RANK[gate.maxSeverity] ?? 2;
      const hits = open.filter((f) => gate.areas.includes(f.area) && (RANK[f.severity] ?? 0) >= cap);
      results.push({ ...base, status: hits.length ? 'FAIL' : 'PASS',
        evidence: hits.length ? `${hits.length} finding(s) at or above ${gate.maxSeverity}` : 'no blocking finding' });
      continue;
    }

    if (gate.kind === 'secrets') {
      if (!secretScan) { results.push({ ...base, status: 'NOT VERIFIED', evidence: 'secret scan was not executed' }); continue; }
      if (secretScan.status === 'NOT VERIFIED') { results.push({ ...base, status: 'NOT VERIFIED', evidence: secretScan.reason ?? 'scanner unavailable' }); continue; }
      if (secretScan.status === 'NOT APPLICABLE') { results.push({ ...base, status: 'NOT APPLICABLE', evidence: secretScan.reason ?? 'not applicable' }); continue; }
      // What blocks a release is a credential in *tracked* content: that is what ships and what
      // is cloned. A match in a gitignored runtime file (data/secrets.json) is a real secret on
      // disk but not part of the artefact, so it stays a finding and is excluded from the gate.
      const all = secretScan.findings ?? [];
      const relevant = all.filter((f) => f.confidence !== 'false-positive');
      const tracked = trackedFiles instanceof Set
        ? relevant.filter((f) => trackedFiles.has(String(f.file ?? '').replace(/\\/g, '/')))
        : relevant;
      const hits = tracked.filter((f) => !/(^|\/)(tests?|__tests__|spec|fixtures)\//i.test(String(f.file ?? '')));
      const ignored = relevant.length - tracked.length;
      const advisory = tracked.length - hits.length;
      results.push({ ...base, status: hits.length ? 'FAIL' : 'PASS',
        evidence: `${hits.length} credential finding(s) in tracked, shipped code`
          + (advisory ? `, ${advisory} in test paths` : '')
          + (ignored ? `, ${ignored} in untracked/ignored files` : '') });
      continue;
    }

    if (gate.kind === 'private') {
      if (!repoFacts) { results.push({ ...base, status: 'NOT VERIFIED', evidence: 'repository facts unavailable' }); continue; }
      const problems = [];
      if (repoFacts.rootPublishable) problems.push('root package.json is publishable (private !== true)');
      if (repoFacts.publishConfigRegistry) problems.push('package.json declares a publish registry');
      // Publication is only a privacy problem when it leaves the repository on its own, or when it
      // targets an external registry. A release gated behind a tag push or a manual dispatch is a
      // maintainer's deliberate act, so it is reported rather than blocked.
      const notes = [];
      for (const wf of repoFacts.publishWorkflows ?? []) {
        const where = `${wf.channel === 'registry' ? 'external registry' : 'self-hosted release'} in ${wf.file}`;
        if (wf.automatic) problems.push(`${where} runs on an automatic trigger (${wf.triggers.join(', ') || 'push/schedule'})`);
        else if (wf.channel === 'registry') problems.push(`${where} publishes outside the repository`);
        else notes.push(where);
      }
      results.push({ ...base, status: problems.length ? 'FAIL' : 'PASS',
        evidence: problems.length ? problems.join('; ')
          : notes.length ? `repository stays private; deliberate publication only (${notes.join(', ')})`
            : 'repository is not configured for publication' });
      continue;
    }

    if (gate.kind === 'brand-clearance') {
      const commercialContext = projectDir && (existsSync(join(projectDir, 'launch/owner-config.example.json'))
        || readJson(join(projectDir, 'compliance/licensing.json'), null)?.model === 'proprietary');
      const scope = brand.scope ?? (commercialContext ? 'public-commercial' : undefined);
      const result = scope || brand.candidate || brand.evidencePath
        ? clearanceVerdict({ ...brand, scope })
        : { status: 'NOT APPLICABLE', evidence: 'no brand activation in scope; public use requires an explicit commercial audit' };
      results.push({ ...base, ...result });
      continue;
    }

    if (gate.kind === 'identity') {
      // The canonical identity policy and its one implementation live in the lifecycle. A release
      // must not ship from a machine or history with an unauthorized first-party attribution.
      const policyPath = join(AGENTS_HOME, 'lifecycle', 'identity.json');
      const checker = join(AGENTS_HOME, 'lifecycle', 'scripts', 'identity-check.mjs');
      if (!existsSync(policyPath) || !existsSync(checker)) {
        // A registered first-party project must not become releasable by deleting the policy:
        // an absent canonical check is a failure, not "not applicable".
        let firstParty = false;
        try {
          const registry = JSON.parse(readFileSync(join(AGENTS_HOME, 'lifecycle', 'repositories.json'), 'utf8'));
          const target = projectDir ? resolve(projectDir).toLowerCase() : '';
          firstParty = Boolean(target) && (registry.repositories ?? []).some((entry) => (entry.paths ?? []).some((candidate) => {
            const root = resolve(candidate).toLowerCase();
            return target === root || target.startsWith(`${root}\\`) || target.startsWith(`${root}/`);
          }));
        } catch { firstParty = false; }
        results.push({
          ...base,
          status: firstParty ? 'FAIL' : 'NOT APPLICABLE',
          evidence: firstParty
            ? 'identity policy or checker is missing, so a registered first-party project cannot be released'
            : 'identity policy is not installed in this AGENTS_HOME',
        });
        continue;
      }
      let policy;
      try { policy = JSON.parse(readFileSync(policyPath, 'utf8')); } catch (e) {
        results.push({ ...base, status: 'NOT VERIFIED', evidence: `identity policy is unreadable: ${e.message}` });
        continue;
      }
      if (!Array.isArray(policy.authorized) || policy.authorized.length === 0 || policy.verifiedBy !== 'provider-api') {
        results.push({ ...base, status: 'NOT VERIFIED', evidence: 'authorized identity or provider verification evidence is missing' });
        continue;
      }
      if (!projectDir) {
        results.push({ ...base, status: 'NOT VERIFIED', evidence: 'project directory unavailable' });
        continue;
      }
      const check = spawnSync(process.execPath, [checker, '--project', projectDir, '--all'], {
        encoding: 'utf8', timeout: 120_000, shell: false,
        env: { ...process.env, AGENTS_HOME },
      });
      const output = `${check.stdout ?? ''}${check.stderr ?? ''}`.trim();
      const reason = output.split(/\r?\n/).filter((line) => /misattributed|forbidden|authorized|not a git repository|FAIL/.test(line)).slice(0, 4).join('; ');
      results.push({
        ...base,
        status: check.status === 0 ? 'PASS' : check.status === 1 ? 'FAIL' : 'NOT VERIFIED',
        evidence: check.status === 0
          ? `effective identity and ${policy.authorized.length} authorized identity record(s) verified; full reachable history checked`
          : reason || `identity checker exited ${check.status ?? 'unknown'}`,
      });
      continue;
    }

    if (gate.kind === 'asset-ip') {
      const verdict = assetIpVerdict({ projectDir, trackedFiles });
      results.push({ ...base, status: verdict.status, evidence: verdict.evidence });
      continue;
    }

    if (gate.kind === 'licence-model') {
      const verdict = licenceModelVerdict({ projectDir, trackedFiles });
      results.push({ ...base, status: verdict.status, evidence: verdict.evidence });
      continue;
    }

    if (gate.kind === 'feature-registry') {
      const verdict = featureRegistryVerdict({ projectDir });
      results.push({ ...base, status: verdict.status, evidence: verdict.evidence });
      continue;
    }

    if (gate.kind === 'command') {
      const step = signals[gate.command];
      if (!signals.__detected?.[gate.command]) { results.push({ ...base, status: 'NOT APPLICABLE', evidence: `no ${gate.command} command detected` }); continue; }
      if (signals.__skipped?.[gate.command]) { results.push({ ...base, status: 'NOT APPLICABLE', evidence: `${gate.command} excluded with --no-commands` }); continue; }
      if (!step) { results.push({ ...base, status: 'NOT VERIFIED', evidence: `${gate.command} was not executed` }); continue; }
      results.push({ ...base, status: step.status, evidence: step.reason ?? `exit ${step.code ?? 0}` });
      continue;
    }
  }

  const failed = results.filter((r) => r.blocking && r.status === 'FAIL');
  const unverified = results.filter((r) => r.blocking && r.status === 'NOT VERIFIED');
  results.push({
    id: 'production-ready', title: 'Production readiness', blocking: true,
    status: failed.length ? 'FAIL' : unverified.length ? 'NOT VERIFIED' : 'PASS',
    evidence: failed.length ? `blocking: ${failed.map((r) => r.id).join(', ')}`
      : unverified.length ? `unverified blocking gates: ${unverified.map((r) => r.id).join(', ')}`
        : 'all blocking gates passed',
  });
  return results;
}

const WEIGHT = { critical: 25, high: 10, medium: 3, low: 1, info: 0 };

/** Per-area score. `null` when the area was not examined — never a fabricated 100. */
export function scoreAreas(findings, examined) {
  const out = {};
  for (const area of Object.keys(AREAS)) {
    if (!examined.includes(area)) { out[area] = null; continue; }
    const relevant = findings.filter((f) => f.area === area && f.status === 'open' && f.confidence !== 'false-positive');
    let penalty = 0;
    for (const f of relevant) penalty += f.confidence === 'confirmed' ? (WEIGHT[f.severity] ?? 1) : (WEIGHT[f.severity] ?? 1) / 2;
    out[area] = Math.max(0, Math.round(100 - penalty));
  }
  return out;
}

export function overallScore(areas, findings) {
  const values = Object.values(areas).filter((v) => typeof v === 'number');
  if (!values.length) return { score: null, capped: false, reason: 'no measurable evidence' };
  const avg = values.reduce((s, v) => s + v, 0) / values.length;
  const critical = findings.filter((f) => f.severity === 'critical' && f.confidence === 'confirmed' && f.status === 'open');
  const capped = critical.length > 0;
  return {
    score: capped ? Math.min(Math.round(avg), 40) : Math.round(avg),
    raw: Math.round(avg),
    capped,
    reason: capped ? `${critical.length} confirmed critical finding(s) cap the score at 40` : 'mean of the examined areas',
  };
}

export function gradeFor(score) {
  if (score === null) return 'not measured';
  if (score >= 90) return 'A — ship it';
  if (score >= 75) return 'B — shippable with named exceptions';
  if (score >= 60) return 'C — gaps before release';
  if (score >= 40) return 'D — not ready';
  return 'E — blocker';
}

export { nowId };
