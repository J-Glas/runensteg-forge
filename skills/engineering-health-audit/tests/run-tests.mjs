#!/usr/bin/env node
// Acceptance suite for engineering-health-audit. Deterministic, no network required,
// and it never touches the real audit history: AGENTS_HOME points at a temp dir.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';

const SKILL = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const CLI = join(SKILL, 'scripts', 'eha.mjs');
const FIX = join(SKILL, 'tests', 'fixtures');
const AGENTS_HOME = mkdtempSync(join(tmpdir(), 'eha-home-'));
const ENV = { ...process.env, AGENTS_HOME };

let pass = 0; let fail = 0;
const ok = (m) => { console.log(`PASS  ${m}`); pass++; };
const bad = (m, extra = '') => { console.log(`FAIL  ${m}${extra ? `  (${extra})` : ''}`); fail++; };
const check = (cond, m, extra) => (cond ? ok(m) : bad(m, extra));

function eha(args, opts = {}) {
  const r = spawnSync(process.execPath, [CLI, ...args], {
    encoding: 'utf8', env: { ...ENV, ...(opts.env ?? {}) }, cwd: opts.cwd ?? FIX, timeout: opts.timeout ?? 300000,
  });
  return { code: r.status, out: r.stdout ?? '', err: r.stderr ?? '' };
}

const hashTree = (dir) => {
  const h = createHash('sha256');
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p); else h.update(p).update(readFileSync(p));
    }
  };
  walk(dir);
  return h.digest('hex').slice(0, 16);
};

const latestRun = (project) => {
  const audits = join(AGENTS_HOME, 'audits');
  if (!existsSync(audits)) return null;
  const dirs = readdirSync(audits).filter((d) => d.startsWith(project));
  for (const d of dirs) {
    const runs = join(audits, d, 'runs');
    if (!existsSync(runs)) continue;
    const ids = readdirSync(runs).sort();
    if (ids.length) return JSON.parse(readFileSync(join(runs, ids[ids.length - 1], 'run.json'), 'utf8'));
  }
  return null;
};

const allRuns = (project) => {
  const audits = join(AGENTS_HOME, 'audits');
  const out = [];
  if (!existsSync(audits)) return out;
  for (const d of readdirSync(audits).filter((x) => x.startsWith(project))) {
    const runs = join(audits, d, 'runs');
    if (!existsSync(runs)) continue;
    for (const id of readdirSync(runs).sort()) out.push(JSON.parse(readFileSync(join(runs, id, 'run.json'), 'utf8')));
  }
  return out;
};

// ---------------------------------------------------------------- T1 invocation guard
{
  const r = eha(['scan', '--project', join(FIX, 'clean-js')], { env: { EHA_INVOKED: '' } });
  check(r.code === 3, 'T1a scan without an explicit invocation token is refused (exit 3)', `exit=${r.code}`);
  check(/explicit user invocation/.test(r.err), 'T1b refusal explains the manual-invocation policy');
  const g = eha(['guard']);
  check(g.code === 0 && /manual only/.test(g.out), 'T1c guard command documents the policy');
  const d = eha(['doctor']);
  check(d.code === 0 && /gitleaks/.test(d.out), 'T1d doctor is read-only and runs without a token');
}

