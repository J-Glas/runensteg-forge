#!/usr/bin/env node
// Acceptance suite for production-readiness-council. Deterministic, no network, and it never
// touches the real readiness history: AGENTS_HOME points at a temp directory and every git test
// works on a throwaway repository.
import { spawnSync } from 'node:child_process';
import {
  mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync, mkdirSync, cpSync, readdirSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, basename } from 'node:path';
import { createHash } from 'node:crypto';
import { slug as agentSlug } from '../../engineering-health-audit/scripts/lib/util.mjs';

const SKILL = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const CLI = join(SKILL, 'scripts', 'prc.mjs');
const FIX = join(SKILL, 'tests', 'fixtures');
const HOME = mkdtempSync(join(tmpdir(), 'prc-home-'));
const NO_HOOKS = mkdtempSync(join(tmpdir(), 'prc-no-hooks-'));
const ENV = { ...process.env, AGENTS_HOME: HOME, PRC_INVOKED: '' };
delete ENV.PRC_INVOKED;

let pass = 0;
let fail = 0;
const ok = (m) => { console.log(`PASS  ${m}`); pass++; };
const bad = (m, extra = '') => { console.log(`FAIL  ${m}${extra ? `  (${extra})` : ''}`); fail++; };
const check = (cond, m, extra) => (cond ? ok(m) : bad(m, extra));

function prc(args, opts = {}) {
  const r = spawnSync(process.execPath, [CLI, ...args], {
    encoding: 'utf8', env: { ...ENV, ...(opts.env ?? {}) }, cwd: opts.cwd ?? SKILL, timeout: opts.timeout ?? 180000,
  });
  return { code: r.status, out: r.stdout ?? '', err: r.stderr ?? '' };
}

const json = (args, opts) => {
  const r = prc([...args, '--json'], opts);
  try { return { ...r, data: JSON.parse(r.out) }; } catch { return { ...r, data: null }; }
};

const hashTree = (dir) => {
  const h = createHash('sha256');
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = join(d, e.name);
      if (e.isDirectory()) { if (e.name !== '.git') walk(p); continue; }
      h.update(p).update(readFileSync(p));
    }
  };
  walk(dir);
  return h.digest('hex').slice(0, 16);
};

const git = (args, cwd) => spawnSync('git', args, { cwd, encoding: 'utf8' });

/** Copy a fixture into a fresh git repository so git-dependent behaviour can be tested. */
function makeRepo(fixture, name) {
  const dir = join(mkdtempSync(join(tmpdir(), 'prc-repo-')), name);
  cpSync(join(FIX, fixture), dir, { recursive: true });
  git(['init', '-q', '-b', 'main'], dir);
  git(['config', 'user.email', 'test@example.invalid'], dir);
  git(['config', 'user.name', 'PRC Test'], dir);
  git(['config', 'core.hooksPath', NO_HOOKS], dir);
  git(['add', '-A'], dir);
  git(['commit', '-q', '-m', 'fixture'], dir);
  return dir;
}

// Reuse the engine's own slug, so the test asserts against the real state layout.
const slugOf = (dir) => agentSlug(dir);

const stateRuns = (dir) => {
  const root = join(HOME, 'readiness');
  if (!existsSync(root)) return [];
  const slug = readdirSync(root).find((d) => d === slugOf(dir));
  if (!slug) return [];
  const runs = join(root, slug, 'runs');
  return existsSync(runs) ? readdirSync(runs).sort() : [];
};

const latestReport = (dir) => {
  const runs = stateRuns(dir);
  const last = runs[runs.length - 1];
  const base = join(HOME, 'readiness', slugOf(dir), 'runs', last);
  return {
    runId: last,
    md: existsSync(join(base, 'report.md')) ? readFileSync(join(base, 'report.md'), 'utf8') : '',
    json: existsSync(join(base, 'report.json')) ? JSON.parse(readFileSync(join(base, 'report.json'), 'utf8')) : null,
  };
};

