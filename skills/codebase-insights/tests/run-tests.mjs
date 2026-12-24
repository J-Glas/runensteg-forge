#!/usr/bin/env node
// Acceptance suite for codebase-insights. Deterministic, no network, isolated AGENTS_HOME.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const SKILL = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const CLI = join(SKILL, 'scripts', 'cbi.mjs');
const SANDBOX = mkdtempSync(join(tmpdir(), 'cbi-sandbox-'));
const AGENTS_HOME = join(SANDBOX, 'agents-home');
mkdirSync(AGENTS_HOME, { recursive: true });
const ENV = { ...process.env, AGENTS_HOME };

let pass = 0; let fail = 0;
const ok = (m) => { console.log(`PASS  ${m}`); pass++; };
const bad = (m, extra = '') => { console.log(`FAIL  ${m}${extra ? `  (${extra})` : ''}`); fail++; };
const check = (c, m, e) => (c ? ok(m) : bad(m, e));

function run(args, cwd = SANDBOX) {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8', env: ENV, timeout: 120000 });
  return { code: r.status, out: r.stdout ?? '', err: r.stderr ?? '' };
}
const json = (r) => {
  try { return JSON.parse(r.out); } catch { /* fall through */ }
  const start = r.out.search(/[[{]/);
  if (start < 0) return null;
  try { return JSON.parse(r.out.slice(start)); } catch { return null; }
};
const git = (cwd, ...args) => spawnSync('git', args, { cwd, encoding: 'utf8' });

function makeRepo(name, files) {
  const dir = join(SANDBOX, name);
  mkdirSync(dir, { recursive: true });
  git(dir, 'init', '-q', '-b', 'main');
  for (const [rel, content] of Object.entries(files)) {
    const p = join(dir, rel);
    mkdirSync(join(p, '..'), { recursive: true });
    writeFileSync(p, content, 'utf8');
  }
  return dir;
}

// ---------------------------------------------------------------- T1 exact counting
{
  const dir = makeRepo('count-me', {
    'src/app.ts': [
      '// a comment',          // comment
      '',                      // blank
      'const a = 1;',          // code
      '/* block',              // comment
      '   still block */',     // comment
      'export const b = 2;',   // code
    ].join('\n'),
    'tests/app.test.ts': 'expect(1).toBe(1);\n',
    'README.md': '# title\n',
  });
  const r = run(['count', '--project', dir, '--json']);
  const d = json(r);
  check(r.code === 0 && d, 'T1a count returns JSON');
  const ts = d?.languages?.find((l) => l.language === 'TypeScript');
  check(ts?.code === 3 && ts?.comment === 3 && ts?.blank === 1,
    'T1b code/comment/blank are separated (block comments included)', JSON.stringify(ts));
  check(d?.split?.app?.code === 2 && d?.split?.test?.code === 1, 'T1c application and test code are split');
  check(d?.split?.docs?.code === 1, 'T1d markup is counted in its own bucket, not as application code');
  check(d?.ratio?.testToApp > 0, 'T1e test/app ratio is reported');
}

// ---------------------------------------------------------------- T2 gitignore + generated files
{
  const dir = makeRepo('ignored', {
    '.gitignore': 'node_modules/\ndist/\n*.log\n',
    'src/real.ts': 'const x = 1;\n',
    'node_modules/pkg/index.js': 'module.exports = 1;\n',
    'dist/bundle.js': 'var a=1;\n',
    'debug.log': 'noise\n',
    'package-lock.json': '{"a":1}\n',
  });
  const r = run(['count', '--project', dir, '--json']);
  const d = json(r);
  check(d?.totals?.files === 1, 'T2a only tracked, non-ignored source files count', `${d?.totals?.files} files`);
  check(!d?.languages?.some((l) => l.language === 'JavaScript'), 'T2b excluded artefacts contribute no lines');
  check(d?.totals?.code === 1, 'T2c lockfile and generated bundles are not counted');
}

// ---------------------------------------------------------------- T3 python docstrings
{
  const dir = makeRepo('py', {
    'app.py': ['"""', 'module docstring', '"""', 'import os', '', '# inline note', 'x = 1'].join('\n'),
  });
  const d = json(run(['count', '--project', dir, '--json']));
  const py = d?.languages?.find((l) => l.language === 'Python');
  check(py?.code === 2 && py?.comment === 4 && py?.blank === 1,
    'T3a python docstrings count as comments, code lines as code', JSON.stringify(py));
}

// ---------------------------------------------------------------- T4 history and compare
{
  const dir = makeRepo('hist', { 'a.ts': 'const a = 1;\n' });
  run(['count', '--project', dir, '--json']);
  writeFileSync(join(dir, 'b.ts'), 'const b = 2;\nconst c = 3;\n', 'utf8');
  run(['count', '--project', dir, '--json']);
  const h = json(run(['history', '--project', dir, '--json']));
  check(Array.isArray(h) && h.length === 2, 'T4a two measurements are recorded', `${h?.length}`);
  const cmp = run(['compare', '--project', dir]);
  check(cmp.code === 0 && /\+2/.test(cmp.out), 'T4b compare reports the delta', cmp.out.trim());
  check(existsSync(join(AGENTS_HOME, 'insights')), 'T4c history lives under AGENTS_HOME/insights');
}

// ---------------------------------------------------------------- T5 portfolio from the registry
{
  const a = makeRepo('proj-a', { 'src/a.ts': 'const a = 1;\nconst b = 2;\n' });
  const b = makeRepo('proj-b', { 'src/b.py': 'x = 1\ny = 2\nz = 3\n' });
  writeFileSync(join(AGENTS_HOME, 'projects.json'), JSON.stringify({
    version: 1,
    projects: [
      { name: 'proj-a', path: a, enabled: true },
      { name: 'proj-b', path: b, enabled: true },
      { name: 'gone', path: join(SANDBOX, 'nope'), enabled: true },
    ],
  }), 'utf8');
  const r = run(['portfolio', '--json']);
  const d = json(r);
  check(r.code === 0 && d?.total?.projects === 2, 'T5a portfolio aggregates registered projects', `${d?.total?.projects}`);
  check(d?.total?.code === 5, 'T5b totals add up across projects', `${d?.total?.code}`);
  check(d?.projects?.some((p) => p.error === 'path missing'), 'T5c a missing project is reported, not fatal');
  check(d?.total?.byLanguage?.TypeScript === 2 && d?.total?.byLanguage?.Python === 3, 'T5d language distribution is aggregated');
}

// ---------------------------------------------------------------- T6 packaging + hygiene
{
  const skill = readFileSync(join(SKILL, 'SKILL.md'), 'utf8').split(String.fromCharCode(13)).join('');
  const fm = skill.match(/^---\n([\s\S]*?)\n---/);
  check(Boolean(fm), 'T6a SKILL.md has frontmatter');
  check(/^name: codebase-insights$/m.test(fm?.[1] ?? ''), 'T6b name matches the directory');
  const desc = /^description:[ \t]*(.+)$/m.exec(fm?.[1] ?? '')?.[1] ?? '';
  check(desc.length > 40 && desc.length <= 1024, 'T6c description within the Agent Skills limit', `${desc.length}`);
  check(/manual/i.test(desc), 'T6d description states manual-only');
  const src = readFileSync(CLI, 'utf8');
  check(!/fetch\(|https?:\/\/|openai|anthropic/i.test(src), 'T6e no network or model calls in the engine');
  check(!/setInterval|setTimeout\(/.test(src), 'T6f no background timers');
}

rmSync(SANDBOX, { recursive: true, force: true });
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
