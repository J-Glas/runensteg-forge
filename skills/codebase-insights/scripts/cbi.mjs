#!/usr/bin/env node
// codebase-insights — deterministic, token-free source metrics.
// No network, no model, no third-party dependency. Line-based counting with
// per-language comment syntax; documented as an approximation, not a parser.
import { readFileSync, statSync, existsSync } from 'node:fs';
import { join, extname, basename, resolve } from 'node:path';
import { homedir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { mkdirSync, appendFileSync, readdirSync } from 'node:fs';

const HOME = homedir();
const AGENTS = process.env.AGENTS_HOME || join(HOME, '.agents');
const INSIGHTS = join(AGENTS, 'insights');
const REGISTRY = join(AGENTS, 'projects.json');

// ---------------------------------------------------------------- language table
// line: array of line-comment tokens, block: [open, close] or null
const LANGS = {
  '.ts': { name: 'TypeScript', line: ['//'], block: ['/*', '*/'] },
  '.tsx': { name: 'TypeScript', line: ['//'], block: ['/*', '*/'] },
  '.js': { name: 'JavaScript', line: ['//'], block: ['/*', '*/'] },
  '.jsx': { name: 'JavaScript', line: ['//'], block: ['/*', '*/'] },
  '.mjs': { name: 'JavaScript', line: ['//'], block: ['/*', '*/'] },
  '.cjs': { name: 'JavaScript', line: ['//'], block: ['/*', '*/'] },
  '.vue': { name: 'Vue', line: ['//'], block: ['/*', '*/'] },
  '.svelte': { name: 'Svelte', line: ['//'], block: ['/*', '*/'] },
  '.py': { name: 'Python', line: ['#'], block: null, docstring: true },
  '.rs': { name: 'Rust', line: ['//'], block: ['/*', '*/'] },
  '.go': { name: 'Go', line: ['//'], block: ['/*', '*/'] },
  '.java': { name: 'Java', line: ['//'], block: ['/*', '*/'] },
  '.kt': { name: 'Kotlin', line: ['//'], block: ['/*', '*/'] },
  '.cs': { name: 'C#', line: ['//'], block: ['/*', '*/'] },
  '.c': { name: 'C', line: ['//'], block: ['/*', '*/'] },
  '.h': { name: 'C', line: ['//'], block: ['/*', '*/'] },
  '.cpp': { name: 'C++', line: ['//'], block: ['/*', '*/'] },
  '.hpp': { name: 'C++', line: ['//'], block: ['/*', '*/'] },
  '.rb': { name: 'Ruby', line: ['#'], block: null },
  '.php': { name: 'PHP', line: ['//', '#'], block: ['/*', '*/'] },
  '.sh': { name: 'Shell', line: ['#'], block: null },
  '.bash': { name: 'Shell', line: ['#'], block: null },
  '.ps1': { name: 'PowerShell', line: ['#'], block: ['<#', '#>'] },
  '.sql': { name: 'SQL', line: ['--'], block: ['/*', '*/'] },
  '.css': { name: 'CSS', line: [], block: ['/*', '*/'] },
  '.scss': { name: 'SCSS', line: ['//'], block: ['/*', '*/'] },
  '.html': { name: 'HTML', line: [], block: ['<!--', '-->'] },
  '.yml': { name: 'YAML', line: ['#'], block: null },
  '.yaml': { name: 'YAML', line: ['#'], block: null },
  '.toml': { name: 'TOML', line: ['#'], block: null },
  '.ini': { name: 'INI', line: ['#'], block: null },
  '.json': { name: 'JSON', line: [], block: null },
  '.md': { name: 'Markdown', line: [], block: null },
  '.sqlx': { name: 'SQL', line: ['--'], block: null },
};

const IGNORE_DIRS = new Set([
  'node_modules', '.git', 'dist', 'build', 'out', 'coverage', '.next', '.nuxt', 'target',
  'vendor', '.venv', 'venv', '__pycache__', '.pytest_cache', '.turbo', '.cache', 'tmp',
  '.gradle', '.idea', '.vscode-test', 'obj', 'bin', '.agents', 'audits', 'publications',
]);

const TEST_RE = /(^|\/)(tests?|__tests__|spec|e2e|fixtures)\//i;

/** Markup/configuration languages are counted, but not as application code. */
const DOC_LANGS = new Set(['Markdown', 'JSON', 'YAML', 'TOML', 'INI']);

/** Generated or vendored files: counting them would inflate every metric. */
const SKIP_FILES = /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|Cargo\.lock|poetry\.lock|go\.sum|composer\.lock)|\.min\.(js|css)$|\.map$/i;

