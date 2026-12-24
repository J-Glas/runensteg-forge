#!/usr/bin/env node
// Acceptance suite for git-publish-council.
// Everything runs in temporary repositories with local bare remotes; no real project
// and no real remote is touched. AGENTS_HOME is redirected to a temp directory.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';

const SKILL = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const CLI = join(SKILL, 'scripts', 'gpc.mjs');
const SANDBOX = mkdtempSync(join(tmpdir(), 'gpc-sandbox-'));
const AGENTS_HOME = join(SANDBOX, 'agents-home');
mkdirSync(AGENTS_HOME, { recursive: true });
const ENV = { ...process.env, AGENTS_HOME };

let pass = 0; let fail = 0;
const ok = (m) => { console.log(`PASS  ${m}`); pass++; };
const bad = (m, extra = '') => { console.log(`FAIL  ${m}${extra ? `  (${extra})` : ''}`); fail++; };
const check = (cond, m, extra) => (cond ? ok(m) : bad(m, extra));

function sh(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', env: ENV, shell: false, timeout: 120000 });
  return { code: r.status, out: r.stdout ?? '', err: r.stderr ?? '' };
}
const git = (cwd, ...args) => sh('git', args, cwd);

function gpc(args, cwd, extraEnv = {}) {
  const r = spawnSync(process.execPath, [CLI, ...args], {
    cwd, encoding: 'utf8', env: { ...ENV, ...extraEnv }, timeout: 300000,
  });
  return { code: r.status, out: r.stdout ?? '', err: r.stderr ?? '' };
}
const json = (r) => { try { return JSON.parse(r.out.slice(r.out.indexOf('{'))); } catch { return null; } };

let counter = 0;
function newRepo({ branch = 'main', remote = false, name = null } = {}) {
  counter += 1;
  const dir = join(SANDBOX, name ?? `repo-${counter}`);
  mkdirSync(dir, { recursive: true });
  git(dir, 'init', '-q', '-b', branch);
  git(dir, 'config', 'user.email', 'test@example.com');
  git(dir, 'config', 'user.name', 'Test Runner');
  git(dir, 'config', 'commit.gpgsign', 'false');
  writeFileSync(join(dir, 'README.md'), '# fixture\n');
  git(dir, 'add', 'README.md');
  git(dir, 'commit', '-qm', 'chore(repo): initial commit');
  if (remote) {
    const bare = join(SANDBOX, `${name ?? `repo-${counter}`}-remote.git`);
    // HEAD must point at the branch we actually use, otherwise a clone of the bare
    // remote checks out nothing and cannot push (that produced a false "divergence" pass).
    sh('git', ['init', '-q', '--bare', '-b', branch, bare], SANDBOX);
    git(dir, 'remote', 'add', 'origin', bare);
  }
  return dir;
}
/** Fake credentials are built at runtime so the repository never stores a literal. */
const fakeAwsKey = () => ['AKIA', 'QX7Z', 'R4T2', 'LMN8', 'P3VB'].join('');
const fakePassword = () => ['prod', 'secret', 'value', '123'].join('-');
const fakeToken = () => ['abcdef', '123456', '7890'].join('');
const write = (dir, rel, content) => {
  const p = join(dir, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, content, 'utf8');
};
const head = (dir) => git(dir, 'rev-parse', 'HEAD').out.trim();
const commitCount = (dir) => Number(git(dir, 'rev-list', '--count', 'HEAD').out.trim());
const runOf = (dir) => {
  const base = join(AGENTS_HOME, 'publications');
  if (!existsSync(base)) return null;
  const slug = readdirSync(base).find((d) => d !== '_portfolio' && d.includes(dir.split(/[\\/]/).pop().toLowerCase()));
  if (!slug) return null;
  const runs = join(base, slug, 'runs');
  if (!existsSync(runs)) return null;
  const ids = readdirSync(runs).sort();
  return ids.length ? JSON.parse(readFileSync(join(runs, ids[ids.length - 1], 'run.json'), 'utf8')) : null;
};
const reportOf = (dir) => {
  const base = join(AGENTS_HOME, 'publications');
  const slug = readdirSync(base).find((d) => d !== '_portfolio' && d.includes(dir.split(/[\\/]/).pop().toLowerCase()));
  const runs = join(base, slug, 'runs');
  const ids = readdirSync(runs).sort();
  return readFileSync(join(runs, ids[ids.length - 1], 'report.md'), 'utf8');
};

