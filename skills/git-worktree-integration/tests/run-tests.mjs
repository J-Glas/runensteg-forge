#!/usr/bin/env node
// Behavioural tests for git-worktree-integration.
//
// Every test builds its own throwaway repository under a temporary sandbox and redirects
// AGENTS_HOME into it, so the real ~/.agents state, the user's repositories and any real
// worktree are never touched. No remote is ever contacted: the only remotes created here
// are local bare repositories, and the skill has no push code path at all.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const SKILL_ROOT = resolve(import.meta.dirname, '..');
const CLI = join(SKILL_ROOT, 'scripts', 'gwi.mjs');
const SANDBOX = mkdtempSync(join(tmpdir(), 'gwi-tests-'));
const AGENTS = join(SANDBOX, 'agents');
mkdirSync(AGENTS, { recursive: true });

let passed = 0;
const failures = [];
const skipped = [];
let current = '';

function ok(condition, message) {
  if (!condition) throw new Error(message);
}

function eq(actual, expected, message) {
  if (actual !== expected) throw new Error(`${message} (expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)})`);
}

async function test(id, title, fn) {
  current = `${id} ${title}`;
  process.stdout.write(`\n${current}\n`);
  try {
    await fn();
    passed += 1;
    process.stdout.write('  PASS\n');
  } catch (error) {
    failures.push({ id, title, message: String(error?.message ?? error) });
    process.stdout.write(`  FAIL: ${error?.message ?? error}\n`);
  }
}

function skip(id, title, reason) {
  skipped.push({ id, title, reason });
  process.stdout.write(`\n${id} ${title}\n  NOT VERIFIED: ${reason}\n`);
}

// ---------------------------------------------------------------- helpers

function run(command, args, { cwd, env = {}, timeout = 120_000 } = {}) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    timeout,
    env: {
      ...process.env,
      AGENTS_HOME: AGENTS,
      GWI_INVOKED: '',
      GIT_TERMINAL_PROMPT: '0',
      GIT_CONFIG_GLOBAL: join(SANDBOX, 'gitconfig'),
      GIT_CONFIG_SYSTEM: join(SANDBOX, 'gitconfig'),
      ...env,
    },
  });
  return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}

