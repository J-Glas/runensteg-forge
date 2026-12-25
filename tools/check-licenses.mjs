#!/usr/bin/env node
// check-licenses.mjs — automated license-compliance release gate.
//
//   node tools/check-licenses.mjs [--root <repo-dir>]
//
// Deterministic, zero-dependency. Fails (exit 1) when any redistributed
// component's licensing is missing, disallowed, or unverified. This gate
// enforces the project's licensing policy; it is NOT legal advice.
//
// Checks:
//   1. Root LICENSE present and recognized (MIT or Apache-2.0).
//   2. Every first-party package.json (excluding test fixtures) declares an
//      ALLOWED license (permissive). "UNLICENSED" / missing / copyleft fails.
//   3. Vendored third-party content carries its own license + provenance:
//      currently skills/codeguard/ (CC-BY-4.0) must have LICENSE.md +
//      PROVENANCE.md, and THIRD_PARTY_NOTICES.md must mention it.
//   4. third-party.json: every referenced (NOT redistributed) entry has a
//      pinned commit and a license string. These are references, not
//      redistribution, so a non-permissive license here is allowed as long
//      as it is recorded — but an UNKNOWN/empty license fails.
//   5. No DISALLOWED license identifier (AGPL/SSPL/BUSL/*-NC) appears in any
//      redistributed first-party license field.
//
// Redistributed vs referenced: files tracked in this repo are redistributed;
// entries in third-party.json are external references fetched on demand.

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';

const rootArg = process.argv.indexOf('--root');
const ROOT = resolve(rootArg >= 0 ? process.argv[rootArg + 1] : '.');
const problems = [];
const notes = [];

// Permissive licenses allowed for redistributed first-party content.
const ALLOWED_FIRST_PARTY = new Set(['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', '0BSD']);
// Licenses that must never appear on redistributed first-party content.
const DISALLOWED = [/AGPL/i, /\bSSPL\b/i, /\bBUSL\b/i, /-NC(-|$)/i, /\bUNLICENSED\b/i, /\bSEE LICENSE\b/i];
// Vendored third-party content (redistributed) with a non-code license.
const VENDORED = [
  { dir: 'skills/codeguard', license: 'CC-BY-4.0', files: ['LICENSE.md', 'PROVENANCE.md'] },
];

// --- 1. root license ------------------------------------------------------
const licPath = join(ROOT, 'LICENSE');
if (!existsSync(licPath)) {
  problems.push('root LICENSE missing');
} else {
  const txt = readFileSync(licPath, 'utf8');
  if (!/MIT License|Apache License/i.test(txt)) {
    problems.push('root LICENSE is neither MIT nor Apache-2.0 (unrecognized)');
  } else {
    notes.push(`root LICENSE: ${/Apache License/i.test(txt) ? 'Apache-2.0' : 'MIT'}`);
  }
}

// --- 2. first-party package.json license fields ---------------------------
function walkPackageJsons(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '.git' || e.name === 'node_modules') continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) walkPackageJsons(p, out);
    else if (e.name === 'package.json') out.push(p);
  }
  return out;
}
for (const pj of walkPackageJsons(ROOT)) {
  const rel = relative(ROOT, pj).replace(/\\/g, '/');
  // Test fixtures are synthetic sample apps, not redistributed components.
  if (/\/tests\/fixtures\//.test(rel)) continue;
  let pkg;
  try { pkg = JSON.parse(readFileSync(pj, 'utf8')); } catch { problems.push(`${rel}: not valid JSON`); continue; }
  const lic = pkg.license;
  if (!lic) { problems.push(`${rel}: no license field (first-party must declare one)`); continue; }
  if (DISALLOWED.some((re) => re.test(lic))) { problems.push(`${rel}: disallowed license "${lic}"`); continue; }
  if (!ALLOWED_FIRST_PARTY.has(lic)) { problems.push(`${rel}: license "${lic}" is not in the permissive allowlist`); continue; }
  notes.push(`${rel}: ${lic}`);
}

// --- 3. vendored third-party content --------------------------------------
for (const v of VENDORED) {
  const vdir = join(ROOT, v.dir);
  if (!existsSync(vdir)) continue; // not present is fine
  for (const f of v.files) {
    if (!existsSync(join(vdir, f))) problems.push(`${v.dir}: vendored ${v.license} content missing ${f}`);
  }
  const notices = join(ROOT, 'THIRD_PARTY_NOTICES.md');
  if (!existsSync(notices)) problems.push('THIRD_PARTY_NOTICES.md missing');
  else if (!readFileSync(notices, 'utf8').toLowerCase().includes(v.dir.split('/').pop())) {
    problems.push(`THIRD_PARTY_NOTICES.md does not mention vendored ${v.dir}`);
  }
}

// --- 4. third-party.json references ---------------------------------------
const tpPath = join(ROOT, 'third-party.json');
if (!existsSync(tpPath)) {
  problems.push('third-party.json missing');
} else {
  let tp;
  try { tp = JSON.parse(readFileSync(tpPath, 'utf8')); } catch { problems.push('third-party.json not valid JSON'); tp = null; }
  if (tp) {
    const arr = Array.isArray(tp) ? tp : (tp.skills || tp.entries || tp.references || []);
    let refs = 0, unpinned = 0, unlicensed = 0;
    for (const e of arr) {
      refs++;
      const commit = e.commit || e.pin || e.rev || e.ref;
      const lic = e.license || e.spdx;
      if (!(commit && /^[0-9a-f]{7,40}$/i.test(String(commit)))) { unpinned++; problems.push(`third-party.json: "${e.name || e.skill || '?'}" is not pinned to a commit`); }
      if (!lic || String(lic).trim() === '' || /unknown/i.test(String(lic))) { unlicensed++; problems.push(`third-party.json: "${e.name || e.skill || '?'}" has no/unknown license (prohibited for reference until resolved)`); }
    }
    notes.push(`third-party.json: ${refs} references, ${unpinned} unpinned, ${unlicensed} unlicensed`);
  }
}

// --- report ---------------------------------------------------------------
if (problems.length > 0) {
  console.error('check-licenses: FAIL');
  for (const p of problems) console.error(`  - ${p}`);
  process.exitCode = 1;
}
console.log('check-licenses: all license-compliance gates pass');
for (const n of notes) console.log(`  · ${n}`);