const git = (cwd, args) => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', timeout: 120000, maxBuffer: 64 * 1024 * 1024 });
  return { ok: r.status === 0, out: r.stdout ?? '', err: r.stderr ?? '' };
};

/** Tracked + untracked-not-ignored files; a plain walk when git is unavailable. */
function listFiles(dir) {
  const inGit = git(dir, ['rev-parse', '--show-toplevel']);
  if (inGit.ok) {
    const r = git(dir, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']);
    if (r.ok) {
      return r.out.split('\0').filter(Boolean).map((p) => p.replace(/\\/g, '/'));
    }
  }
  const out = [];
  const walk = (rel) => {
    let entries;
    try { entries = readdirSync(rel ? join(dir, rel) : dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (IGNORE_DIRS.has(e.name)) continue;
      const child = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(child);
      else if (e.isFile()) out.push(child);
    }
  };
  walk('');
  return out;
}

function countText(text, lang) {
  const lines = text.split(/\r?\n/);
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  let code = 0; let comment = 0; let blank = 0;
  let inBlock = false;
  let inDoc = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { blank++; continue; }
    if (inBlock) {
      comment++;
      if (lang.block && line.includes(lang.block[1])) inBlock = false;
      continue;
    }
    if (inDoc) {
      comment++;
      if (line.startsWith('"""') || line.startsWith("'''")) inDoc = false;
      continue;
    }
    if (lang.docstring && (line.startsWith('"""') || line.startsWith("'''"))) {
      // a one-line docstring stays a comment; an opening one starts a block
      const token = line.slice(0, 3);
      if (line.length > 3 && line.endsWith(token)) { comment++; continue; }
      comment++; inDoc = true; continue;
    }
    const lineToken = (lang.line ?? []).find((t) => line.startsWith(t));
    if (lineToken) { comment++; continue; }
    if (lang.block && line.startsWith(lang.block[0])) {
      comment++;
      if (!line.includes(lang.block[1], lang.block[0].length)) inBlock = true;
      continue;
    }
    code++;
  }
  return { code, comment, blank };
}

// ---------------------------------------------------------------- count
function countProject(path, { includeDocs = true, maxBytes = 2 * 1024 * 1024 } = {}) {
  const dir = resolve(path);
  const files = listFiles(dir);
  const byLang = {};
  const totals = { files: 0, code: 0, comment: 0, blank: 0, bytes: 0 };
  const split = { app: { code: 0, files: 0 }, test: { code: 0, files: 0 }, docs: { code: 0, files: 0 } };
  const skipped = [];

  for (const rel of files) {
    if (SKIP_FILES.test(rel)) { skipped.push(rel); continue; }
    const ext = extname(rel).toLowerCase();
    const lang = LANGS[ext];
    if (!lang) { skipped.push(rel); continue; }
    if (!includeDocs && lang.name === 'Markdown') { skipped.push(rel); continue; }
    let st;
    try { st = statSync(join(dir, rel)); } catch { continue; }
    if (!st.isFile() || st.size > maxBytes) { skipped.push(rel); continue; }
    let text;
    try { text = readFileSync(join(dir, rel), 'utf8'); } catch { skipped.push(rel); continue; }
    if (text.includes('\0')) { skipped.push(rel); continue; }
    const c = countText(text, lang);
    const e = byLang[lang.name] ?? { files: 0, code: 0, comment: 0, blank: 0, bytes: 0 };
    e.files += 1; e.code += c.code; e.comment += c.comment; e.blank += c.blank; e.bytes += st.size;
    byLang[lang.name] = e;
    totals.files += 1; totals.code += c.code; totals.comment += c.comment; totals.blank += c.blank; totals.bytes += st.size;
    const bucket = DOC_LANGS.has(lang.name) ? 'docs' : TEST_RE.test(rel) ? 'test' : 'app';
    split[bucket].code += c.code; split[bucket].files += 1;
  }

  const languages = Object.entries(byLang)
    .map(([name, v]) => ({ language: name, ...v }))
    .sort((a, b) => b.code - a.code);

  return {
    project: basename(dir),
    path: dir,
    measuredAt: new Date().toISOString(),
    totals: { ...totals, sourceFiles: totals.files },
    split,
    languages,
    skippedFiles: skipped.length,
    ratio: {
      commentToCode: totals.code ? Number((totals.comment / totals.code).toFixed(3)) : null,
      testToApp: split.app.code ? Number((split.test.code / split.app.code).toFixed(3)) : null,
    },
    tool: { name: 'codebase-insights', version: '1.0.0', method: 'line-based counting (git-aware file list)' },
  };
}

// ---------------------------------------------------------------- history
const slug = (p) => `${basename(resolve(p)).toLowerCase().replace(/[^a-z0-9._-]+/g, '-')}-${createHash('sha256').update(resolve(p)).digest('hex').slice(0, 6)}`;

import { createHash } from 'node:crypto';

function historyFile(path) { return join(INSIGHTS, slug(path), 'history.jsonl'); }

function record(result) {
  const f = historyFile(result.path);
  mkdirSync(join(INSIGHTS, slug(result.path)), { recursive: true });
  appendFileSync(f, `${JSON.stringify({
    at: result.measuredAt, code: result.totals.code, files: result.totals.files,
    comment: result.totals.comment, languages: result.languages.length,
    app: result.split.app.code, test: result.split.test.code,
  })}\n`, 'utf8');
  return f;
}

function history(path, limit = 20) {
  const f = historyFile(path);
  if (!existsSync(f)) return [];
  return readFileSync(f, 'utf8').split('\n').filter(Boolean).slice(-limit)
    .map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}

// ---------------------------------------------------------------- portfolio
function registry() {
  try { return JSON.parse(readFileSync(REGISTRY, 'utf8')).projects ?? []; } catch { return []; }
}

function portfolio({ recordHistory = true } = {}) {
  const projects = registry().filter((p) => p.enabled !== false);
  const results = [];
  for (const p of projects) {
    if (!existsSync(p.path)) { results.push({ project: p.name, path: p.path, error: 'path missing' }); continue; }
    const r = countProject(p.path);
    if (recordHistory) record(r);
    results.push(r);
  }
  const total = results.reduce((acc, r) => {
    if (r.error) return acc;
    acc.projects += 1;
    acc.code += r.totals.code; acc.comment += r.totals.comment; acc.blank += r.totals.blank;
    acc.files += r.totals.files; acc.app += r.split.app.code; acc.test += r.split.test.code;
    acc.docs += (r.split.docs?.code ?? 0);
    for (const l of r.languages) acc.byLanguage[l.language] = (acc.byLanguage[l.language] ?? 0) + l.code;
    return acc;
  }, { projects: 0, code: 0, comment: 0, blank: 0, files: 0, app: 0, test: 0, docs: 0, byLanguage: {} });
  total.byLanguage = Object.fromEntries(Object.entries(total.byLanguage).sort((a, b) => b[1] - a[1]));
  total.ratio = {
    commentToCode: total.code ? Number((total.comment / total.code).toFixed(3)) : null,
    testToApp: total.app ? Number((total.test / total.app).toFixed(3)) : null,
  };
  return { measuredAt: new Date().toISOString(), projects: results, total };
}

// ---------------------------------------------------------------- cli
const HELP = `codebase-insights — deterministic source metrics (no model, no network)

  node cbi.mjs count [--project <path>] [--json]
  node cbi.mjs portfolio [--json]            registered projects, aggregated
  node cbi.mjs history [--project <path>] [--json]
  node cbi.mjs compare --project <path>      last two measurements, with deltas
`;

function parse(argv) {
  const flags = {}; const rest = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const k = argv[i].slice(2);
      const v = argv[i + 1];
      if (v && !v.startsWith('--')) { flags[k] = v; i++; } else flags[k] = true;
    } else rest.push(argv[i]);
  }
  return { rest, flags };
}