// ---------------------------------------------------------------- T2 seeded security defects
{
  const r = eha(['scan', '--project', join(FIX, 'vuln-js'), '--mode', 'standard', '--invoked', '--quiet']);
  const run = latestRun('vuln-js');
  check(r.code === 1, 'T2a audit of the vulnerable fixture exits 1 (blocking gates)', `exit=${r.code}`);
  check(Boolean(run), 'T2b run record written to the audit history');
  const rules = new Set((run?.findings ?? []).map((f) => f.rule));
  const expected = [
    'builtin.secret.openai-key',
    'builtin.secret.hardcoded-assignment',
    'builtin.sast.sql-concat',
    'builtin.sast.shell-exec',
    'builtin.sast.innerhtml',
    'builtin.sast.weak-hash',
    'builtin.quality.swallowed-error',
    'builtin.quality.placeholder-implementation',
    'builtin.quality.phantom-dependency',
    'builtin.quality.duplicate-implementation',
    'builtin.quality.high-complexity',
    'builtin.stability.interval-leak',
    'builtin.stability.fetch-no-timeout',
    'builtin.stability.unbounded-loop',
    'builtin.testing.focused-test',
    'builtin.testing.no-assertion',
  ];
  const missing = expected.filter((x) => !rules.has(x));
  check(missing.length === 0, `T2c all ${expected.length} seeded defect classes detected`, `missing: ${missing.join(', ')}`);
  const phantom = (run?.findings ?? []).find((f) => f.rule === 'builtin.quality.phantom-dependency' && /lodash/.test(f.title));
  check(Boolean(phantom), 'T2d hallucinated (undeclared) dependency detected by name');
  const guarded = (run?.findings ?? []).filter((f) => f.rule === 'builtin.sast.dangerously-set-html' && /render-safe/.test(f.file));
  check(guarded.length === 1 && guarded[0].confidence === 'suspected' && guarded[0].severity === 'low',
    'T2h a sink guarded by a sanitizer on the same line is suspected, not confirmed',
    JSON.stringify(guarded.map((g) => [g.severity, g.confidence])));
  const unguarded = (run?.findings ?? []).filter((f) => f.rule === 'builtin.sast.innerhtml');
  check(unguarded.every((f) => f.confidence === 'confirmed'), 'T2i an unguarded sink stays confirmed');
  // Only a collected test file can be "missing an assertion": a helper under tests/ is
  // reported as info, the collected test stays a confirmed medium finding.
  const noAssert = (run?.findings ?? []).filter((f) => f.rule === 'builtin.testing.no-assertion');
  const collected = noAssert.find((f) => /smoke\.test\.js$/.test(f.file));
  const helper = noAssert.find((f) => /tests\/helpers\/noise\.js$/.test(f.file));
  check(collected?.severity === 'medium' && collected?.confidence === 'confirmed',
    'T2m a collected test without assertions is a confirmed medium finding', JSON.stringify(collected && [collected.severity, collected.confidence]));
  check(helper?.severity === 'info' && helper?.confidence === 'suspected',
    'T2n a module under tests/ that asserts nothing is info, not a confirmed defect', JSON.stringify(helper && [helper.severity, helper.confidence]));
  const sup = (run?.findings ?? []).filter((f) => /suppressed\.js/.test(f.file) && f.rule === 'builtin.sast.shell-exec');
  check(sup.length === 1 && sup[0].severity === 'info', 'T2j a suppression with a written justification is downgraded to info, not removed', JSON.stringify(sup.map((x) => x.severity)));
  const bare = (run?.findings ?? []).filter((f) => /suppressed-bare/.test(f.file) && f.rule === 'builtin.sast.shell-exec');
  check(bare.length === 1 && bare[0].severity === 'high', 'T2k a bare suppression marker does not silence the rule', JSON.stringify(bare.map((x) => x.severity)));
  // Monorepo precision: member manifests and sibling workspace packages count as declared.
  const ws = eha(['scan', '--project', join(FIX, 'workspace-js'), '--mode', 'standard', '--invoked', '--offline', '--no-commands', '--quiet']);
  const wrun = latestRun('workspace-js');
  const wsPhantom = (wrun?.findings ?? []).filter((f) => f.rule === 'builtin.quality.phantom-dependency');
  check(ws.code === 0 && wsPhantom.length === 1 && /totally-undeclared-pkg/.test(wsPhantom[0].title || ''),
    'T2l monorepo: only the genuinely undeclared import is a phantom dependency', JSON.stringify(wsPhantom.map((f) => f.title)));

  // Lexer precision (independent verification of the string-literal guard): a rule must not
  // lose a real sink because the same line contains an apostrophe in a comment or a quote in a
  // regex literal, and it must not gain a finding from a message that merely names a token.
  const lex = eha(['scan', '--project', join(FIX, 'lexer-js'), '--mode', 'standard', '--invoked', '--offline', '--no-commands', '--quiet']);
  const lrun = latestRun('lexer-js');
  const inFile = (name) => (lrun?.findings ?? []).filter((f) => f.file.endsWith(name));
  const idsIn = (name) => inFile(name).map((f) => f.rule);

  check(idsIn('after-block-comment.js').includes('builtin.sast.eval'),
    'T2y a sink after a block comment containing an apostrophe is still detected', JSON.stringify(idsIn('after-block-comment.js')));
  check(idsIn('regex-quote.js').includes('builtin.sast.eval'),
    'T2y a sink on a line with a regex literal containing a quote is still detected', JSON.stringify(idsIn('regex-quote.js')));
  check(idsIn('template-code.js').includes('builtin.sast.eval'),
    'T2y code inside a template interpolation is code, not string content', JSON.stringify(idsIn('template-code.js')));
  check(idsIn('shell.js').includes('builtin.sast.shell-exec-template'),
    'T2y a shell command built from a template interpolation is a finding', JSON.stringify(idsIn('shell.js')));
  check(idsIn('message-only.js').length === 0,
    'T2y an error message that merely names eval() is not a finding', JSON.stringify(idsIn('message-only.js')));
  check(idsIn('docs-string.js').length === 0,
    'T2y documentation text that names eval() is not a finding', JSON.stringify(idsIn('docs-string.js')));
  check(idsIn('secret-literal.js').includes('builtin.secret.hardcoded-assignment'),
    'T2y a credential inside a string literal is still a secret', JSON.stringify(idsIn('secret-literal.js')));
  const shellFile = inFile('shell.js').filter((f) => /shell-exec/.test(f.rule));
  check(inFile('sql-exec.js').filter((f) => /shell-exec/.test(f.rule)).length === 0,
    'T2y SQL passed to db.exec is not reported as a shell command', JSON.stringify(idsIn('sql-exec.js')));
  check(shellFile.length === 1, 'T2y a fixed command and an argument array are not findings', JSON.stringify(shellFile.map((f) => [f.line, f.rule])));

  const crit = (run?.findings ?? []).filter((f) => f.severity === 'critical' && f.confidence === 'confirmed');
  check(crit.length > 0, 'T2e confirmed critical findings are reported as such');
  check(run?.overall?.capped === true && run.overall.score <= 40, 'T2f a confirmed critical caps the aggregate score');
  const gate = (id) => (run?.gates ?? []).find((g) => g.id === id)?.status;
  check(gate('secrets') === 'FAIL' && gate('critical') === 'FAIL', 'T2g blocking gates fail on the vulnerable fixture');
  check(gate('release-ready') === 'FAIL', 'T2h release readiness is FAIL');
}

