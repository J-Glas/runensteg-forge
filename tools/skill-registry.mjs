#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// skill-registry.mjs — machine-readable inventory and classification of skills.
//
// Usage:
//   node tools/skill-registry.mjs [--root <skills-dir>] [--out <registry.json>]
//                                 [--config <classification.json>]
//   node tools/skill-registry.mjs --write   # write the registry file
//   node tools/skill-registry.mjs --check   # exit 1 on problems or hash drift
//
// A skill directory on disk proves nothing about how it is meant to be loaded.
// The registry records, per skill, the loading class and two content hashes,
// so `--check` detects a skill whose metadata or content drifted without
// being reviewed. Existing classes in the registry are never overwritten: a
// human decision stays a human decision. Classification defaults come from
// the config file (see skill-registry.config.example.json); a name that is
// not classified anywhere stays null and is reported, never guessed.
//
// Defaults: --root $SKILLS_ROOT or ./skills, --out ./skills.registry.json,
// --config ./skill-registry.config.json when present.
// Exit codes: 0 ok, 1 problems found, 2 usage/runtime error.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CLASSES = [
  'GLOBAL_MANDATORY_POLICY',
  'GLOBAL_OPTIONAL_SKILL',
  'AUTOMATIC_TASK_SPECIFIC_SKILL',
  'PROJECT_SPECIFIC_SKILL',
  'HARNESS_ADAPTER',
  'DETERMINISTIC_EXTERNAL_CONTROL',
  'MANUAL_ONLY_WORKFLOW',
  'DEPRECATED',
];

function parseArgs(argv) {
  const opts = { write: false, check: false, root: null, out: null, config: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--write') opts.write = true;
    else if (a === '--check') opts.check = true;
    else if (a === '--root') opts.root = argv[++i];
    else if (a === '--out') opts.out = argv[++i];
    else if (a === '--config') opts.config = argv[++i];
    else throw new Error(`unknown argument: ${a}`);
    if ((a === '--root' || a === '--out' || a === '--config') && !argv[i]) {
      throw new Error(`${a} needs a value`);
    }
  }
  opts.root = resolve(opts.root ?? process.env.SKILLS_ROOT ?? 'skills');
  opts.out = resolve(opts.out ?? 'skills.registry.json');
  opts.config = opts.config ? resolve(opts.config)
    : (existsSync(resolve('skill-registry.config.json')) ? resolve('skill-registry.config.json') : null);
  return opts;
}

function loadConfig(path) {
  if (!path) return { explicit: {}, prefixes: [] };
  const doc = JSON.parse(readFileSync(path, 'utf8'));
  const explicit = doc.explicit ?? {};
  const prefixes = (doc.prefixes ?? []).map(([pattern, cls]) => [new RegExp(pattern), cls]);
  for (const cls of [...Object.values(explicit), ...prefixes.map(([, c]) => c)]) {
    if (!CLASSES.includes(cls)) throw new Error(`config uses unknown class: ${cls}`);
  }
  return { explicit, prefixes };
}

export function frontmatter(text) {
  const clean = String(text).replace(/^\uFEFF/, '');
  if (!clean.startsWith('---')) return null;
  const end = clean.indexOf('\n---', 3);
  if (end < 0) return null;
  const block = clean.slice(3, end);
  return {
    name: /^name:\s*(.+)$/m.exec(block)?.[1]?.trim() ?? null,
    description: /^description:\s*(.+)$/m.exec(block)?.[1]?.trim() ?? null,
    modelInvocationDisabled: /^disable-model-invocation:\s*true\s*$/m.test(block),
  };
}

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

export function folderHash(dir) {
  const h = createHash('sha256');
  for (const file of walk(dir).sort()) {
    // Normalize CRLF -> LF before hashing so the content hash is identical on
    // Windows (where git may check text files out with CRLF) and POSIX. The
    // registry's skills are text; this keeps the drift gate deterministic
    // cross-platform. A lone CR is also folded to LF.
    const bytes = readFileSync(file);
    const normalized = Buffer.from(bytes.toString('latin1').replace(/\r\n/g, '\n').replace(/\r/g, '\n'), 'latin1');
    h.update(`${file.slice(dir.length).replace(/\\/g, '/')}:${createHash('sha256').update(normalized).digest('hex')}\n`);
  }
  return h.digest('hex');
}

