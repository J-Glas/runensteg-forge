#!/usr/bin/env node
// license-policy.mjs — closed-source-distribution licence policy gate.
//
// Usage:
//   node license-policy.mjs --sbom compliance/sbom.cdx.json [--json] [--fail-on forbidden|conditional|none]
//
// Classification (see references/ip-license-playbook.md):
//   allowed      permissive: MIT, ISC, BSD-2-Clause, BSD-3-Clause, Apache-2.0, 0BSD, Unlicense, CC0-1.0, BlueOak-1.0.0
//   conditional  weak copyleft / attribution: LGPL-*, MPL-*, EPL-*, CC-BY-*, Apache-2.0 WITH notice obligations
//   forbidden    network/strong copyleft or non-commercial: AGPL-*, GPL-*, SSPL-*, BUSL-*, CC-BY-NC-*, UNLICENSED
//   unknown      no license declared, or identifier not in the lists above
//
// A licence hit is a POINTER, not a verdict: the real question is whether the
// component ships in the distributed artefact. Generated SBOMs include dev-only
// packages, so findings must be confirmed against the distribution tree.

import { readFileSync } from 'node:fs';

const ALLOWED = new Set([
  'MIT', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', '0BSD', 'Unlicense',
  'CC0-1.0', 'BlueOak-1.0.0', 'MIT-0', 'WTFPL', 'Python-2.0', 'Zlib', 'X11',
]);
const CONDITIONAL = /^(LGPL-|MPL-|EPL-|CC-BY-|Artistic-|CDDL-|OSL-)/i;
const FORBIDDEN = /^(AGPL-|GPL-|SSPL-|BUSL-|Elastic-|Commons-Clause|CC-BY-NC|UNLICENSED|Proprietary)/i;

function arg(name, def) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : def;
}
const has = (n) => process.argv.includes(`--${n}`);

function licenceIds(component) {
  const out = [];
  for (const l of component.licenses || []) {
    if (l.license?.id) out.push(l.license.id);
    else if (l.expression) out.push(l.expression);
    else if (l.license?.name) out.push(l.license.name);
  }
  return out;
}

const RANK = { allowed: 0, conditional: 1, unknown: 2, forbidden: 3 };

function classifySingle(id) {
  const c = canon(String(id).trim().toUpperCase());
  if (ALLOWED.has(c)) return 'allowed';
  if (CONDITIONAL.test(c)) return 'conditional';
  if (FORBIDDEN.test(c)) return 'forbidden';
  return 'unknown';
}

// SPDX-style expression: OR = the distributor picks one (best branch wins),
// AND = all obligations apply (worst branch wins). Parentheses are flattened.
function classify(id) {
  if (!id) return 'unknown';
  const expr = String(id).replace(/[()]/g, ' ');
  if (/\s+AND\s+/i.test(expr)) {
    return expr
      .split(/\s+AND\s+/i)
      .map((part) => classify(part))
      .reduce((worst, v) => (RANK[v] > RANK[worst] ? v : worst), 'allowed');
  }
  const branches = expr.split(/\s+OR\s+/i).map((s) => s.trim()).filter(Boolean);
  if (branches.length > 1) {
    return branches
      .map((b) => classifySingle(b))
      .reduce((best, v) => (RANK[v] < RANK[best] ? v : best), 'forbidden');
  }
  return classifySingle(branches[0] || '');
}
function canon(id) {
  const m = { 'BSD': 'BSD-3-Clause', 'BSD2': 'BSD-2-Clause', 'APACHE2': 'Apache-2.0', 'APACHE-2': 'Apache-2.0', 'MITLICENSE': 'MIT', 'ISC': 'ISC' };
  if (m[id]) return m[id];
  // normalise case of SPDX ids like MIT/ISC/Apache-2.0
  const known = [...ALLOWED].find((a) => a.toUpperCase() === id.toUpperCase());
  return known || id;
}

function main() {
  const sbomPath = arg('sbom');
  if (!sbomPath) { console.error('license-policy: --sbom <path> required'); process.exit(2); }
  const bom = JSON.parse(readFileSync(sbomPath, 'utf8'));
  const rows = [];
  for (const c of bom.components || []) {
    const ids = licenceIds(c);
    if (ids.length === 0) rows.push({ name: c.name, version: c.version, license: null, verdict: 'unknown' });
    for (const id of ids) rows.push({ name: c.name, version: c.version, license: id, verdict: classify(id) });
  }
  const by = (v) => rows.filter((r) => r.verdict === v);
  const summary = {
    total: rows.length,
    allowed: by('allowed').length,
    conditional: by('conditional').length,
    forbidden: by('forbidden').length,
    unknown: by('unknown').length,
  };
  if (has('json')) {
    process.stdout.write(JSON.stringify({ summary, rows }, null, 2) + '\n');
  } else {
    console.log(`licence policy: ${summary.total} components — allowed ${summary.allowed}, conditional ${summary.conditional}, forbidden ${summary.forbidden}, unknown ${summary.unknown}`);
    for (const [label, list] of [['FORBIDDEN', by('forbidden')], ['CONDITIONAL', by('conditional')], ['UNKNOWN', by('unknown')]]) {
      if (!list.length) continue;
      console.log(`\n${label} (${list.length}):`);
      for (const r of list) console.log(`  - ${r.name}@${r.version}  ${r.license || '(no licence declared)'}`);
    }
    console.log('\nNote: verify against the shipped artefact — dev-only packages are not distribution-relevant.');
  }
  const failOn = arg('fail-on', 'forbidden');
  const bad = failOn === 'none' ? 0
    : failOn === 'conditional' ? summary.forbidden + summary.conditional
    : summary.forbidden;
  process.exit(bad > 0 ? 1 : 0);
}

main();