// ---------------------------------------------------------------- T1 invocation guard
{
  const repo = newRepo();
  write(repo, 'src/a.js', 'export const a = 1;\n');
  const push = gpc(['push', '--project', repo], repo);
  check(push.code === 3, 'T1a push without an invocation token is refused (exit 3)', `exit=${push.code}`);
  check(/explicit user invocation/.test(push.err), 'T1b the refusal explains the manual-invocation policy');
  const commit = gpc(['commit', '--project', repo], repo);
  check(commit.code === 3, 'T1c commit without a token is refused');
  const review = gpc(['review', '--project', repo], repo);
  check(review.code === 0, 'T1d review is read-only and needs no token', `exit=${review.code}`);
  check(commitCount(repo) === 1, 'T1e no commit was created by the refused runs');
}

// ---------------------------------------------------------------- T2 clean repo, nothing to commit
{
  const repo = newRepo();
  const r = gpc(['review', '--project', repo, '--json'], repo);
  const out = json(r);
  check(r.code === 0 && out?.result === 'REVIEWED', 'T2a clean repository reviews as REVIEWED');
  const c = gpc(['commit', '--project', repo, '--invoked', '--json'], repo);
  const run = runOf(repo);
  check(c.code === 0 && (run?.commits ?? []).length === 0, 'T2b commit mode on a clean tree creates no commit');
  check(commitCount(repo) === 1, 'T2c HEAD unchanged on a clean tree');
}

// ---------------------------------------------------------------- T3 unrelated changes split into commits
{
  const repo = newRepo();
  write(repo, 'src/api/handler.js', 'export const handler = () => 1;\n');
  write(repo, 'src/api/util.js', 'export const util = () => 2;\n');
  write(repo, 'tests/handler.test.js', 'test("x", () => expect(1).toBe(1));\n');
  write(repo, 'docs/usage.md', '# usage\n');
  write(repo, '.github/workflows/ci.yml', 'name: ci\non: push\n');
  const r = gpc(['commit', '--project', repo, '--invoked', '--skip-commands', '--json'], repo);
  const run = runOf(repo);
  const types = (run?.commits ?? []).map((c) => c.subject.split('(')[0]);
  check(r.code === 0, 'T3a commit mode succeeds on publishable changes', `exit=${r.code} ${r.err.slice(0, 200)}`);
  check((run?.commits ?? []).length >= 4, 'T3b unrelated changes are split into separate commits', `${(run?.commits ?? []).length} commits`);
  check(new Set(types).size === types.length, 'T3c each commit has its own type (atomic by kind)', types.join(','));
  const ciCommit = (run?.commits ?? []).find((c) => c.subject.startsWith('ci('));
  const testCommit = (run?.commits ?? []).find((c) => c.subject.startsWith('test('));
  check(Boolean(ciCommit) && Boolean(testCommit), 'T3d ci and test changes get their own commits');
}

// ---------------------------------------------------------------- T4 temp artefacts stay local
{
  const repo = newRepo();
  write(repo, 'src/app.js', 'export const app = 1;\n');
  write(repo, 'debug.log', 'noise\n');
  write(repo, 'node_modules/pkg/index.js', 'x\n');
  write(repo, 'dist/bundle.js', 'built\n');
  const r = gpc(['commit', '--project', repo, '--invoked', '--skip-commands', '--json'], repo);
  const run = runOf(repo);
  const committed = git(repo, 'show', '--pretty=format:', '--name-only', 'HEAD').out.split('\n').map((s) => s.trim());
  check(r.code === 0, 'T4a publishable change is committed', `exit=${r.code}`);
  check(!committed.includes('debug.log') && !committed.includes('dist/bundle.js'), 'T4b build output and logs are not committed');
  check(!committed.some((f) => f.startsWith('node_modules/')), 'T4c dependencies are not committed');
  const excluded = (run?.scope?.excluded ?? []).map((e) => e.file);
  check(excluded.includes('debug.log') && excluded.includes('dist/bundle.js'), 'T4d excluded files are reported with a reason');
  check(existsSync(join(repo, 'debug.log')), 'T4e excluded files are left untouched on disk');
}