export function inventory({ root, out, config }) {
  if (!existsSync(root)) throw new Error(`skill root missing: ${root}`);
  const classify = (name) =>
    config.explicit[name] ?? config.prefixes.find(([re]) => re.test(name))?.[1] ?? null;
  let previous = {};
  try { previous = JSON.parse(readFileSync(out, 'utf8')).skills ?? {}; } catch { /* first run */ }
  const skills = {};
  const problems = [];
  for (const entry of readdirSync(root, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory()) continue;
    const dir = join(root, entry.name);
    const file = join(dir, 'SKILL.md');
    if (!existsSync(file)) { problems.push(`${entry.name}: SKILL.md missing`); continue; }
    const fm = frontmatter(readFileSync(file, 'utf8'));
    if (!fm?.name || !fm?.description) problems.push(`${entry.name}: frontmatter needs name and description`);
    if (fm?.name && fm.name !== entry.name) problems.push(`${entry.name}: frontmatter name is "${fm.name}"`);
    const known = previous[entry.name];
    const current = {
      class: known?.class && CLASSES.includes(known.class) ? known.class : classify(entry.name),
      modelInvocation: fm?.modelInvocationDisabled ? 'disabled' : 'enabled',
      descriptionHash: fm?.description ? createHash('sha256').update(fm.description).digest('hex').slice(0, 16) : null,
      folderHash: folderHash(dir),
    };
    if (known) {
      if (known.folderHash && known.folderHash !== current.folderHash) {
        problems.push(`${entry.name}: content drifted since registry was written (folderHash changed)`);
      }
      if (known.descriptionHash && known.descriptionHash !== current.descriptionHash) {
        problems.push(`${entry.name}: description drifted since registry was written`);
      }
    }
    skills[entry.name] = current;
  }
  for (const name of Object.keys(previous)) {
    if (!skills[name]) problems.push(`${name}: registered but no longer present`);
  }
  const unclassified = Object.entries(skills).filter(([, v]) => !v.class).map(([n]) => n);
  if (unclassified.length) problems.push(`unclassified: ${unclassified.join(', ')}`);
  return { skills, problems, unclassified };
}

function main(argv) {
  const opts = parseArgs(argv);
  const config = loadConfig(opts.config);
  const { skills, problems, unclassified } = inventory({ root: opts.root, out: opts.out, config });
  // Drift is only a failure in --check mode; --write deliberately re-baselines.
  const drift = problems.filter((p) => p.includes('drifted'));
  const hard = problems.filter((p) => !p.includes('drifted'));
  if (opts.write) {
    mkdirSync(dirname(opts.out), { recursive: true });
    const doc = {
      version: 1,
      description: 'Skill inventory: loading class and content hashes. Generated by tools/skill-registry.mjs, never hand-edited except for a deliberate class decision.',
      generatedAt: new Date().toISOString(),
      classes: CLASSES,
      skills,
    };
    const tmp = `${opts.out}.tmp-${process.pid}`;
    writeFileSync(tmp, `${JSON.stringify(doc, null, 2)}\n`, 'utf8');
    renameSync(tmp, opts.out);
    console.log(`wrote ${opts.out} (${Object.keys(skills).length} skill(s))`);
  }
  const counts = {};
  for (const v of Object.values(skills)) counts[v.class ?? 'UNCLASSIFIED'] = (counts[v.class ?? 'UNCLASSIFIED'] ?? 0) + 1;
  for (const [cls, n] of Object.entries(counts).sort()) console.log(`${String(n).padStart(3)}  ${cls}`);
  console.log(`skills: ${Object.keys(skills).length}`);
  const shown = opts.write ? hard : problems;
  if (shown.length) {
    console.log('\nproblems:');
    for (const p of shown) console.log(`  - ${p}`);
  } else {
    console.log('registry: complete and classified');
  }
  if (hard.length) process.exitCode = 1;
  else if (opts.check && drift.length) process.exitCode = 1;
  else if (!opts.write && unclassified.length) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`skill-registry: ${error?.message ?? error}`);
    process.exitCode = 2;
  }
}