// ---------------------------------------------------------------- T3 no false positives
{
  const before = hashTree(join(FIX, 'clean-js'));
  const r = eha(['scan', '--project', join(FIX, 'clean-js'), '--mode', 'standard', '--invoked', '--quiet']);
  const run = latestRun('clean-js');
  check((run?.findings ?? []).length === 0, 'T3a clean fixture yields zero findings', `${(run?.findings ?? []).length} found`);
  const gate = (id) => (run?.gates ?? []).find((g) => g.id === id)?.status;
  check(gate('secrets') === 'PASS' && gate('critical') === 'PASS', 'T3b secrets/critical gates pass on clean code');
  check(hashTree(join(FIX, 'clean-js')) === before, 'T3c the audited project is not modified (read-only default)');
}

// ---------------------------------------------------------------- T4 schema, IDs, redaction
{
  const run = latestRun('vuln-js');
  const ids = (run?.findings ?? []).map((f) => f.id);
  check(ids.length > 0 && ids.every((i) => /^EHA-[A-Z]{3}-[0-9a-f]{8}$/.test(i)), 'T4a finding IDs follow the stable EHA-CAT-hash scheme');
  check(new Set(ids).size === ids.length, 'T4b finding IDs are unique within a run');
  const statuses = new Set((run?.gates ?? []).map((g) => g.status));
  const allowed = new Set(['PASS', 'FAIL', 'NOT APPLICABLE', 'NOT VERIFIED']);
  check([...statuses].every((s) => allowed.has(s)), 'T4c gate statuses use only the four permitted values', [...statuses].join(','));
  const required = ['id', 'project', 'category', 'rule', 'severity', 'confidence', 'file', 'line', 'framework', 'remediation', 'source'];
  const incomplete = (run?.findings ?? []).filter((f) => required.some((k) => f[k] === undefined || f[k] === null));
  check(incomplete.length === 0, 'T4d every finding carries the full schema', `${incomplete.length} incomplete`);
  const reportPath = join(AGENTS_HOME, 'audits', readdirSync(join(AGENTS_HOME, 'audits')).find((d) => d.startsWith('vuln-js')), 'runs', run.runId, 'report.md');
  const report = readFileSync(reportPath, 'utf8');
  const FIXTURE_KEY = ['sk', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789abcdef'].join('-');
  check(!report.includes(FIXTURE_KEY), 'T4e the raw secret never appears in the report');
  const FIXTURE_PASS = ['hunter2', 'super', 'secret'].join('-');
  check(!JSON.stringify(run).includes(FIXTURE_PASS), 'T4f the raw secret never appears in run.json');
  check(/redacted/.test(JSON.stringify(run)), 'T4g secret evidence is redacted, not dropped silently');
  const sections = ['## 1.', '## 2.', '## 3.', '## 4.', '## 5.', '## 6.', '## 7.', '## 8.', '## 9.', '## 10.', '## 11.', '## 12.', '## 13.', '## 14.', '## 15.', '## 16.', '## 17.', '## 18.', '## 19.'];
  const missingSections = sections.filter((x) => !report.includes(x));
  check(missingSections.length === 0, 'T4h the report contains every mandated section', missingSections.join(','));
  const json = JSON.parse(readFileSync(join(AGENTS_HOME, 'audits', readdirSync(join(AGENTS_HOME, 'audits')).find((d) => d.startsWith('vuln-js')), 'runs', run.runId, 'report.json'), 'utf8'));
  check(json.schemaVersion === 1 && Array.isArray(json.findings), 'T4i a machine-readable JSON report exists');
}

// ---------------------------------------------------------------- T5 determinism + stable IDs
{
  const first = latestRun('vuln-js');
  eha(['scan', '--project', join(FIX, 'vuln-js'), '--mode', 'standard', '--invoked', '--quiet']);
  const second = latestRun('vuln-js');
  const a = new Set(first.findings.map((f) => f.id));
  const b = new Set(second.findings.map((f) => f.id));
  check(a.size === b.size && [...b].every((x) => a.has(x)), 'T5a finding IDs are stable across identical runs');
  check(second.findings.every((f) => f.state === 'recurring'), 'T5b a repeat run marks findings as recurring, not new');
  check(second.summary.total === first.summary.total, 'T5c no duplicate accumulation across runs');
}

// ---------------------------------------------------------------- T6 NOT VERIFIED is never PASS
{
  const r = eha(['scan', '--project', join(FIX, 'vuln-js'), '--mode', 'standard', '--invoked', '--offline', '--no-commands', '--quiet']);
  const run = latestRun('vuln-js');
  const gate = (id) => (run?.gates ?? []).find((g) => g.id === id)?.status;
  check(gate('dependencies') !== 'PASS', 'T6a offline dependency scan is not reported as PASS', gate('dependencies'));
  check(run.limits.some((l) => /offline/.test(l)), 'T6b the limitation is recorded in the report');
  check((run.tools ?? []).every((t) => t.status !== 'PASS' || Boolean(t.note)), 'T6c every tool result carries evidence');
}

// ---------------------------------------------------------------- T7 modes scope findings
{
  const r = eha(['scan', '--project', join(FIX, 'vuln-js'), '--mode', 'stability', '--invoked', '--no-commands', '--quiet']);
  const run = latestRun('vuln-js');
  const cats = new Set((run?.findings ?? []).map((f) => f.category));
  check([...cats].every((c) => c === 'stability'), 'T7a stability mode reports stability findings only', [...cats].join(','));
  eha(['scan', '--project', join(FIX, 'vuln-js'), '--mode', 'quick', '--invoked', '--quiet']);
  const q = latestRun('vuln-js');
  check(q.mode === 'quick' && (q.tools ?? []).some((t) => t.id === 'osv-scanner' && t.status === 'NOT APPLICABLE'),
    'T7b quick mode skips the network scanners instead of guessing');
}

// ---------------------------------------------------------------- T8 semantic findings
{
  const file = join(AGENTS_HOME, 'semantic.json');
  writeFileSync(file, JSON.stringify({
    findings: [{
      category: 'architecture', severity: 'high', confidence: 'suspected', rule: 'semantic.layer-violation',
      title: 'Domain layer imports the HTTP layer', file: 'src/app.js', line: 2,
      framework: 'Clean Architecture', explanation: 'Transport concerns leak into the domain.',
      remediation: 'Invert the dependency through a port.', effort: 'M', regressionRisk: 'low',
    }],
  }), 'utf8');
  const r = eha(['add-findings', '--project', join(FIX, 'vuln-js'), '--file', file, '--invoked']);
  const run = latestRun('vuln-js');
  const found = (run?.findings ?? []).find((f) => f.rule === 'semantic.layer-violation');
  check(r.code === 0 && Boolean(found), 'T8a semantic findings merge into the recorded run');
  check(found?.source === 'semantic' && found?.severity === 'high', 'T8b semantic findings keep their provenance and severity');
}

// ---------------------------------------------------------------- T9 fix mode: plan only
{
  const before = hashTree(join(FIX, 'vuln-js'));
  const r = eha(['fix', '--project', join(FIX, 'vuln-js'), '--invoked']);
  check(r.code === 3, 'T9a fix mode stops at the approval boundary (exit 3)', `exit=${r.code}`);
  check(/remediation plan/.test(r.out) && /EHA-/.test(r.out), 'T9b fix mode prints an actionable, ordered plan');
  check(hashTree(join(FIX, 'vuln-js')) === before, 'T9c fix mode never edits source code');
}

// ---------------------------------------------------------------- T10 history, report, projects
{
  const h = eha(['history', '--project', join(FIX, 'vuln-js')]);
  check(h.code === 0 && /audit history/.test(h.out), 'T10a history lists runs for the project');
  const runs = allRuns('vuln-js');
  check(runs.length >= 3, 'T10b multiple runs are retained for trend analysis', `${runs.length}`);
  const rep = eha(['report', '--project', join(FIX, 'vuln-js')]);
  check(rep.code === 0 && /Executive summary/.test(rep.out), 'T10c a stored run can be re-rendered');
  const add = eha(['projects', 'add', join(FIX, 'clean-js')]);
  check(add.code === 0 && existsSync(join(AGENTS_HOME, 'projects.json')), 'T10d project registry is created on demand');
  const list = eha(['projects', 'list']);
  check(/clean-js/.test(list.out), 'T10e registry lists the project');
  const rm = eha(['projects', 'remove', 'clean-js']);
  check(rm.code === 0 && !/clean-js/.test(eha(['projects', 'list']).out), 'T10f registry entries can be removed');
}

// ---------------------------------------------------------------- T11 scope and path safety
{
  const home = eha(['scan', '--project', process.env.USERPROFILE ?? process.env.HOME, '--invoked']);
  check(home.code === 2 && /refusing to audit/.test(home.err), 'T11a refuses to audit the home directory');
  const fileAsProject = eha(['scan', '--project', join(FIX, 'vuln-js', 'package.json'), '--invoked']);
  check(fileAsProject.code === 2, 'T11b refuses a path that is not a directory');
  const noArgs = eha(['bogus-command']);
  check(noArgs.code === 2, 'T11c unknown command exits 2 with usage');
}

// ---------------------------------------------------------------- T12 skill packaging
{
  const skillMd = readFileSync(join(SKILL, 'SKILL.md'), 'utf8').split(String.fromCharCode(13)).join('');
  const fm = skillMd.match(/^---\n([\s\S]*?)\n---/);
  check(Boolean(fm), 'T12a SKILL.md has YAML frontmatter');
  const front = fm?.[1] ?? '';
  check(/^name: engineering-health-audit$/m.test(front), 'T12b frontmatter name matches the directory');
  const desc = /^description:[ \t]*(.+)$/m.exec(front)?.[1] ?? '';
  check(desc.length > 40 && desc.length <= 1024, 'T12c description length is within the Agent Skills limit', `${desc.length} chars`);
  check(/manual/i.test(desc) && /only/i.test(desc), 'T12d the description states manual-only invocation');
  for (const f of ['references/frameworks.md', 'references/security.md', 'references/code-quality.md', 'references/stability.md',
    'references/performance.md', 'references/testing.md', 'references/architecture.md', 'references/tool-selection.md',
    'references/scoring.md', 'templates/audit-report.md', 'templates/finding.md', 'templates/portfolio-report.md']) {
    check(existsSync(join(SKILL, f)), `T12e ${f} exists`);
  }
  const mdFiles = ['SKILL.md', ...readdirSync(join(SKILL, 'references')).map((f) => `references/${f}`)];
  const absolute = mdFiles.filter((f) => /[A-Za-z]:\\\\Users|^\/home\/|^\/Users\//m.test(readFileSync(join(SKILL, f), 'utf8')));
  check(absolute.length === 0, 'T12f no machine-specific absolute paths in the documentation', absolute.join(','));
}

// ---------------------------------------------------------------- T13 self-audit
{
  const r = eha(['scan', '--project', SKILL, '--mode', 'security', '--invoked', '--no-commands', '--quiet']);
  const run = latestRun('engineering-health-audit');
  const criticals = (run?.findings ?? []).filter((f) => f.severity === 'critical' && f.confidence === 'confirmed');
  check(criticals.length === 0, 'T13a the skill itself has no confirmed critical exposure', JSON.stringify(criticals.map((c) => c.title)));
  check(existsSync(join(SKILL, 'references', 'security.md')), 'T13b the self-assessment is documented');
}

// ---------------------------------------------------------------- cleanup
rmSync(AGENTS_HOME, { recursive: true, force: true });

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