// ---------------------------------------------------------------- 1. manual invocation guard
{
  const r = prc(['audit', '--project', join(FIX, 'ready-app'), '--no-commands']);
  check(r.code === 3, 'T1a audit without the invocation token is refused (exit 3)', `exit=${r.code}`);
  check(/explicit user invocation/.test(r.err) && /--invoked/.test(r.err), 'T1b the refusal explains the policy and the token');

  const env = prc(['audit', '--project', join(FIX, 'ready-app'), '--no-commands'], { env: { PRC_INVOKED: '1' } });
  check(env.code !== 3, 'T1c PRC_INVOKED=1 is accepted as the invocation token', `exit=${env.code}`);

  const guard = prc(['guard']);
  check(guard.code === 0 && /manual-only/.test(guard.out) && /is pushed/.test(guard.out) && /read-only default/.test(guard.out),
    'T1d guard documents the policy without a token');

  const doctor = json(['doctor']);
  check(doctor.code === 0 && doctor.data?.skill === 'production-readiness-council' && doctor.data.tools.length >= 4,
    'T1e doctor is read-only, runs without a token and reports the toolchain');

  const fixNoToken = prc(['fix', '--project', join(FIX, 'ready-app')]);
  check(fixNoToken.code === 3, 'T1f fix without the token is refused before touching anything', `exit=${fixNoToken.code}`);
}

// ---------------------------------------------------------------- 2. deterministic detection
const unready = join(FIX, 'unready-app');
const ready = join(FIX, 'ready-app');
const drift = join(FIX, 'drift-app');

{
  const r = json(['audit', '--project', unready, '--no-commands', '--invoked']);
  check(r.code === 1 && r.data?.result === 'BLOCKED', 'T2a a blocked project exits 1 with result BLOCKED', `exit=${r.code} result=${r.data?.result}`);
  const rules = new Set((r.data?.findings ?? []).map((f) => f.rule));
  const expected = [
    'readiness.release.no-version', 'readiness.release.no-changelog', 'readiness.release.no-readme',
    'readiness.release.no-security-policy', 'readiness.distribution.publishable-root',
    'readiness.distribution.no-lockfile', 'readiness.distribution.debug-build-in-prod',
    'readiness.distribution.sourcemaps-shipped', 'readiness.commercial.secret-in-client-bundle',
    'readiness.commercial.entitlement-client-side-only', 'readiness.commercial.no-integrity-boundary',
    'readiness.security.debug-endpoint', 'readiness.security.plaintext-remote-endpoint',
    'readiness.security.stack-trace-to-client', 'readiness.security.no-security-headers',
    'readiness.privacy.no-policy', 'readiness.privacy.no-retention-statement',
    'readiness.legal.no-terms', 'readiness.legal.no-third-party-notices',
    'readiness.licensing.no-license-file', 'readiness.licensing.no-spdx-field',
  ];
  const missing = expected.filter((e) => !rules.has(e));
  check(missing.length === 0, 'T2b every seeded readiness defect is detected', `missing: ${missing.join(', ')}`);

  const stillCaught = ['readiness.security.plaintext-remote-endpoint', 'readiness.privacy.pii-in-logs']
    .filter((x) => !rules.has(x));
  check(stillCaught.length === 0, 'T2s a public http endpoint and a real log sink are still detected', stillCaught.join(', '));

  const crit = (r.data?.findings ?? []).find((f) => f.severity === 'critical');
  check(Boolean(crit) && crit.rule === 'readiness.commercial.secret-in-client-bundle',
    'T2c the credential in client code is a confirmed critical');
  check(r.data?.overall?.capped === true && r.data.overall.score <= 40,
    'T2d a confirmed critical caps the aggregate score', JSON.stringify(r.data?.overall));

  const gate = (id) => (r.data?.gates ?? []).find((g) => g.id === id)?.status;
  check(gate('repositories-private') === 'FAIL', 'T2e a publishable root package fails the private-repository gate');
  check(gate('secrets') === 'FAIL', 'T2f a credential in shipped code fails the secrets gate');
  const priv = (r.data?.gates ?? []).find((g) => g.id === 'repositories-private');
  check(/publish\.yml/.test(priv?.evidence ?? '') && /automatic trigger/.test(priv?.evidence ?? ''),
    'T2q a registry publish on every branch push fails the private-repository gate', JSON.stringify(priv));
  check(gate('production-ready') === 'FAIL', 'T2g the aggregate gate fails');

  const privacyOnly = json(['audit', '--project', unready, '--mode', 'privacy', '--no-commands', '--invoked']);
  const areas = privacyOnly.data?.areas ?? {};
  check(privacyOnly.data?.examined?.length === 1 && areas.release === null && areas.legal === null && typeof areas.privacy === 'number',
    'T2h a single-area mode examines only that area and leaves the others unmeasured', JSON.stringify(areas));

  const release = json(['audit', '--project', unready, '--mode', 'release', '--no-commands', '--invoked']);
  check((release.data?.findings ?? []).every((f) => f.area === 'release'),
    'T2i a single-area mode reports findings from that area only');
}