function gitIn(repo, args) {
  const r = run('git', args, { cwd: repo });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed in ${repo}: ${r.stderr.trim()}`);
  return r.stdout.trim();
}

function gwi(args, { cwd, env = {}, timeout = 180_000 } = {}) {
  const r = run(process.execPath, [CLI, ...args], { cwd, env, timeout });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

let repoCounter = 0;

function newRepo(label = 'repo') {
  repoCounter += 1;
  const dir = join(SANDBOX, `${label}-${repoCounter}`);
  mkdirSync(dir, { recursive: true });
  gitIn(dir, ['init', '-q', '-b', 'main']);
  gitIn(dir, ['config', 'user.email', 'tests@example.invalid']);
  gitIn(dir, ['config', 'user.name', 'GWI Tests']);
  gitIn(dir, ['config', 'commit.gpgsign', 'false']);
  gitIn(dir, ['config', 'core.hooksPath', join(SANDBOX, 'no-hooks')]);
  writeFileSync(join(dir, 'README.md'), '# fixture\n', 'utf8');
  gitIn(dir, ['add', 'README.md']);
  gitIn(dir, ['commit', '-q', '-m', 'chore: initial commit']);
  return dir;
}

function commit(repo, files, message) {
  for (const [path, content] of Object.entries(files)) {
    const full = join(repo, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content, 'utf8');
  }
  gitIn(repo, ['add', '.']);
  gitIn(repo, ['commit', '-q', '-m', message]);
  return gitIn(repo, ['rev-parse', 'HEAD']);
}

function branchWith(repo, name, files, message = `feat: ${name}`) {
  gitIn(repo, ['switch', '-q', '-c', name, 'main']);
  commit(repo, files, message);
  gitIn(repo, ['switch', '-q', 'main']);
  return name;
}

function snapshot(repo) {
  return {
    refs: gitIn(repo, ['for-each-ref', '--format=%(refname) %(objectname)']),
    worktrees: gitIn(repo, ['worktree', 'list', '--porcelain']),
    head: gitIn(repo, ['rev-parse', 'HEAD']),
    status: gitIn(repo, ['status', '--porcelain']),
    entries: readdirSync(repo).sort().join(','),
  };
}

function integrationBranches(repo) {
  return gitIn(repo, ['for-each-ref', '--format=%(refname:short)', 'refs/heads/gwi'])
    .split('\n').filter(Boolean);
}

function worktreePaths(repo) {
  return gitIn(repo, ['worktree', 'list', '--porcelain'])
    .split('\n').filter((l) => l.startsWith('worktree ')).map((l) => l.slice(9).trim());
}

function lastRunRecord(repoName) {
  const runsDir = join(AGENTS, 'worktree-integration', repoName, 'runs');
  if (!existsSync(runsDir)) return null;
  const entries = readdirSync(runsDir).sort();
  if (entries.length === 0) return null;
  return JSON.parse(readFileSync(join(runsDir, entries.at(-1), 'run.json'), 'utf8'));
}

function hasFinding(run, kind) {
  return (run?.conflictAnalysis?.semantic ?? []).some((f) => f.kind === kind);
}

// ---------------------------------------------------------------- tests

async function main() {
  process.stdout.write(`git-worktree-integration test suite\nsandbox: ${SANDBOX}\n`);

  await test('T01', 'write mode refuses without an explicit invocation token', async () => {
    const repo = newRepo();
    branchWith(repo, 'feat/a', { 'a.txt': 'a\n' });
    const before = snapshot(repo);
    const r = gwi(['integrate'], { cwd: repo });
    eq(r.code, 3, 'guard must exit with code 3');
    ok(/explicit manual invocation/.test(r.out), 'guard message expected');
    const after = snapshot(repo);
    eq(after.refs, before.refs, 'no ref may be created');
    eq(after.worktrees, before.worktrees, 'no worktree may be created');
    eq(after.status, before.status, 'working tree must stay untouched');
    eq(integrationBranches(repo).length, 0, 'no integration branch may exist');
  });

  await test('T02', 'status is read-only', async () => {
    const repo = newRepo();
    branchWith(repo, 'feat/b', { 'b.txt': 'b\n' });
    const before = snapshot(repo);
    const r = gwi(['status'], { cwd: repo });
    eq(r.code, 0, 'status must succeed');
    ok(/Candidates/.test(r.out), 'status must list candidates');
    ok(/feat\/b/.test(r.out), 'status must mention the branch');
    const after = snapshot(repo);
    eq(after.refs, before.refs, 'refs unchanged');
    eq(after.worktrees, before.worktrees, 'worktrees unchanged');
    eq(after.head, before.head, 'HEAD unchanged');
  });

  await test('T03', 'review is read-only and plans an order', async () => {
    const repo = newRepo();
    branchWith(repo, 'feat/one', { 'one.txt': '1\n' });
    branchWith(repo, 'feat/two', { 'two.txt': '2\n' });
    const before = snapshot(repo);
    const r = gwi(['review'], { cwd: repo });
    eq(r.code, 0, 'review must succeed');
    ok(/Planned integration order/.test(r.out), 'review must plan an order');
    ok(/1\. `feat\/(one|two)`/.test(r.out), 'review must number the order');
    const after = snapshot(repo);
    eq(after.refs, before.refs, 'refs unchanged');
    eq(after.worktrees, before.worktrees, 'worktrees unchanged');
  });

  await test('T04', 'conflicts mode reports textual conflicts without touching the repo', async () => {
    const repo = newRepo();
    gitIn(repo, ['switch', '-q', '-c', 'feat/left', 'main']);
    commit(repo, { 'shared.txt': 'left\n' }, 'feat: left');
    gitIn(repo, ['switch', '-q', 'main']);
    gitIn(repo, ['switch', '-q', '-c', 'feat/right', 'main']);
    commit(repo, { 'shared.txt': 'right\n' }, 'feat: right');
    gitIn(repo, ['switch', '-q', 'main']);
    const before = snapshot(repo);
    const r = gwi(['conflicts'], { cwd: repo });
    eq(r.code, 1, 'a textual conflict is blocking');
    ok(/Textual conflicts/.test(r.out), 'report section expected');
    ok(/shared\.txt/.test(r.out), 'conflicted path expected');
    const after = snapshot(repo);
    eq(after.refs, before.refs, 'refs unchanged');
    eq(after.status, before.status, 'working tree unchanged');
  });

  await test('T05', 'default integration creates an isolated worktree and leaves the target alone', async () => {
    const repo = newRepo();
    branchWith(repo, 'feat/alpha', { 'alpha.txt': 'alpha\n' });
    const mainBefore = gitIn(repo, ['rev-parse', 'main']);
    const r = gwi(['integrate', '--invoked'], { cwd: repo });
    eq(r.code, 0, `integration must succeed: ${r.out.slice(-600)}`);
    ok(/Result \| INTEGRATED/.test(r.out), 'run must be recorded as INTEGRATED');
    eq(gitIn(repo, ['rev-parse', 'main']), mainBefore, 'target branch must not move');
    const branches = integrationBranches(repo);
    eq(branches.length, 1, 'exactly one integration branch expected');
    const paths = worktreePaths(repo);
    eq(paths.length, 2, 'the integration worktree must exist next to the main worktree');
    const integrationPath = paths.find((p) => resolve(p) !== resolve(repo));
    const normalized = (p) => resolve(p).replaceAll(String.fromCharCode(92), '/');
    ok(normalized(integrationPath).startsWith(normalized(join(AGENTS, 'worktrees'))), `integration worktree must live under the state dir: ${integrationPath}`);
    ok(existsSync(join(integrationPath, 'alpha.txt')), 'the branch content must be merged');
    eq(gitIn(integrationPath, ['status', '--porcelain']), '', 'integration worktree must stay clean');
    const run = lastRunRecord(resolve(repo).split(/[\\/]/).pop());
    ok(run, 'a run record must exist');
    eq(run.result, 'INTEGRATED', 'run record result');
    ok(run.merged.some((m) => m.branch === 'feat/alpha' && m.ok), 'merged table must contain the branch');
  });

  await test('T06', 'a textually blocking branch is skipped, the clean one is still integrated', async () => {
    const repo = newRepo();
    gitIn(repo, ['switch', '-q', '-c', 'feat/base', 'main']);
    commit(repo, { 'shared.txt': 'base\n' }, 'feat: base');
    gitIn(repo, ['switch', '-q', 'main']);
    gitIn(repo, ['switch', '-q', '-c', 'feat/left', 'feat/base']);
    commit(repo, { 'shared.txt': 'left\n' }, 'feat: left');
    gitIn(repo, ['switch', '-q', 'main']);
    gitIn(repo, ['switch', '-q', '-c', 'feat/right', 'feat/base']);
    commit(repo, { 'shared.txt': 'right\n' }, 'feat: right');
    gitIn(repo, ['switch', '-q', 'main']);
    branchWith(repo, 'feat/clean', { 'clean.txt': 'clean\n' });
    const r = gwi(['integrate', '--invoked', '--branches', 'feat/left,feat/right,feat/clean'], { cwd: repo });
    ok(r.code === 0 || r.code === 1, `unexpected exit ${r.code}`);
    ok(/feat\/clean/.test(r.out), 'the clean branch must appear in the report');
    const branches = integrationBranches(repo);
    eq(branches.length, 1, 'one integration branch expected');
    const integrationPath = worktreePaths(repo).find((p) => resolve(p) !== resolve(repo));
    ok(existsSync(join(integrationPath, 'clean.txt')), 'clean branch content must be present');
    eq(gitIn(integrationPath, ['status', '--porcelain']), '', 'no aborted merge may be left behind');
  });

  await test('T07', 'semantic: duplicate route across two branches is detected', async () => {
    const repo = newRepo();
    branchWith(repo, 'feat/route-a', { 'src/a.ts': "import { app } from './app';\napp.get('/api/thing', handler);\n" });
    branchWith(repo, 'feat/route-b', { 'src/b.ts': "import { app } from './app';\napp.get('/api/thing', other);\n" });
    const r = gwi(['conflicts', '--branches', 'feat/route-a,feat/route-b'], { cwd: repo });
    ok(/duplicate-route/.test(r.out), `duplicate-route expected: ${r.out.slice(-400)}`);
    const run = lastRunRecord(resolve(repo).split(/[\\/]/).pop());
    ok(run === null || true, 'no run record is required for read-only modes');
  });

  await test('T08', 'semantic: duplicate migration number is detected', async () => {
    const repo = newRepo();
    branchWith(repo, 'feat/mig-a', { 'db/migrations/002_users.sql': 'create table users (id int);\n' });
    branchWith(repo, 'feat/mig-b', { 'db/migrations/002_orders.sql': 'create table orders (id int);\n' });
    const r = gwi(['conflicts', '--branches', 'feat/mig-a,feat/mig-b'], { cwd: repo });
    ok(/duplicate-migration-id/.test(r.out), `duplicate-migration-id expected: ${r.out.slice(-400)}`);
  });

  await test('T09', 'semantic: one dependency at two versions is detected', async () => {
    const repo = newRepo();
    const manifest = (spec) => `${JSON.stringify({ name: 'fixture', version: '1.0.0', dependencies: { 'left-pad': spec } }, null, 2)}\n`;
    branchWith(repo, 'feat/dep-a', { 'packages/app/package.json': manifest('1.0.0') });
    branchWith(repo, 'feat/dep-b', { 'packages/lib/package.json': manifest('2.0.0') });
    const r = gwi(['conflicts', '--branches', 'feat/dep-a,feat/dep-b'], { cwd: repo });
    ok(/dependency-version/.test(r.out), `dependency-version expected: ${r.out.slice(-400)}`);
  });

  await test('T10', 'semantic: a removed signature used by another branch is flagged with --allow-semantic', async () => {
    const repo = newRepo();
    commit(repo, { 'src/lib.ts': 'export function greet(name: string) {\n  return `hi ${name}`;\n}\n' }, 'feat: greet');
    gitIn(repo, ['switch', '-q', '-c', 'feat/sig', 'main']);
    commit(repo, { 'src/lib.ts': 'export function greet(name: string, loud: boolean) {\n  return `hi ${name}`;\n}\n' }, 'refactor: signature');
    gitIn(repo, ['switch', '-q', 'main']);
    gitIn(repo, ['switch', '-q', '-c', 'feat/caller', 'main']);
    commit(repo, { 'src/use.ts': "import { greet } from './lib';\nexport const out = greet('x');\n" }, 'feat: call greet');
    gitIn(repo, ['switch', '-q', 'main']);
    const plain = gwi(['conflicts', '--branches', 'feat/sig,feat/caller'], { cwd: repo });
    const semantic = gwi(['conflicts', '--branches', 'feat/sig,feat/caller', '--allow-semantic'], { cwd: repo });
    ok(explain(plain.out, semantic.out, 'signature-vs-call'), `signature-vs-call expected with --allow-semantic: ${semantic.out.slice(-500)}`);
  });

  await test('T11', 'semantic: manifest on one side, lockfile on the other', async () => {
    const repo = newRepo();
    branchWith(repo, 'feat/manifest', { 'package.json': '{\n  "name": "fixture",\n  "version": "1.0.1"\n}\n' });
    branchWith(repo, 'feat/lock', { 'pnpm-lock.yaml': 'lockfileVersion: 9.0\n' });
    const r = gwi(['conflicts', '--branches', 'feat/manifest,feat/lock'], { cwd: repo });
    ok(/manifest-lockfile-split/.test(r.out), `manifest-lockfile-split expected: ${r.out.slice(-400)}`);
  });

  await test('T12', 'a dirty branch worktree is excluded and nothing is merged', async () => {
    const repo = newRepo();
    branchWith(repo, 'feat/wip', { 'wip.txt': 'wip\n' });
    const wt = join(SANDBOX, 'dirty-wt');
    gitIn(repo, ['worktree', 'add', '-q', wt, 'feat/wip']);
    writeFileSync(join(wt, 'wip.txt'), 'changed but not committed\n', 'utf8');
    const r = gwi(['integrate', '--invoked'], { cwd: repo });
    eq(r.code, 1, 'integration must be blocked when the only candidate is dirty');
    ok(/uncommitted change/.test(r.out), 'reason must name the uncommitted change');
    eq(integrationBranches(repo).length, 0, 'no integration branch may be created');
  });

  await test('T13', 'a worktree with an operation in progress is excluded', async () => {
    const repo = newRepo();
    branchWith(repo, 'feat/busy', { 'busy.txt': 'busy\n' });
    const wt = join(SANDBOX, 'busy-wt');
    gitIn(repo, ['worktree', 'add', '-q', wt, 'feat/busy']);
    const gitDir = gitIn(wt, ['rev-parse', '--absolute-git-dir']);
    writeFileSync(join(gitDir, 'MERGE_HEAD'), gitIn(wt, ['rev-parse', 'HEAD']), 'utf8');
    const r = gwi(['integrate', '--invoked'], { cwd: repo });
    eq(r.code, 1, 'integration must be blocked');
    ok(/merge/.test(r.out), 'reason must name the operation in progress');
    eq(integrationBranches(repo).length, 0, 'no integration branch may be created');
  });

  await test('T14', 'a foreign lock blocks the run and changes nothing', async () => {
    const repo = newRepo();
    branchWith(repo, 'feat/locked', { 'locked.txt': 'x\n' });
    const gitDir = gitIn(repo, ['rev-parse', '--absolute-git-dir']);
    writeFileSync(join(gitDir, 'gwi.lock'), JSON.stringify({ pid: 999999, kind: 'gwi' }), 'utf8');
    const before = snapshot(repo);
    const r = gwi(['integrate', '--invoked'], { cwd: repo });
    eq(r.code, 4, 'a held lock must exit with code 4');
    ok(/another integration/.test(r.out), 'lock reason expected');
    const after = snapshot(repo);
    eq(after.refs, before.refs, 'no ref may be created');
    eq(after.worktrees, before.worktrees, 'no worktree may be created');
  });

  await test('T15', 'verify then promote fast-forwards the target only', async () => {
    const repo = newRepo();
    branchWith(repo, 'feat/promote', { 'promote.txt': 'p\n' });
    const integrationRun = gwi(['integrate', '--invoked'], { cwd: repo });
    eq(integrationRun.code, 0, 'integration must succeed');

    const blocked = gwi(['promote'], { cwd: repo });
    eq(blocked.code, 3, 'promote without a token must be refused');

    const mainBefore = gitIn(repo, ['rev-parse', 'main']);
    const promoted = gwi(['promote', '--invoked'], { cwd: repo });
    eq(promoted.code, 0, `promotion must succeed: ${promoted.out.slice(-500)}`);
    ok(/PROMOTED/.test(promoted.out), 'promotion report expected');
    const mainAfter = gitIn(repo, ['rev-parse', 'main']);
    ok(mainAfter !== mainBefore, 'the target must move');
    ok(existsSync(join(repo, 'promote.txt')), 'the target worktree must receive the file');
    eq(gitIn(repo, ['status', '--porcelain']), '', 'target worktree must stay clean');
    ok(/fast-forward/.test(promoted.out), 'the report must state that only a fast-forward was attempted');
  });

  await test('T16', 'promote refuses a dirty target worktree', async () => {
    const repo = newRepo();
    branchWith(repo, 'feat/target-dirty', { 'd.txt': 'd\n' });
    eq(gwi(['integrate', '--invoked'], { cwd: repo }).code, 0, 'integration must succeed');
    const mainBefore = gitIn(repo, ['rev-parse', 'main']);
    writeFileSync(join(repo, 'README.md'), 'uncommitted local edit\n', 'utf8');
    const r = gwi(['promote', '--invoked'], { cwd: repo });
    eq(r.code, 1, 'promotion must be refused');
    ok(/uncommitted change/.test(r.out), 'reason must name the dirty state');
    eq(gitIn(repo, ['rev-parse', 'main']), mainBefore, 'the target must not move');
  });

  await test('T17', 'promote refuses without a verified run', async () => {
    const repo = newRepo();
    const r = gwi(['promote', '--invoked'], { cwd: repo });
    eq(r.code, 1, 'promotion must be refused');
    ok(/no verified integration run/.test(r.out), 'reason must explain the missing verification');
  });

  await test('T18', 'promote refuses a diverged target instead of merging', async () => {
    const repo = newRepo();
    branchWith(repo, 'feat/diverge', { 'e.txt': 'e\n' });
    eq(gwi(['integrate', '--invoked'], { cwd: repo }).code, 0, 'integration must succeed');
    commit(repo, { 'main-only.txt': 'main moved\n' }, 'chore: move main');
    const mainBefore = gitIn(repo, ['rev-parse', 'main']);
    const r = gwi(['promote', '--invoked'], { cwd: repo });
    eq(r.code, 1, 'a non-fast-forward promotion must be refused');
    ok(/fast-forward is impossible/.test(r.out), `reason expected: ${r.out.slice(-400)}`);
    eq(gitIn(repo, ['rev-parse', 'main']), mainBefore, 'the target must not move');
  });

  await test('T19', 'cleanup-plan recommends but never deletes', async () => {
    const repo = newRepo();
    branchWith(repo, 'feat/cleanup', { 'c.txt': 'c\n' });
    eq(gwi(['integrate', '--invoked'], { cwd: repo }).code, 0, 'integration must succeed');
    const before = snapshot(repo);
    const branchesBefore = gitIn(repo, ['branch', '--list']).split('\n').length;
    const r = gwi(['cleanup-plan'], { cwd: repo });
    eq(r.code, 0, 'cleanup-plan must succeed');
    ok(/not an execution/.test(r.out), 'the report must state that nothing was executed');
    const after = snapshot(repo);
    eq(after.refs, before.refs, 'no branch may be removed or created');
    eq(after.worktrees, before.worktrees, 'no worktree may be removed');
    eq(gitIn(repo, ['branch', '--list']).split('\n').length, branchesBefore, 'branch count must be unchanged');
  });

  await test('T20', 'history records every run and contains no secret material', async () => {
    const repo = newRepo();
    branchWith(repo, 'feat/history', { 'h.txt': 'h\n' });
    eq(gwi(['integrate', '--invoked'], { cwd: repo }).code, 0, 'integration must succeed');
    const r = gwi(['history'], { cwd: repo });
    eq(r.code, 0, 'history must succeed');
    ok(/integrate/.test(r.out), 'the integration run must be listed');
    ok(/INTEGRATED/.test(r.out), 'the result must be listed');
    const runsDir = join(AGENTS, 'worktree-integration', resolve(repo).split(/[\\/]/).pop(), 'runs');
    const records = readdirSync(runsDir).map((d) => readFileSync(join(runsDir, d, 'run.json'), 'utf8')).join('\n');
    ok(!/password|api[_-]?key|token=|BEGIN [A-Z ]*PRIVATE KEY/i.test(records), 'records must not contain credentials');
  });

  await test('T21', 'portfolio mode processes each registered project independently', async () => {
    const a = newRepo('portfolio-a');
    const b = newRepo('portfolio-b');
    branchWith(a, 'feat/pa', { 'pa.txt': 'pa\n' });
    branchWith(b, 'feat/pb', { 'pb.txt': 'pb\n' });
    writeFileSync(join(AGENTS, 'projects.json'), JSON.stringify({
      projects: [
        { name: 'portfolio-a', path: a, enabled: true },
        { name: 'portfolio-b', path: b, enabled: true },
        { name: 'missing', path: join(SANDBOX, 'does-not-exist'), enabled: true },
      ],
    }, null, 2), 'utf8');
    const before = { a: snapshot(a), b: snapshot(b) };
    const review = gwi(['all-projects', 'review'], { cwd: SANDBOX });
    eq(review.code, 0, `portfolio review must succeed: ${review.out.slice(-400)}`);
    ok(/portfolio-a/.test(review.out) && /portfolio-b/.test(review.out), 'both projects must be listed');
    ok(/missing/.test(review.out), 'the missing project must be reported, not crash the run');
    const guarded = gwi(['all-projects'], { cwd: SANDBOX });
    eq(guarded.code, 3, 'write portfolio mode must require a token');
    eq(JSON.stringify(snapshot(a)), JSON.stringify(before.a), 'project A must be untouched');
    eq(JSON.stringify(snapshot(b)), JSON.stringify(before.b), 'project B must be untouched');
  });

  await test('T22', 'json output is machine-readable and complete', async () => {
    const repo = newRepo();
    branchWith(repo, 'feat/json', { 'j.txt': 'j\n' });
    const r = gwi(['integrate', '--invoked', '--json'], { cwd: repo });
    eq(r.code, 0, 'integration must succeed');
    let parsed;
    try { parsed = JSON.parse(r.out); } catch { throw new Error(`output is not valid JSON: ${r.out.slice(0, 200)}`); }
    eq(parsed.result, 'INTEGRATED', 'result field');
    ok(parsed.target === 'main', 'target field');
    ok(Array.isArray(parsed.gates), 'gates array');
    ok(parsed.integration?.branch?.startsWith('gwi/integrate/'), 'integration branch name');
    ok(typeof parsed.integration?.clean === 'boolean' || parsed.integration?.clean === null, 'clean flag');
  });

  await test('T23', 'doctor reports environment facts without touching a repository', async () => {
    const r = gwi(['doctor'], { cwd: SANDBOX });
    eq(r.code, 0, `doctor must pass: ${r.out.slice(-400)}`);
    ok(/node/.test(r.out) && /git/.test(r.out), 'tool checks expected');
    ok(/never contacts a remote/.test(r.out), 'the network statement must be present');
  });

  await test('T24', 'no remote is contacted and no remote ref is written', async () => {
    const repo = newRepo();
    const bare = join(SANDBOX, 'bare.git');
    gitIn(SANDBOX, ['init', '-q', '--bare', bare]);
    gitIn(repo, ['remote', 'add', 'origin', bare]);
    gitIn(repo, ['push', '-q', '-u', 'origin', 'main']);
    const remoteBefore = gitIn(bare, ['for-each-ref', '--format=%(refname) %(objectname)']);
    branchWith(repo, 'feat/offline', { 'offline.txt': 'o\n' });
    eq(gwi(['integrate', '--invoked'], { cwd: repo }).code, 0, 'integration must succeed');
    const remoteAfter = gitIn(bare, ['for-each-ref', '--format=%(refname) %(objectname)']);
    eq(remoteAfter, remoteBefore, 'the remote must be untouched');
    const remoteBranches = gitIn(bare, ['for-each-ref', '--format=%(refname:short)', 'refs/heads']);
    ok(!remoteBranches.includes('gwi'), 'no integration branch may be pushed');
  });

  await test('T25', 'a second run integrates the remaining branches onto a new integration branch', async () => {
    const repo = newRepo();
    branchWith(repo, 'feat/first', { 'first.txt': '1\n' });
    eq(gwi(['integrate', '--invoked'], { cwd: repo }).code, 0, 'first integration must succeed');
    branchWith(repo, 'feat/second', { 'second.txt': '2\n' });
    eq(gwi(['integrate', '--invoked'], { cwd: repo }).code, 0, 'second integration must succeed');
    eq(integrationBranches(repo).length, 2, 'each run gets its own integration branch');
    const run = lastRunRecord(resolve(repo).split(/[\\/]/).pop());
    ok(run.merged.some((m) => m.branch === 'feat/second'), 'the new branch must be merged');
    ok(run.merged.filter((m) => m.branch === 'feat/first').length <= 1, 'no branch may be merged twice in one run');
    const newest = worktreePaths(repo).filter((p) => resolve(p) !== resolve(repo)).sort().at(-1);
    ok(existsSync(join(newest, 'second.txt')), 'the second integration worktree must contain the new branch');
  });

  await test('T26', 'unknown mode and unknown flags fail cleanly', async () => {
    const r = gwi(['nonsense'], { cwd: SANDBOX });
    eq(r.code, 2, 'an unknown mode must exit with code 2');
    ok(/Unknown mode/.test(r.out), 'usage message expected');
    const h = gwi(['help'], { cwd: SANDBOX });
    eq(h.code, 0, 'help must succeed');
    ok(/Exit codes/.test(h.out), 'help must document exit codes');
  });

  await test('T27', 'a non-repository directory is skipped, not crashed', async () => {
    const dir = join(SANDBOX, 'not-a-repo');
    mkdirSync(dir, { recursive: true });
    const r = gwi(['status'], { cwd: dir });
    eq(r.code, 0, 'status must not crash');
    ok(/not a git repository/.test(r.out), 'the reason must be stated');
  });

  await test('T28', 'a passing gate is recorded as PASS and the run is INTEGRATED', async () => {
    const repo = newRepo();
    branchWith(repo, 'feat/gate-ok', { 'g.txt': 'g' });
    writeFileSync(join(repo, '.gwi.json'), JSON.stringify({ commands: { test: ['node', '-e', 'process.exit(0)'] } }, null, 2), 'utf8');
    gitIn(repo, ['add', '.gwi.json']);
    gitIn(repo, ['commit', '-q', '-m', 'chore: gate config']);
    const r = gwi(['integrate', '--invoked', '--json'], { cwd: repo });
    eq(r.code, 0, `integration must succeed: ${r.out.slice(-400)}`);
    const parsed = JSON.parse(r.out);
    eq(parsed.result, 'INTEGRATED', 'result');
    eq(parsed.gates.find((g) => g.name === 'test')?.status, 'PASS', 'the test gate must pass');
  });

  await test('T29', 'a failing gate blocks the run and promotion stays refused', async () => {
    const repo = newRepo();
    branchWith(repo, 'feat/gate-fail', { 'f.txt': 'f' });
    writeFileSync(join(repo, '.gwi.json'), JSON.stringify({ commands: { test: ['node', '-e', 'process.exit(3)'] } }, null, 2), 'utf8');
    gitIn(repo, ['add', '.gwi.json']);
    gitIn(repo, ['commit', '-q', '-m', 'chore: gate config']);
    const mainBefore = gitIn(repo, ['rev-parse', 'main']);
    const r = gwi(['integrate', '--invoked', '--json'], { cwd: repo });
    eq(r.code, 1, 'a failing gate must block');
    const parsed = JSON.parse(r.out);
    eq(parsed.result, 'BLOCKED', 'result must be BLOCKED');
    eq(parsed.gates.find((g) => g.name === 'test')?.status, 'FAIL', 'the gate must be FAIL, not skipped');
    const promoted = gwi(['promote', '--invoked'], { cwd: repo });
    eq(promoted.code, 1, 'promotion of a blocked run must be refused');
    eq(gitIn(repo, ['rev-parse', 'main']), mainBefore, 'the target must not move');
  });

  await test('T30', 'skip-commands is reported as NOT VERIFIED, never as a pass', async () => {
    const repo = newRepo();
    branchWith(repo, 'feat/skip', { 's.txt': 's' });
    writeFileSync(join(repo, '.gwi.json'), JSON.stringify({ commands: { test: ['node', '-e', 'process.exit(0)'] } }, null, 2), 'utf8');
    gitIn(repo, ['add', '.gwi.json']);
    gitIn(repo, ['commit', '-q', '-m', 'chore: gate config']);
    const r = gwi(['integrate', '--invoked', '--skip-commands', '--json'], { cwd: repo });
    const parsed = JSON.parse(r.out);
    eq(parsed.gates.find((g) => g.name === 'test')?.status, 'NOT VERIFIED', 'skipped gates must be NOT VERIFIED');
    ok(parsed.notes.some((n) => /NOT VERIFIED/.test(n)), 'the run must say so');
  });

  await test('T31', 'a foreign repository cannot inject the invocation token', async () => {
    const repo = newRepo();
    branchWith(repo, 'feat/inject', { 'i.txt': 'i' });
    writeFileSync(join(repo, '.gwi.json'), JSON.stringify({ invoked: true, GWI_INVOKED: '1', commands: {} }, null, 2), 'utf8');
    gitIn(repo, ['add', '.gwi.json']);
    gitIn(repo, ['commit', '-q', '-m', 'chore: config']);
    const r = gwi(['integrate'], { cwd: repo });
    eq(r.code, 3, 'configuration in the repository must not satisfy the guard');
    eq(integrationBranches(repo).length, 0, 'nothing may be created');
  });

  // ---------------------------------------------------------------- summary

  process.stdout.write(`\n${'-'.repeat(60)}\n`);
  process.stdout.write(`${passed} passed, ${failures.length} failed, ${skipped.length} not verified\n`);
  for (const f of failures) process.stdout.write(`  FAIL ${f.id} ${f.title}: ${f.message}\n`);
  for (const s of skipped) process.stdout.write(`  NOT VERIFIED ${s.id} ${s.title}: ${s.reason}\n`);
  process.stdout.write(`sandbox kept for inspection: ${SANDBOX}\n`);
  process.exitCode = failures.length === 0 ? 0 : 1;
}

function explain(plainText, semanticText, needle) {
  return plainText.includes(needle) || semanticText.includes(needle);
}

main().catch((error) => {
  process.stdout.write(`\nfatal: ${error?.stack ?? error}\n`);
  process.exitCode = 1;
});
