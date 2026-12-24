#!/usr/bin/env node
// sbom.mjs — CycloneDX 1.7 SBOM from an installed dependency tree (zero external deps).
//
// Usage:
//   node sbom.mjs --dir <projectRoot> [--out compliance/sbom.cdx.json] [--name <component>]
//
// Reads every node_modules/*/package.json (including pnpm's .pnpm store layout),
// emits an inventory of components with name, version, purl, license, author.
// Deterministic, offline, no telemetry. This is an inventory, not a vulnerability scan.

import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';

function args(argv) {
  const a = { dir: process.cwd(), out: null, name: null, type: 'application' };
  for (let i = 2; i < argv.length; i += 2) {
    const k = argv[i].replace(/^--/, '');
    const v = argv[i + 1];
    if (k === 'dir') a.dir = resolve(v);
    else if (k === 'out') a.out = resolve(v);
    else if (k === 'name') a.name = v;
    else if (k === 'type') a.type = v;
  }
  return a;
}

function licensesOf(pkg) {
  const out = [];
  const push = (l) => {
    if (!l) return;
    if (typeof l === 'string') out.push({ license: { id: l } });
    else if (typeof l === 'object' && l.type) out.push({ license: { id: l.type } });
  };
  push(pkg.license);
  if (Array.isArray(pkg.licenses)) pkg.licenses.forEach((l) => push(l && (l.type || l)));
  return out;
}

function walkNodeModules(root, results, seen) {
  const nm = join(root, 'node_modules');
  if (!existsSync(nm)) return;
  let entries;
  try { entries = readdirSync(nm); } catch { return; }
  for (const e of entries) {
    if (e === '.bin' || e === '.cache' || e === '.package-lock.json') continue;
    const p = join(nm, e);
    if (e.startsWith('@')) {
      let scoped = [];
      try { scoped = readdirSync(p); } catch { continue; }
      for (const s of scoped) collect(join(p, s), results, seen);
    } else if (e === '.pnpm') {
      let stores = [];
      try { stores = readdirSync(p); } catch { continue; }
      for (const st of stores) {
        const inner = join(p, st, 'node_modules');
        if (!existsSync(inner)) continue;
        let names = [];
        try { names = readdirSync(inner); } catch { continue; }
        for (const n of names) {
          if (n.startsWith('.')) continue;
          if (n.startsWith('@')) {
            let scoped = [];
            try { scoped = readdirSync(join(inner, n)); } catch { continue; }
            for (const s of scoped) collect(join(inner, n, s), results, seen);
          } else collect(join(inner, n), results, seen);
        }
      }
    } else collect(p, results, seen);
  }
}

function collect(dir, results, seen) {
  const pj = join(dir, 'package.json');
  if (!existsSync(pj)) return;
  let pkg;
  try { pkg = JSON.parse(readFileSync(pj, 'utf8')); } catch { return; }
  const scope = (pkg.name || '').startsWith('@') ? pkg.name.split('/')[0] : undefined;
  const key = `${pkg.name}@${pkg.version}`;
  if (!pkg.name || !pkg.version || seen.has(key)) return;
  seen.add(key);
  const qualifiers = scope ? `?repository_url=https://registry.npmjs.org` : '';
  const purl = `pkg:npm/${scope ? encodeURIComponent(scope) + '/' : ''}${encodeURIComponent(
    (pkg.name || '').replace(scope ? scope + '/' : '', '')
  )}@${pkg.version}`;
  results.push({
    type: 'library',
    'bom-ref': key,
    name: pkg.name,
    version: pkg.version,
    purl,
    scope: pkg.devDependenciesOnly ? 'excluded' : 'required',
    ...(pkg.author ? { author: typeof pkg.author === 'string' ? pkg.author : pkg.author.name } : {}),
    ...(pkg.homepage ? { externalReferences: [{ type: 'website', url: pkg.homepage }] } : {}),
    ...(licensesOf(pkg).length ? { licenses: licensesOf(pkg) } : {}),
    properties: [{ name: 'cdx:npm:path', value: relative(process.cwd(), dir) }],
  });
}

function main() {
  const a = args(process.argv);
  if (!existsSync(a.dir)) { console.error(`sbom: not a directory: ${a.dir}`); process.exit(2); }
  const results = [];
  const seen = new Set();
  walkNodeModules(a.dir, results, seen);
  // workspace packages
  for (const ws of ['packages']) {
    const p = join(a.dir, ws);
    if (existsSync(p)) {
      for (const d of readdirSync(p)) {
        const dir = join(p, d);
        try { if (statSync(dir).isDirectory()) collect(dir, results, seen); } catch { /* ignore */ }
      }
    }
  }
  results.sort((x, y) => (x['bom-ref'] < y['bom-ref'] ? -1 : 1));
  const bom = {
    bomFormat: 'CycloneDX',
    specVersion: '1.7',
    serialNumber: `urn:uuid:${'0'.repeat(8)}-0000-4000-8000-${String(results.length).padStart(12, '0')}`,
    version: 1,
    metadata: {
      timestamp: new Date().toISOString(),
      tools: { components: [{ type: 'application', name: 'sbom.mjs', version: '1.0', group: 'legal-compliance' }] },
      component: {
        type: a.type,
        name: a.name || (existsSync(join(a.dir, 'package.json'))
          ? (JSON.parse(readFileSync(join(a.dir, 'package.json'), 'utf8')).name || 'unnamed')
          : 'unnamed'),
        version: existsSync(join(a.dir, 'package.json'))
          ? (JSON.parse(readFileSync(join(a.dir, 'package.json'), 'utf8')).version || '0.0.0')
          : '0.0.0',
      },
    },
    components: results,
  };
  const json = JSON.stringify(bom, null, 2) + '\n';
  if (a.out) {
    mkdirSync(dirname(a.out), { recursive: true });
    writeFileSync(a.out, json, 'utf8');
    console.error(`sbom: ${results.length} components -> ${a.out}`);
  } else {
    process.stdout.write(json);
  }
  const withoutLicense = results.filter((c) => !c.licenses).length;
  console.error(`sbom: ${results.length} components, ${withoutLicense} without declared license`);
}

main();