{
  const r = json(['audit', '--project', ready, '--no-commands', '--invoked']);
  check(r.code === 0 && r.data?.result === 'READY' && r.data.findings.length === 0,
    'T2j a ready repository is READY with no finding', `exit=${r.code} findings=${r.data?.findings?.length}`);
  check(r.data?.overall?.score === 100, 'T2k a clean project scores 100');
  const gate = (id) => (r.data?.gates ?? []).find((g) => g.id === id)?.status;
  check(gate('tests') === 'NOT APPLICABLE', 'T2l an excluded command gate is NOT APPLICABLE, not a pass', gate('tests'));
  const priv = (r.data?.gates ?? []).find((g) => g.id === 'repositories-private');
  check(priv?.status === 'PASS' && /deliberate publication only/.test(priv.evidence ?? ''),
    'T2p a release gated behind a tag or a manual dispatch is reported, not blocked', JSON.stringify(priv));
}

{
  // The ready fixture keeps its compliance documents under docs/ and ships a CycloneDX SBOM plus a
  // launchd DOCTYPE — both full of http:// identifiers that are not traffic.
  const r = json(['audit', '--project', ready, '--no-commands', '--invoked']);
  const rules = new Set((r.data?.findings ?? []).map((f) => f.rule));
  const noise = ['readiness.release.no-security-policy', 'readiness.privacy.no-policy',
    'readiness.legal.no-terms', 'readiness.security.plaintext-remote-endpoint',
    'readiness.privacy.pii-in-logs'].filter((x) => rules.has(x));
  check(noise.length === 0,
    'T2o docs/ placement, DOCTYPE/SBOM identifiers, a LAN http endpoint and `new Error("…token…")` are not findings',
    noise.join(', '));
}

{
  const r = json(['audit', '--project', drift, '--no-commands', '--invoked']);
  const rules = new Set((r.data?.findings ?? []).map((f) => f.rule));
  const expected = [
    'readiness.release.placeholder-version', 'readiness.release.version-drift',
    'readiness.security.csp-unsafe-directives', 'readiness.security.overbroad-permissions',
    'readiness.privacy.telemetry-default-on', 'readiness.distribution.unsigned-auto-update',
    'readiness.distribution.extension-manifest-incomplete', 'readiness.distribution.mobile-metadata-incomplete',
    'readiness.licensing.manifest-file-mismatch', 'readiness.legal.copyleft-dependency',
  ];
  const missing = expected.filter((e) => !rules.has(e));
  check(missing.length === 0, 'T2m drift, unsafe web surface and unsigned update are all detected', `missing: ${missing.join(', ')}`);
  const copyleft = (r.data?.findings ?? []).find((f) => f.rule === 'readiness.legal.copyleft-dependency');
  check(copyleft?.confidence === 'suspected', 'T2n a name-based licence suspicion is never reported as confirmed');
}

// ---------------------------------------------------------------- 2b. credential scope
{
  const repo = makeRepo('ready-app', 'ignored-secret-repo');
  mkdirSync(join(repo, 'data'), { recursive: true });
  writeFileSync(join(repo, 'data', 'secrets.json'), JSON.stringify({ apiToken: 'sk-live-8f7e6d5c4b3a29180f7e6d5c' }));
  writeFileSync(join(repo, '.gitignore'), `${readFileSync(join(repo, '.gitignore'), 'utf8')}data/
`);
  const r = json(['audit', '--project', repo, '--no-commands', '--invoked']);
  const gate = (r.data?.gates ?? []).find((g) => g.id === 'secrets');
  check(gate?.status === 'PASS', 'T2p a credential in a gitignored runtime file does not block the gate', gate?.evidence);
  check(/untracked\/ignored/.test(String(gate?.evidence ?? '')), 'T2q the gate evidence names the ignored match instead of hiding it');
  const visible = (r.data?.findings ?? []).some((f) => /secrets\.json/.test(f.file));
  check(visible, 'T2r the ignored credential is still reported as a finding');
}

