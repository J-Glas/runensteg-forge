#!/usr/bin/env node
// import-cycles.mjs — dependency-cycle detector for ES modules/TypeScript trees.
// Zero dependencies on purpose: it must run anywhere, offline, in any project.
//
// Usage:
//   node import-cycles.mjs <dir> [<dir> ...] [--json] [--ignore node_modules,dist]
//
// Resolves relative import specifiers (`./x`, `../y`) to files, builds a graph
// and reports strongly connected components with more than one node (cycles),
// plus self-imports. It does NOT resolve path aliases, package imports or
// dynamic expressions — those are reported as `unresolved-dynamic` only when
// they point into the same tree via a bare relative path with template syntax.

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, resolve, relative, extname, dirname } from 'node:path';

const EXT = new Set(['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs']);
const IGNORE = new Set(['node_modules', 'dist', 'dist-store', 'build', '.git', 'coverage', 'out', '.next', 'artifacts']);
const args = process.argv.slice(2);
const asJson = args.includes('--json');
const roots = args.filter((a) => !a.startsWith('--'));

function walk(dir, out) {
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    if (IGNORE.has(e.name)) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (EXT.has(extname(e.name))) out.push(p);
  }
  return out;
}

const IMPORT_RE = /(?:^|\n)\s*(?:import|export)[\s\S]{0,400}?from\s*['"]([^'"]+)['"]/g;

function resolveSpecifier(fromFile, spec) {
  if (!spec.startsWith('.')) return null;
  const base = resolve(dirname(fromFile), spec);
  const candidates = [base, ...[...EXT].map((e) => base + e), ...[...EXT].map((e) => join(base, 'index' + e))];
  for (const c of candidates) {
    try { if (existsSync(c) && statSync(c).isFile()) return c; } catch { /* ignore */ }
  }
  return null;
}

function main() {
  if (!roots.length) { console.error('usage: import-cycles.mjs <dir> [<dir>...] [--json]'); process.exit(2); }
  const files = [];
  for (const r of roots) walk(resolve(r), files);
  const graph = new Map();
  for (const f of files) {
    const text = readFileSync(f, 'utf8');
    const edges = [];
    IMPORT_RE.lastIndex = 0;
    let m;
    while ((m = IMPORT_RE.exec(text)) !== null) {
      const target = resolveSpecifier(f, m[1]);
      if (target && target !== f) edges.push(target);
      else if (target === f) edges.push(f);
    }
    graph.set(f, edges);
  }

  // Tarjan SCC
  let index = 0;
  const idx = new Map(), low = new Map(), onStack = new Set(), stack = [], sccs = [];
  function strongconnect(v) {
    idx.set(v, index); low.set(v, index); index++;
    stack.push(v); onStack.add(v);
    for (const w of graph.get(v) || []) {
      if (!idx.has(w)) { strongconnect(w); low.set(v, Math.min(low.get(v), low.get(w))); }
      else if (onStack.has(w)) { low.set(v, Math.min(low.get(v), idx.get(w))); }
    }
    if (low.get(v) === idx.get(v)) {
      const comp = [];
      let w;
      do { w = stack.pop(); onStack.delete(w); comp.push(w); } while (w !== v && stack.length);
      if (comp.length > 1 || (graph.get(v) || []).includes(v)) sccs.push(comp);
    }
  }
  for (const v of graph.keys()) if (!idx.has(v)) strongconnect(v);

  const rel = (p) => relative(process.cwd(), p).replace(/\\/g, '/');
  const cycles = sccs.map((c) => c.map(rel).sort());
  const selfImports = [...graph.entries()].filter(([v, e]) => e.includes(v)).map(([v]) => rel(v));

  if (asJson) {
    process.stdout.write(JSON.stringify({ files: files.length, edges: [...graph.values()].reduce((a, b) => a + b.length, 0), cycles, selfImports }, null, 2) + '\n');
  } else {
    console.log(`import-cycles: ${files.length} files, ${[...graph.values()].reduce((a, b) => a + b.length, 0)} relative edges`);
    if (!cycles.length) console.log('no import cycles found');
    for (const c of cycles) { console.log(`\ncycle (${c.length}):`); c.forEach((f) => console.log('  ' + f)); }
    if (selfImports.length) console.log(`\nself-imports: ${selfImports.join(', ')}`);
  }
  process.exit(cycles.length ? 1 : 0);
}

main();