// ---------------------------------------------------------------- T5 staged credential blocks publication
{
  const repo = newRepo();
  write(repo, 'src/ok.js', 'export const ok = 1;\n');
  write(repo, '.env', 'DATABASE_PASSWORD=prod-secret-value-123\n');
  git(repo, 'add', '.env', 'src/ok.js');
  const r = gpc(['commit', '--project', repo, '--invoked', '--skip-commands', '--json'], repo);
  const run = runOf(repo);
  check(r.code === 1, 'T5a a staged .env blocks publication (exit 1)', `exit=${r.code}`);
  check((run?.blockers ?? []).some((b) => /prohibited-file/.test(b)), 'T5b the blocker names the prohibited file');
  check(commitCount(repo) === 1, 'T5c nothing was committed');
  check(!JSON.stringify(run).includes(fakePassword()) && !reportOf(repo).includes(fakePassword()),
    'T5d the credential value never reaches the report');
}

// ---------------------------------------------------------------- T6 secret in unpublished history blocks
{
  const repo = newRepo();
  write(repo, 'src/creds.js', `export const KEY = "${fakeAwsKey()}";\n`);
  git(repo, 'add', 'src/creds.js');
  git(repo, 'commit', '-qm', 'feat(creds): add key');
  write(repo, 'src/more.js', 'export const more = 1;\n');
  const r = gpc(['commit', '--project', repo, '--invoked', '--skip-commands', '--json'], repo);
  const run = runOf(repo);
  const gate = (id) => (run?.gates ?? []).find((g) => g.id === id)?.status;
  check(gate('secrets-history') === 'FAIL', 'T6a a credential in unpublished history fails the history gate', gate('secrets-history'));
  check(r.code === 1, 'T6b publication is blocked while the secret is in outgoing history');
  check((run?.risks ?? []).some((x) => /rotate/i.test(x)), 'T6c the report recommends rotation rather than a history rewrite');
  check(commitCount(repo) === 2, 'T6d no new commit was created');
}

// ---------------------------------------------------------------- T7 failing tests block the commit
{
  const repo = newRepo();
  write(repo, 'package.json', JSON.stringify({ name: 'f', scripts: { test: 'node -e "process.exit(1)"' } }, null, 2));
  write(repo, 'src/x.js', 'export const x = 1;\n');
  const r = gpc(['commit', '--project', repo, '--invoked', '--json'], repo);
  const run = runOf(repo);
  const gate = (id) => (run?.gates ?? []).find((g) => g.id === id)?.status;
  check(gate('tests') === 'FAIL', 'T7a a failing test command fails the tests gate', gate('tests'));
  check(r.code === 1, 'T7b the commit is blocked');
  check(commitCount(repo) === 1, 'T7c nothing was committed');
  check(!(run?.commits ?? []).length, 'T7d no commit is reported');
}

// ---------------------------------------------------------------- T8 unknown remote is never used
{
  const repo = newRepo({ remote: true });
  write(repo, 'src/a.js', 'export const a = 1;\n');
  const r = gpc(['push', '--project', repo, '--invoked', '--remote', 'secret-mirror', '--skip-commands', '--json'], repo);
  const run = runOf(repo);
  const gate = (id) => (run?.gates ?? []).find((g) => g.id === id)?.status;
  check(gate('remote') === 'FAIL', 'T8a an unconfigured remote fails the remote gate', gate('remote'));
  check(r.code === 5 && !run?.push, 'T8b nothing was pushed to an unknown remote', `exit=${r.code}`);
  check((run?.commits ?? []).length === 1, 'T8c the local commit still happened (push-only blocker)');
}

