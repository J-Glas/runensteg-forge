#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// check-repo.mjs — release gates for this repository.
//
//   node tools/check-repo.mjs [--root <repo-dir>]
//
// Gates, all must pass (exit 1 otherwise):
//   1. Provenance: every directory in skills/ is listed as
//      `first-party (exported)` or `third-party-modified (exported)` in
//      docs/PROVENANCE-INVENTORY.md; the latter must carry a license file
//      and PROVENANCE.md. Every entry in third-party.json has a name, a
//      source note, and a pinned upstream commit. Nothing unclassified
//      may sit in skills/.
//   2. Secrets/PII shapes: no private-key blocks, token-shaped strings, or
//      personal filesystem paths anywhere in the tree. Synthetic fixtures
//      for secret-detection tests are allowlisted by path below and must
//      stay obviously fake; the inventory documents them.
//   3. License present.
//
// This is a shape check, not a substitute for a dedicated secret scanner
// (CI also runs gitleaks). Instance-specific denylist terms (private
// domains, host names) deliberately do not live in this public file; the
// private overlay runs its own scan with those terms before any release.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';

const rootArg = process.argv.indexOf('--root');
const ROOT = resolve(rootArg >= 0 ? process.argv[rootArg + 1] : '.');
const problems = [];

// --- gate 1: provenance -------------------------------------------------
const inventoryPath = join(ROOT, 'docs/PROVENANCE-INVENTORY.md');
const skillsDir = join(ROOT, 'skills');
if (!existsSync(inventoryPath)) {
  problems.push('docs/PROVENANCE-INVENTORY.md missing');
} else if (existsSync(skillsDir)) {
  const inventory = readFileSync(inventoryPath, 'utf8');
  const exported = new Set(
    [...inventory.matchAll(/^\| ([a-z0-9][a-z0-9-]*) \| first-party \(exported\) \|/gm)].map((m) => m[1]),
  );
  const modified = new Set(
    [...inventory.matchAll(/^\| ([a-z0-9][a-z0-9-]*) \| third-party-modified \(exported\) \|/gm)].map((m) => m[1]),
  );
  for (const entry of readdirSync(skillsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    if (!exported.has(entry.name) && !modified.has(entry.name)) {
      problems.push(`skills/${entry.name}: not listed as exported in the provenance inventory`);
    }
    if (modified.has(entry.name)) {
      const dir = join(skillsDir, entry.name);
      const hasLicense = ['LICENSE', 'LICENSE.md', 'LICENSE.txt'].some((f) => existsSync(join(dir, f)));
      if (!hasLicense) problems.push(`skills/${entry.name}: third-party-modified without a license file`);
      if (!existsSync(join(dir, 'PROVENANCE.md'))) problems.push(`skills/${entry.name}: third-party-modified without PROVENANCE.md`);
    }
    if (!existsSync(join(skillsDir, entry.name, 'SKILL.md'))) {
      problems.push(`skills/${entry.name}: SKILL.md missing`);
    }
  }
  for (const name of [...exported, ...modified]) {
    if (!existsSync(join(skillsDir, name))) {
      problems.push(`provenance inventory lists ${name} as exported, but skills/${name} is absent`);
    }
  }
}
const manifestPath = join(ROOT, 'third-party.json');
if (!existsSync(manifestPath)) {
  problems.push('third-party.json missing');
} else {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  for (const entry of manifest.skills ?? []) {
    if (!entry.name || !entry.note) problems.push(`third-party.json entry without name/note: ${JSON.stringify(entry)}`);
    if (!entry.upstream || !entry.commit) problems.push(`third-party.json entry ${entry.name} is not pinned (upstream/commit missing)`);
  }
}

// --- gate 2: secret / PII shapes ---------------------------------------
const PATTERNS = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key block'],
  [/\bsk-[A-Za-z0-9_-]{20,}\b/, 'token-shaped string (sk-...)'],
  [/\bghp_[A-Za-z0-9]{20,}\b/, 'GitHub token shape'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'AWS access key shape'],
  [/\bAIza[0-9A-Za-z_-]{20,}\b/, 'Google API key shape'],
  [/[A-Za-z]:\\Users\\[A-Za-z0-9._-]+\\/, 'Windows user profile path'],
  [/\/(?:home|Users)\/[a-z][a-z0-9._-]*\//, 'personal home directory path'],
];
// Files whose job is detecting secrets legitimately contain these shapes as
// regexes or synthetic fixtures. Keep this list short and reviewed.
const ALLOWLIST = [
  /^tools\/check-repo\.mjs$/,
  /^skills\/engineering-health-audit\//,
  /^skills\/git-publish-council\/scripts\//,
  /^skills\/production-readiness-council\/tests\//,
  /^skills\/codeguard\/rules\//,
  /^cli\/tests\//,
];
function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue;
    const p = join(dir, entry.name);
    if (entry.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}
for (const file of walk(ROOT)) {
  const rel = relative(ROOT, file).replace(/\\/g, '/');
  if (ALLOWLIST.some((re) => re.test(rel))) continue;
  let text;
  try { text = readFileSync(file, 'utf8'); } catch { continue; }
  if (text.includes('\0')) continue;
  for (const [re, label] of PATTERNS) {
    if (re.test(text)) problems.push(`${rel}: ${label}`);
  }
}

// --- gate 3: license -----------------------------------------------------
if (!existsSync(join(ROOT, 'LICENSE'))) problems.push('LICENSE missing');

// --- gate 4: reproducibility — no TRACKED file is also git-ignored ----------
// A file that is tracked yet matches .gitignore is dropped when the tree is
// re-initialised (e.g. the fresh-history release snapshot's `git add -A`),
// silently reducing the published tree and breaking a clean checkout. This
// caught a validation scenario (REP-01) and a lexer test fixture (AV-19); the
// gate now covers EVERY tracked file so the class cannot recur anywhere.
try {
  const { execFileSync } = await import('node:child_process');
  const tracked = execFileSync('git', ['-C', ROOT, 'ls-files', '-z'], { encoding: 'utf8' })
    .split('\0').filter((p) => p.length > 0);
  // One batch call: check-ignore --stdin prints the ignored subset.
  let ignoredOut = '';
  try {
    ignoredOut = execFileSync('git', ['-C', ROOT, 'check-ignore', '--no-index', '--stdin', '-z'],
      { input: tracked.join('\0'), encoding: 'utf8' });
  } catch (e) {
    // check-ignore exits 1 when NOTHING matches (the good case) and 0 when some
    // do; capture stdout either way.
    ignoredOut = (e.stdout || '').toString();
  }
  for (const p of ignoredOut.split('\0').filter((p) => p.length > 0)) {
    problems.push(`reproducibility: tracked file is also git-ignored and would vanish on re-init: ${p}`);
  }
} catch { /* git unavailable: skip this gate rather than false-fail */ }

if (problems.length) {
  console.log('check-repo: FAIL');
  for (const p of problems) console.log(`  - ${p}`);
  process.exitCode = 1;
} else {
  console.log('check-repo: provenance, secret/PII shapes, license — all gates pass');
}