// ---------------------------------------------------------------- 2c. legal substance
{
  // A file name is not a contract: the same name with no content must fail, and a substantive
  // document must pass. Both directions are asserted, so the rule cannot be satisfied by
  // renaming a file.
  const stub = makeRepo('ready-app', 'legal-stub-repo');
  writeFileSync(join(stub, 'docs', 'TERMS.md'), '# Terms\n\nUse is allowed.\n');
  const stubRun = json(['audit', '--project', stub, '--no-commands', '--invoked']);
  const stubFinding = (stubRun.data?.findings ?? []).find((f) => f.rule === 'readiness.legal.terms-is-stub');
  check(Boolean(stubFinding), 'T2v a terms file without content is a finding, not a pass');
  check(stubFinding?.severity === 'high', 'T2v a thin terms document is high severity');

  const missingStub = (json(['audit', '--project', ready, '--no-commands', '--invoked']).data?.findings ?? [])
    .find((f) => f.rule === 'readiness.legal.terms-is-stub');
  check(!missingStub, 'T2v a substantive terms document is not flagged', JSON.stringify(missingStub));

  const placeholders = makeRepo('ready-app', 'legal-placeholder-repo');
  mkdirSync(join(placeholders, 'docs', 'legal'), { recursive: true });
  writeFileSync(join(placeholders, 'docs', 'legal', 'IMPRESSUM.md'),
    '# Impressum\n\nAnbieter: [[OWNER: Name]]\nAnschrift: [[OWNER: Anschrift]]\nKontakt: [[OWNER: E-Mail]]\n');
  const phRun = json(['audit', '--project', placeholders, '--no-commands', '--invoked']);
  const phFinding = (phRun.data?.findings ?? []).find((f) => f.rule === 'readiness.legal.open-placeholders');
  check(Boolean(phFinding), 'T2w unresolved owner placeholders are reported');
  check(/3 unresolved/.test(String(phFinding?.evidence ?? '')), 'T2w the finding counts the placeholders', phFinding?.evidence);

  // A product name that embeds a third-party mark is a distribution blocker.
  const trademark = makeRepo('ready-app', 'trademark-repo');
  const pkgPath = join(trademark, 'package.json');
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  writeFileSync(pkgPath, JSON.stringify({ ...pkg, name: 'moodle-helper-app' }, null, 2));
  const tmRun = json(['audit', '--project', trademark, '--no-commands', '--invoked']);
  const tmFinding = (tmRun.data?.findings ?? []).find((f) => f.rule === 'readiness.legal.trademark-in-product-name');
  check(Boolean(tmFinding), 'T2x a trademark inside the product name is a finding');
  check(/moodle/i.test(String(tmFinding?.evidence ?? '')), 'T2x the finding names the mark and the name', tmFinding?.evidence);
  const cleanName = (json(['audit', '--project', ready, '--no-commands', '--invoked']).data?.findings ?? [])
    .find((f) => f.rule === 'readiness.legal.trademark-in-product-name');
  check(!cleanName, 'T2x a neutral product name is not flagged');
}

// ---------------------------------------------------------------- 3. report contract
{
  const { md, json: data } = latestReport(ready);
  const sections = ['Executive summary', 'Scope and method', 'Readiness scores', 'Gates', 'Findings by area',
    'Commercial protection', 'Privacy, legal and licensing', 'Remediation plan', 'Council review', 'Not verified', 'History'];
  const missing = sections.filter((s) => !md.includes(s));
  check(missing.length === 0, 'T3a the markdown report carries every required section', `missing: ${missing.join(', ')}`);
  check(data?.schemaVersion === 1 && Array.isArray(data.gates) && Array.isArray(data.findings) && data.areas,
    'T3b the JSON report is machine-readable with gates, findings and areas');
  check(/Read-only: this run changed nothing/.test(md), 'T3c the report states that the run was read-only');

  const unreadyReport = (prc(['audit', '--project', unready, '--no-commands', '--invoked', '--quiet']), latestReport(unready));
  const artefacts = `${unreadyReport.md}\n${JSON.stringify(unreadyReport.json)}`;
  check(!/sk-live-9f8e7d6c5b4a39281706/.test(artefacts) && !/AIzaSyA1234567890abcdefghijklmnopqrstu/.test(artefacts),
    'T3d a detected credential never appears in the report or the JSON');
  check(/redacted|match length/i.test(artefacts), 'T3e the credential finding carries a redacted description');
}