// ---------------------------------------------------------------- T9 local-only repository
{
  const repo = newRepo();
  write(repo, 'src/a.js', 'export const a = 1;\n');
  const r = gpc(['push', '--project', repo, '--invoked', '--skip-commands', '--json'], repo);
  const run = runOf(repo);
  check(run?.result === 'COMMITTED', 'T9a a repository without a remote is committed but never published', run?.result);
  check(!run?.push, 'T9b no push was attempted');
  check((run?.risks ?? []).some((x) => /local-only/i.test(x)), 'T9c the report says why nothing was pushed');
}

// ---------------------------------------------------------------- T10 successful push + remote verification
{
  const repo = newRepo({ remote: true });
  write(repo, 'src/feature.js', 'export const feature = () => 42;\n');
  const r = gpc(['push', '--project', repo, '--invoked', '--skip-commands', '--json'], repo);
  const run = runOf(repo);
  const local = head(repo);
  const remoteSha = git(repo, 'ls-remote', 'origin', 'refs/heads/main').out.split(/\s+/)[0];
  check(r.code === 0, 'T10a push succeeds to the authorised test remote', `exit=${r.code} ${r.err.slice(0, 200)}`);
  check(run?.result === 'PUSHED', 'T10b the result is PUSHED', run?.result);
  check(run?.push?.verify?.verified === true, 'T10c the remote is verified by ls-remote, not assumed');
  check(remoteSha === local, 'T10d the remote holds the local HEAD');
  const v = gpc(['verify', '--project', repo, '--json'], repo);
  check(v.code === 0 && json(v)?.published === true, 'T10e verify confirms the published state');
}

// ---------------------------------------------------------------- T11 rejected push is reported honestly
{
  const repo = newRepo({ remote: true });
  const bare = git(repo, 'remote', 'get-url', 'origin').out.trim();
  mkdirSync(join(bare, 'hooks'), { recursive: true });
  writeFileSync(join(bare, 'hooks', 'pre-receive'), '#!/bin/sh\necho "policy: rejected" >&2\nexit 1\n', 'utf8');
  sh('chmod', ['+x', join(bare, 'hooks', 'pre-receive')], bare);
  write(repo, 'src/a.js', 'export const a = 1;\n');
  const r = gpc(['push', '--project', repo, '--invoked', '--skip-commands', '--json'], repo);
  const run = runOf(repo);
  check(r.code === 1, 'T11a a rejected push is a failure, not a success', `exit=${r.code}`);
  check(run?.result === 'FAILED', 'T11b the result is FAILED', run?.result);
  check(!run?.push?.verify, 'T11c no remote verification is claimed after a rejected push');
  check((run?.nextActions ?? []).some((x) => /force-push|reconcile/i.test(x)), 'T11d the next action forbids force-pushing');
}

// ---------------------------------------------------------------- T12 divergence stops the push
{
  const repo = newRepo({ remote: true });
  write(repo, 'src/a.js', 'export const a = 1;\n');
  gpc(['push', '--project', repo, '--invoked', '--skip-commands', '--quiet'], repo);
  // second clone advances the remote
  const other = join(SANDBOX, 'other-clone');
  sh('git', ['clone', '-q', git(repo, 'remote', 'get-url', 'origin').out.trim(), other], SANDBOX);
  git(other, 'config', 'user.email', 'o@example.com');
  git(other, 'config', 'user.name', 'Other');
  write(other, 'src/other.js', 'export const other = 1;\n');
  git(other, 'add', '-A');
  git(other, 'commit', '-qm', 'feat(other): remote advances');
  git(other, 'push', '-q', 'origin', 'main');
  // local diverges
  write(repo, 'src/local.js', 'export const local = 1;\n');
  const r = gpc(['push', '--project', repo, '--invoked', '--skip-commands', '--json'], repo);
  const run = runOf(repo);
  const gate = (id) => (run?.gates ?? []).find((g) => g.id === id)?.status;
  check(gate('divergence') === 'FAIL', 'T12a upstream divergence is detected (FAIL)', gate('divergence'));
  check(r.code === 5, 'T12b the push does not happen (exit 5: committed, not pushed)', `exit=${r.code}`);
  check(!run?.push, 'T12c no push was attempted onto diverged history');
  check((run?.commits ?? []).length === 1, 'T12d the local commit is still created');
  // reconcile by fast-forward merge, then push must work
  git(repo, 'merge', '--no-edit', '-q', 'origin/main');
  const r2 = gpc(['push', '--project', repo, '--invoked', '--skip-commands', '--json'], repo);
  check(r2.code === 0, 'T12e after an explicit reconciliation the push succeeds', `exit=${r2.code}`);
}