const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

function main() {
  const argv = process.argv.slice(2);
  const cmd = argv[0] && !argv[0].startsWith('--') ? argv[0] : 'portfolio';
  const { flags } = parse(argv.slice(1));
  const project = resolve(flags.project ?? process.cwd());

  if (cmd === 'help' || flags.help) { process.stdout.write(HELP); return 0; }

  if (cmd === 'count') {
    if (!existsSync(project)) { process.stderr.write(`not found: ${project}\n`); return 2; }
    const r = countProject(project);
    if (!flags['no-history']) record(r);
    if (flags.json) { process.stdout.write(`${JSON.stringify(r, null, 2)}\n`); return 0; }
    process.stdout.write(`${r.project} — ${fmt(r.totals.code)} lines of code in ${fmt(r.totals.files)} files\n`);
    process.stdout.write(`  comments ${fmt(r.totals.comment)} · blank ${fmt(r.totals.blank)} · app ${fmt(r.split.app.code)} · test ${fmt(r.split.test.code)}\n`);
    for (const l of r.languages) process.stdout.write(`  ${l.language.padEnd(14)} ${String(fmt(l.code)).padStart(9)} code  ${String(fmt(l.files)).padStart(5)} files\n`);
    return 0;
  }

  if (cmd === 'portfolio') {
    const r = portfolio();
    if (flags.json) { process.stdout.write(`${JSON.stringify(r, null, 2)}\n`); return 0; }
    process.stdout.write(`portfolio — ${r.total.projects} project(s), ${fmt(r.total.code)} lines of code\n\n`);
    for (const p of r.projects) {
      if (p.error) { process.stdout.write(`${p.project.padEnd(24)} ${p.error}\n`); continue; }
      process.stdout.write(`${p.project.padEnd(24)} ${String(fmt(p.totals.code)).padStart(9)} code  ${String(fmt(p.split.test.code)).padStart(7)} test  ${p.languages.map((l) => l.language).slice(0, 3).join(', ')}\n`);
    }
    process.stdout.write(`\nlanguages: ${Object.entries(r.total.byLanguage).slice(0, 6).map(([k, v]) => `${k} ${fmt(v)}`).join(' · ')}\n`);
    process.stdout.write(`comment/code ${r.total.ratio.commentToCode} · test/app ${r.total.ratio.testToApp}\n`);
    return 0;
  }

  if (cmd === 'history') {
    const rows = history(project);
    if (flags.json) { process.stdout.write(`${JSON.stringify(rows, null, 2)}\n`); return 0; }
    if (!rows.length) { process.stdout.write('no measurements recorded\n'); return 0; }
    for (const h of rows) process.stdout.write(`${h.at}  code ${fmt(h.code)}  files ${fmt(h.files)}  test ${fmt(h.test)}\n`);
    return 0;
  }

  if (cmd === 'compare') {
    const rows = history(project, 2);
    if (rows.length < 2) { process.stdout.write('need two measurements; run count twice\n'); return 1; }
    const [a, b] = rows;
    const d = b.code - a.code;
    process.stdout.write(`${a.at} → ${b.at}: code ${fmt(a.code)} → ${fmt(b.code)} (${d >= 0 ? '+' : ''}${fmt(d)}), files ${a.files} → ${b.files}\n`);
    return 0;
  }

  process.stderr.write(`unknown command: ${cmd}\n\n${HELP}`);
  return 2;
}

process.exitCode = main();