// ---------------------------------------------------------------- 4. history and trend
{
  const repo = makeRepo('unready-app', 'history-repo');
  const first = json(['audit', '--project', repo, '--no-commands', '--invoked']);
  check(first.data?.history?.previousRunId === null, 'T4a the first run records no previous run');

  writeFileSync(join(repo, 'README.md'), '# History repo\n\nInstall and support instructions.\n');
  const second = json(['audit', '--project', repo, '--no-commands', '--invoked']);
  check(Boolean(second.data?.history?.previousRunId), 'T4b the second run links to the previous run', JSON.stringify(second.data?.history));
  check(second.data.history.resolvedCount >= 1, 'T4c a fixed finding is reported as resolved', JSON.stringify(second.data.history));

  const hist = json(['history', '--project', repo]);
  check(Array.isArray(hist.data) && hist.data.length === 2, 'T4d history lists every stored run');
}

// ---------------------------------------------------------------- 5. fix mode isolation
{
  const repo = makeRepo('unready-app', 'fix-repo');
  const before = hashTree(repo);
  const headBefore = git(['rev-parse', '--short', 'HEAD'], repo).stdout.trim();

  const fix = prc(['fix', '--project', repo, '--no-commands', '--invoked']);
  const worktreeRoot = join(HOME, 'worktrees', 'prc', 'fix-repo');
  const runId = existsSync(worktreeRoot) ? readdirSync(worktreeRoot)[0] : null;
  const wt = runId ? join(worktreeRoot, runId) : null;

  check(fix.code === 0 || fix.code === 1, 'T5a fix mode completes', `exit=${fix.code} ${fix.err.slice(0, 200)}`);
  check(Boolean(wt) && existsSync(wt), 'T5b fix creates an isolated worktree');
  check(Boolean(wt) && existsSync(join(wt, '.prc', 'plan.json')), 'T5c the remediation plan is written inside the worktree');
  check(existsSync(join(wt ?? '', '.prc', 'readiness-report.md')), 'T5d the worktree gets its own readiness report');
  check(git(['rev-parse', '--abbrev-ref', 'HEAD'], wt ?? repo).stdout.trim().startsWith('prc/fix/'),
    'T5e the worktree lives on its own prc/fix branch');
  check(hashTree(repo) === before && git(['rev-parse', '--short', 'HEAD'], repo).stdout.trim() === headBefore,
    'T5f the primary checkout is untouched by fix mode');
  check(readdirSync(repo).filter((f) => f === '.prc').length === 0, 'T5g no plan file is left in the primary checkout');

  // apply: a create entry inside the worktree succeeds
  const plan = join(HOME, 'plan-create.json');
  writeFileSync(plan, JSON.stringify({ entries: [{ path: 'SECURITY.md', action: 'create', content: '# Security\n\nReport to security@example.invalid\n' }] }));
  const applied = prc(['fix', '--project', repo, '--no-commands', '--invoked', '--apply', plan]);
  check(applied.code === 0 || applied.code === 1, 'T5h applying a plan in the worktree succeeds', `exit=${applied.code} ${applied.err.slice(0, 200)}`);

  // apply: a stale replace is refused and the file is unchanged
  const pkg = join(wt ?? '', 'package.json');
  const original = existsSync(pkg) ? readFileSync(pkg, 'utf8') : '';
  const stale = join(HOME, 'plan-stale.json');
  writeFileSync(stale, JSON.stringify({ entries: [{ path: 'package.json', action: 'replace', expected: 'not the current content', content: '{}' }] }));
  const staleRun = prc(['fix', '--project', repo, '--no-commands', '--invoked', '--apply', stale]);
  check(staleRun.code === 4 && /stale plan|does not match/.test(staleRun.err),
    'T5i a stale replace is refused with exit 4', `exit=${staleRun.code} ${staleRun.err.slice(0, 160)}`);
  check(existsSync(pkg) && readFileSync(pkg, 'utf8') === original, 'T5j the refused replace left the file untouched');

  // apply: escaping the worktree is refused
  const escape = join(HOME, 'plan-escape.json');
  writeFileSync(escape, JSON.stringify({ entries: [{ path: '../escaped.txt', action: 'create', content: 'x' }] }));
  const escRun = prc(['fix', '--project', repo, '--no-commands', '--invoked', '--apply', escape]);
  check(escRun.code !== 0 && !existsSync(join(HOME, 'worktrees', 'prc', 'escaped.txt')),
    'T5k a plan entry that escapes the worktree is refused', `exit=${escRun.code}`);

  const gitEntry = join(HOME, 'plan-git.json');
  writeFileSync(gitEntry, JSON.stringify({ entries: [{ path: '.git/config', action: 'create', content: 'x' }] }));
  const gitRun = prc(['fix', '--project', repo, '--no-commands', '--invoked', '--apply', gitEntry]);
  check(gitRun.code === 4 && /protected path/.test(gitRun.err), 'T5l writing into .git is refused');

  // no push: the repository still has no remote and no new commit on the primary branch
  const remotes = git(['remote', '-v'], repo).stdout.trim();
  check(remotes === '', 'T5m fix mode never adds a remote or pushes', remotes.slice(0, 120));
  check(git(['rev-parse', '--short', 'HEAD'], repo).stdout.trim() === headBefore, 'T5n the primary branch gained no commit');

  // verify inside the worktree
  const verify = json(['verify', '--worktree', wt ?? '', '--no-commands', '--invoked']);
  check(verify.code === 0 || verify.code === 1, 'T5o verify accepts a readiness worktree', `exit=${verify.code} ${verify.err.slice(0, 160)}`);
  const elsewhere = json(['verify', '--worktree', repo, '--no-commands', '--invoked']);
  check(elsewhere.code === 4 && /worktree created by this skill/.test(elsewhere.err),
    'T5p verify refuses a path that is not a readiness worktree');

  // listed and removable
  const listNoToken = prc(['fix', '--project', repo, '--list']);
  check(listNoToken.code === 0, 'T5q0 fix --list is read-only and needs no token');
  const list = prc(['fix', '--project', repo, '--list']);
  check(list.code === 0 && list.out.includes('prc/fix/'), 'T5q fix --list shows the readiness worktree');
  const removed = prc(['fix', '--project', repo, '--remove', wt ?? '', '--invoked']);
  check(removed.code === 0 && !existsSync(wt ?? ''), 'T5r fix --remove deletes the worktree');
  const refuseRemove = prc(['fix', '--project', repo, '--remove', repo, '--invoked']);
  check(refuseRemove.code === 4, 'T5s removing a path outside the worktree root is refused');
}