// ---------------------------------------------------------------- T13 existing staged user work survives
{
  const repo = newRepo();
  write(repo, 'notes.log', 'user scratch\n');
  git(repo, 'add', 'notes.log');       // pre-staged by the user, and it is excludable
  write(repo, 'src/app.js', 'export const app = 1;\n');
  const r = gpc(['commit', '--project', repo, '--invoked', '--skip-commands', '--json'], repo);
  const status = git(repo, 'status', '--porcelain').out;
  const committed = git(repo, 'show', '--pretty=format:', '--name-only', 'HEAD').out.split('\n').map((s) => s.trim());
  check(r.code === 0, 'T13a commit succeeds with unrelated staged work present', `exit=${r.code}`);
  check(!committed.includes('notes.log'), 'T13b the user staged file is not pulled into the commit');
  check(/^A\s+notes\.log/m.test(status), 'T13c the user staged file is still staged afterwards', status.trim());
}

// ---------------------------------------------------------------- T14 plan refinement + message rules
{
  const repo = newRepo();
  write(repo, 'src/one.js', 'export const one = 1;\n');
  write(repo, 'src/two.js', 'export const two = 2;\n');
  const planFile = join(SANDBOX, 'plan.json');
  const p = gpc(['plan', '--project', repo, '--out', planFile], repo);
  check(p.code === 0 && existsSync(planFile), 'T14a plan mode writes a plan file');
  const plan = JSON.parse(readFileSync(planFile, 'utf8'));

  const generic = JSON.parse(JSON.stringify(plan));
  generic.commits.forEach((c) => { c.message = 'chore(src): update'; });
  writeFileSync(planFile, JSON.stringify(generic), 'utf8');
  const g = gpc(['commit', '--project', repo, '--invoked', '--skip-commands', '--plan', planFile, '--json'], repo);
  check(g.code === 1, 'T14b a generic message is rejected', `exit=${g.code}`);
  check(listOfBlockers(repo).some((b) => /too generic|not a Conventional Commit/.test(b)), 'T14c the blocker explains the message rule');

  const refined = JSON.parse(JSON.stringify(plan));
  refined.commits[0].message = 'feat(src): add the first capability';
  refined.commits.forEach((c, i) => { if (i > 0) c.message = `feat(src): add capability number ${i + 1}`; });
  writeFileSync(planFile, JSON.stringify(refined), 'utf8');
  const okRun = gpc(['commit', '--project', repo, '--invoked', '--skip-commands', '--plan', planFile, '--json'], repo);
  const run = runOf(repo);
  check(okRun.code === 0, 'T14d a refined conventional plan is accepted', `exit=${okRun.code} ${okRun.err.slice(0, 200)}`);
  check(run?.plan?.quality === 'refined', 'T14e the report records that the plan was refined');
  check((run?.commits ?? []).every((c) => /^(feat|fix|refactor|perf|test|docs|build|ci|chore|style|revert)(\(|!|:)/.test(c.subject)),
    'T14f every created commit follows Conventional Commits');
}

function listOfBlockers(repo) {
  const run = runOf(repo);
  return run?.blockers ?? [];
}

// ---------------------------------------------------------------- T15 stale plan is rejected
{
  const repo = newRepo();
  write(repo, 'src/a.js', 'export const a = 1;\n');
  const planFile = join(SANDBOX, 'stale-plan.json');
  gpc(['plan', '--project', repo, '--out', planFile], repo);
  write(repo, 'src/b.js', 'export const b = 2;\n'); // appears after the plan was written
  const plan = JSON.parse(readFileSync(planFile, 'utf8'));
  plan.commits.forEach((c) => { c.message = 'feat(src): add the planned capability'; });
  writeFileSync(planFile, JSON.stringify(plan), 'utf8');
  const r = gpc(['commit', '--project', repo, '--invoked', '--skip-commands', '--plan', planFile, '--json'], repo);
  check(r.code === 1, 'T15a a plan that no longer matches the tree is blocked', `exit=${r.code}`);
  check(listOfBlockers(repo).some((b) => /does not match the working tree/.test(b)), 'T15b the blocker names the concurrent change');
}

// ---------------------------------------------------------------- T16 lock: concurrent publisher
{
  const repo = newRepo();
  write(repo, 'src/a.js', 'export const a = 1;\n');
  mkdirSync(join(repo, '.git'), { recursive: true });
  writeFileSync(join(repo, '.git', 'gpc.lock'), JSON.stringify({ pid: 999999, at: new Date().toISOString() }), 'utf8');
  const r = gpc(['commit', '--project', repo, '--invoked', '--skip-commands', '--json'], repo);
  check(r.code === 4 && /SKIPPED|skipped/.test(r.err + r.out), 'T16a a held cooperative lock makes the publisher skip (exit 4)', `exit=${r.code}`);
  check(commitCount(repo) === 1, 'T16b no commit was created while the lock was held');
  rmSync(join(repo, '.git', 'gpc.lock'), { force: true });
  const r2 = gpc(['commit', '--project', repo, '--invoked', '--skip-commands', '--json'], repo);
  check(r2.code === 0, 'T16c the run proceeds once the lock is gone', `exit=${r2.code}`);
}

// ---------------------------------------------------------------- T17 merge conflict state
{
  const repo = newRepo();
  git(repo, 'checkout', '-q', '-b', 'side');
  write(repo, 'src/conflict.js', 'line from side\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-qm', 'feat(side): side change');
  git(repo, 'checkout', '-q', 'main');
  write(repo, 'src/conflict.js', 'line from main\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-qm', 'feat(main): main change');
  git(repo, 'merge', 'side');  // conflicts on purpose
  const r = gpc(['review', '--project', repo, '--json'], repo);
  const run = runOf(repo);
  const gate = (id) => (run?.gates ?? []).find((g) => g.id === id)?.status;
  check(gate('conflicts') === 'FAIL', 'T17a an unresolved merge state fails the conflicts gate', gate('conflicts'));
  check(r.code === 1 && run?.result === 'BLOCKED', 'T17b publication is blocked during a merge conflict');
}

// ---------------------------------------------------------------- T18 portfolio run
{
  const a = newRepo({ name: 'portfolio-a', remote: true });
  const b = newRepo({ name: 'portfolio-b' });          // local-only -> must be skipped for push
  write(a, 'src/a.js', 'export const a = 1;\n');
  write(b, 'src/b.js', 'export const b = 1;\n');
  writeFileSync(join(AGENTS_HOME, 'projects.json'), JSON.stringify({
    version: 1,
    projects: [
      { name: 'portfolio-a', path: a, enabled: true },
      { name: 'portfolio-b', path: b, enabled: true },
      { name: 'missing', path: join(SANDBOX, 'does-not-exist'), enabled: true },
    ],
  }), 'utf8');
  const r = gpc(['all-projects', 'push', '--invoked', '--skip-commands', '--json'], SANDBOX);
  check(r.code === 0, 'T18a portfolio push completes', `exit=${r.code}`);
  const portfolios = join(AGENTS_HOME, 'publications', '_portfolio');
  const files = existsSync(portfolios) ? readdirSync(portfolios).filter((f) => f.endsWith('.md')) : [];
  check(files.length === 1, 'T18b a consolidated portfolio report is written');
  const md = files.length ? readFileSync(join(portfolios, files[0]), 'utf8') : '';
  check(/portfolio-a/.test(md) && /portfolio-b/.test(md), 'T18c every registered repository appears in the portfolio');
  check(/local-only/i.test(md), 'T18d the local-only repository is reported as skipped, not published');
  check(commitCount(a) === 2, 'T18e the publishable repository received its commit');
}

// ---------------------------------------------------------------- T19 repository with no changes / non-repo
{
  const notRepo = join(SANDBOX, 'plain-dir');
  mkdirSync(notRepo, { recursive: true });
  const r = gpc(['review', '--project', notRepo], notRepo);
  check(r.code === 2, 'T19a a non-repository is rejected with a usage error', `exit=${r.code}`);
  const missing = gpc(['review', '--project', join(SANDBOX, 'nope')], SANDBOX);
  check(missing.code === 2, 'T19b a missing path is rejected');
}

// ---------------------------------------------------------------- T20 skill packaging + integration
{
  const skillMd = readFileSync(join(SKILL, 'SKILL.md'), 'utf8').split(String.fromCharCode(13)).join('');
  const fm = skillMd.match(/^---\n([\s\S]*?)\n---/);
  check(Boolean(fm), 'T20a SKILL.md has YAML frontmatter');
  check(/^name: git-publish-council$/m.test(fm?.[1] ?? ''), 'T20b frontmatter name matches the directory');
  const desc = /^description:[ \t]*(.+)$/m.exec(fm?.[1] ?? '')?.[1] ?? '';
  check(desc.length > 40 && desc.length <= 1024, 'T20c the description is within the Agent Skills limit', `${desc.length} chars`);
  check(/manual/i.test(desc) && /only/i.test(desc), 'T20d the description states manual-only invocation');
  for (const f of ['references/git-workflow.md', 'references/frameworks.md', 'references/security-gates.md',
    'references/commit-conventions.md', 'references/branch-strategies.md', 'references/release-readiness.md',
    'references/concurrency.md', 'templates/publication-report.md', 'templates/portfolio-report.md']) {
    check(existsSync(join(SKILL, f)), `T20e ${f} exists`);
  }
  const engine = readFileSync(CLI, 'utf8');
  check(!/fetch\(|openai|anthropic|api\.mistral/i.test(engine), 'T20f the engine makes no model or provider calls of its own');
  check(!/--force|--no-verify\b/.test(engine), 'T20g the engine contains no force-push or hook-bypass code');
  check(/ai-council/.test(skillMd), 'T20h the skill points at the existing AI Council instead of a new one');
  check(/engineering-health-audit/.test(skillMd), 'T20i the skill reuses engineering-health-audit');
  check(/codeguard/i.test(skillMd), 'T20j the skill reuses Project CodeGuard');
  const blocked = runOf(newRepo({ name: 'council-ref' }));
  void blocked;
}

// ---------------------------------------------------------------- T21 blocked runs point at the Council
{
  const repo = newRepo();
  write(repo, '.env', 'TOKEN=abcdef1234567890\n');
  const r = gpc(['review', '--project', repo, '--json'], repo);
  const run = runOf(repo);
  check(r.code === 1, 'T21a a blocked review exits 1');
  check((run?.nextActions ?? []).some((x) => /AI Council/i.test(x)), 'T21b a contested decision routes to the AI Council');
}

// ---------------------------------------------------------------- T22 remote URL credentials are redacted
{
  const repo = newRepo({ remote: true });
  git(repo, 'remote', 'set-url', 'origin', 'https://user:supersecretpat@example.invalid/x.git');
  const r = gpc(['review', '--project', repo, '--json'], repo);
  const out = json(r);
  check(out && !/supersecretpat/.test(r.out), 'T22a a credential in the remote URL never reaches stdout');
  const run = runOf(repo);
  check(!/supersecretpat/.test(JSON.stringify(run)), 'T22b nor the run record');
  check((run?.repo?.remotes ?? []).some((rm) => /credentials-redacted/.test(rm.pushUrl)), 'T22c the URL is shown redacted');
}

// ---------------------------------------------------------------- T23 idempotent re-run
{
  const repo = newRepo({ remote: true });
  write(repo, 'src/a.js', 'export const a = 1;\n');
  gpc(['push', '--project', repo, '--invoked', '--skip-commands', '--quiet'], repo);
  const before = head(repo);
  const r = gpc(['push', '--project', repo, '--invoked', '--skip-commands', '--json'], repo);
  const run = runOf(repo);
  check(r.code === 0 && head(repo) === before, 'T23a a second run with nothing to publish changes nothing');
  check((run?.commits ?? []).length === 0, 'T23b no empty commit is created');
}

rmSync(SANDBOX, { recursive: true, force: true });
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