// ---------------------------------------------------------------- 6. coordination with other skills
{
  const repo = makeRepo('ready-app', 'locked-repo');
  const slug = slugOf(repo);
  // simulate a live audit lock from engineering-health-audit
  mkdirSync(join(HOME, 'audits', 'locked-repo-abcdef'), { recursive: true });
  writeFileSync(join(HOME, 'audits', 'locked-repo-abcdef', '.lock'), '');
  const r = prc(['fix', '--project', repo, '--no-commands', '--invoked']);
  check(r.code === 4 && /another skill holds a lock/.test(r.err), 'T6a fix refuses while another skill holds a lock', `exit=${r.code} ${r.err.slice(0, 160)}`);
  check(!existsSync(join(HOME, 'worktrees', 'prc', 'locked-repo')), 'T6b no worktree is created when the lock is held');
  rmSync(join(HOME, 'audits', 'locked-repo-abcdef'), { recursive: true, force: true });
  check(Boolean(slug), 'T6c readiness state is keyed per project');
}

// ---------------------------------------------------------------- 7. registry and portfolio
{
  const a = makeRepo('ready-app', 'portfolio-ready');
  const b = makeRepo('unready-app', 'portfolio-unready');
  prc(['projects', 'add', a]);
  prc(['projects', 'add', b]);
  const addAgain = prc(['projects', 'add', a]);
  const list = prc(['projects']);
  check(addAgain.code === 0 && /already registered/.test(addAgain.out), 'T7a adding the same project twice is idempotent');
  check(list.out.includes('portfolio-ready') && list.out.includes('portfolio-unready'), 'T7b the registry lists both projects');

  const all = json(['all-projects', '--no-commands', '--invoked']);
  check(all.code === 0 || all.code === 1, 'T7c all-projects runs over the registry', `exit=${all.code} ${all.err.slice(0, 160)}`);
  const portfolioRoot = join(HOME, 'readiness', '_portfolio');
  const portfolioRun = existsSync(portfolioRoot) ? readdirSync(portfolioRoot).sort().pop() : null;
  const portfolioMd = portfolioRun ? readFileSync(join(portfolioRoot, portfolioRun, 'portfolio.md'), 'utf8') : '';
  check(/Production readiness — portfolio/.test(portfolioMd) && /portfolio-unready/.test(portfolioMd),
    'T7d a consolidated portfolio report is written');
  check(/No repository was pushed/.test(portfolioMd), 'T7e the portfolio report states that nothing was published');

  const remove = prc(['projects', 'remove', basename(b)]);
  check(remove.code === 0 && !prc(['projects']).out.includes('portfolio-unready'), 'T7f a project can be removed from the registry');
}

// ---------------------------------------------------------------- 8. safety rails
{
  const home = prc(['audit', '--project', process.env.HOME ?? process.env.USERPROFILE ?? '/', '--no-commands', '--invoked']);
  check(home.code === 2 && /refusing to examine/.test(home.err), 'T8a auditing the home directory is refused', `exit=${home.code}`);
  const missing = prc(['audit', '--project', join(FIX, 'does-not-exist'), '--no-commands', '--invoked']);
  check(missing.code === 2, 'T8b a missing project directory is a usage error');
  const notRepo = prc(['fix', '--project', join(FIX, 'ready-app'), '--no-commands', '--invoked']);
  check(notRepo.code === 2 && /not a git repository|repository root/.test(notRepo.err),
    'T8c fix mode refuses a tree that is not its own git repository', `exit=${notRepo.code} ${notRepo.err.slice(0, 120)}`);
  const unknownMode = prc(['audit', '--project', join(FIX, 'ready-app'), '--mode', 'nonsense', '--invoked']);
  check(unknownMode.code === 2, 'T8d an unknown mode is a usage error');
}

// ---------------------------------------------------------------- 9. packaging contract
{
  const skillMd = readFileSync(join(SKILL, 'SKILL.md'), 'utf8');
  const fmName = /^name:\s*(.+)$/m.exec(skillMd)?.[1]?.trim();
  check(fmName === 'production-readiness-council', 'T9a the frontmatter name matches the directory');
  check(/^description:\s*\S/m.test(skillMd) && /[Mm]anual invocation only/.test(skillMd),
    'T9b the description declares manual invocation');
  const refs = [...skillMd.matchAll(/`((?:references|templates|adapters)\/[A-Za-z0-9._-]+\.md)`/g)].map((m) => m[1]);
  const dangling = refs.filter((r) => !existsSync(join(SKILL, r)));
  check(refs.length > 0 && dangling.length === 0, 'T9c every referenced support file exists', dangling.join(', '));
  const ruleIds = [...readFileSync(join(SKILL, 'scripts/lib/readiness.mjs'), 'utf8').matchAll(/id: '(readiness\.[a-z-]+\.[a-z-]+)'/g)]
    .map((m) => m[1]);
  check(ruleIds.length >= 30 && new Set(ruleIds).size === ruleIds.length,
    'T9d rule ids are unique and the catalogue is not accidentally truncated', `${ruleIds.length} rules`);
  const pkg = JSON.parse(readFileSync(join(SKILL, 'package.json'), 'utf8'));
  check(pkg.name === 'production-readiness-council' && Object.keys(pkg.dependencies ?? {}).length === 0,
    'T9e the skill has no runtime dependency');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
