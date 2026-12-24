// Deterministic git plumbing for git-worktree-integration.
// No shell, no network, no third-party dependencies.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, unlinkSync, openSync, closeSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, isAbsolute, join, relative, resolve } from 'node:path';

export const HOME = homedir();
export const AGENTS_HOME = process.env.AGENTS_HOME || join(HOME, '.agents');
export const GWI_HOME = join(AGENTS_HOME, 'worktree-integration');
export const WORKTREE_ROOT = join(AGENTS_HOME, 'worktrees');

export class GwiError extends Error {
  constructor(message, code = 4) {
    super(message);
    this.name = 'GwiError';
    this.exitCode = code;
  }
}

export const sha8 = (value) => createHash('sha256').update(String(value)).digest('hex').slice(0, 8);

/** Git without a shell: argv array, bounded output, no prompts, no pager. */
export function git(args, opts = {}) {
  const r = spawnSync('git', args, {
    cwd: opts.cwd,
    encoding: 'utf8',
    timeout: opts.timeoutMs ?? 120_000,
    maxBuffer: opts.maxBuffer ?? 16 * 1024 * 1024,
    env: {
      ...process.env,
      GIT_TERMINAL_PROMPT: '0',
      GIT_OPTIONAL_LOCKS: '0',
      GIT_PAGER: 'cat',
      LC_ALL: 'C',
      ...(opts.env ?? {}),
    },
    shell: false,
  });
  const stdout = r.stdout ?? '';
  const stderr = r.stderr ?? '';
  return {
    ok: r.status === 0,
    status: r.status,
    stdout,
    stderr,
    git: `git ${args.join(' ')}`,
    error: r.error?.message ?? null,
  };
}

export function gitOut(args, opts = {}) {
  const r = git(args, opts);
  if (!r.ok) throw new GwiError(`${r.git} failed: ${(r.stderr || r.error || '').trim().slice(0, 400)}`, 4);
  return r.stdout;
}

export const isDir = (p) => { try { return statSync(p).isDirectory(); } catch { return false; } };
export const isFile = (p) => { try { return statSync(p).isFile(); } catch { return false; } };
export const readText = (p) => { try { return readFileSync(p, 'utf8'); } catch { return null; } };
export const readJson = (p, fallback = null) => {
  const text = readText(p);
  if (text === null) return fallback;
  try { return JSON.parse(text); } catch { return fallback; }
};
export function writeText(p, text) {
  mkdirSync(join(p, '..'), { recursive: true });
  writeFileSync(p, text, 'utf8');
}
export const writeJson = (p, data) => writeText(p, `${JSON.stringify(data, null, 2)}\n`);

export function nowId(date = new Date()) {
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `${date.getUTCFullYear()}${p(date.getUTCMonth() + 1)}${p(date.getUTCDate())}-`
    + `${p(date.getUTCHours())}${p(date.getUTCMinutes())}${p(date.getUTCSeconds())}`;
}

/** Repository URLs may carry credentials; the report never shows them. */
export function redactUrl(url) {
  const text = String(url ?? '');
  if (!text) return text;
  return text
    .replace(/\/\/[^/@\s]+:[^/@\s]+@/g, '//credentials-redacted@')
    .replace(/([?&](?:token|access_token|private_token|key|password)=)[^&\s]+/gi, '$1credentials-redacted');
}

/**
 * Cooperative lock inside the repository's git dir: one integration per repository at a
 * time. Stale locks (>30 min) are taken over; nothing else is ever removed.
 */
export function acquireLock(root, kind = 'gwi') {
  const gitDir = git(['rev-parse', '--absolute-git-dir'], { cwd: root });
  if (!gitDir.ok) return { acquired: false, path: null, release: () => {}, reason: 'not a git repository' };
  const lockPath = join(gitDir.stdout.trim(), `${kind}.lock`);
  const write = () => {
    const fd = openSync(lockPath, 'wx');
    closeSync(fd);
    writeFileSync(lockPath, JSON.stringify({ pid: process.pid, at: new Date().toISOString(), kind }), 'utf8');
  };
  try {
    write();
    return { acquired: true, path: lockPath, release: () => { try { unlinkSync(lockPath); } catch { /* gone */ } } };
  } catch {
    let stale = false;
    try { stale = Date.now() - statSync(lockPath).mtimeMs > 30 * 60 * 1000; } catch { /* vanished */ }
    if (stale) {
      try { unlinkSync(lockPath); } catch { /* gone */ }
      try {
        write();
        return { acquired: true, path: lockPath, release: () => { try { unlinkSync(lockPath); } catch { /* gone */ } } };
      } catch { /* fall through */ }
    }
    return { acquired: false, path: lockPath, release: () => {}, reason: `another integration holds ${lockPath}`, holder: readJson(lockPath, null) };
  }
}

export function repoRoot(dir) {
  const r = git(['rev-parse', '--show-toplevel'], { cwd: dir });
  return r.ok ? r.stdout.trim() : null;
}

export function relativePath(root, p) {
  const rel = relative(resolve(root), resolve(p));
  return (isAbsolute(rel) ? rel : rel).split('\\').join('/');
}

/** `git worktree list --porcelain`, including locked/prunable reasons. */
export function worktreeList(root) {
  const text = git(['worktree', 'list', '--porcelain'], { cwd: root }).stdout;
  const blocks = text.split(/\r?\n\r?\n/).map((b) => b.trim()).filter(Boolean);
  return blocks.map((block) => {
    const lines = block.split(/\r?\n/);
    const entry = { path: '', head: '', branch: null, bare: false, detached: false, locked: null, prunable: null };
    for (const line of lines) {
      if (line.startsWith('worktree ')) entry.path = line.slice(9).trim();
      else if (line.startsWith('HEAD ')) entry.head = line.slice(5).trim();
      else if (line.startsWith('branch ')) entry.branch = line.slice(7).trim().replace(/^refs\/heads\//, '');
      else if (line === 'bare') entry.bare = true;
      else if (line === 'detached') entry.detached = true;
      else if (line.startsWith('locked')) entry.locked = line.slice(6).trim() || 'locked';
      else if (line.startsWith('prunable')) entry.prunable = line.slice(8).trim() || 'prunable';
    }
    if (entry.path) entry.path = resolve(entry.path);
    return entry;
  }).filter((w) => w.path);
}

/** Local branches with the metadata the plan needs. */
export function localBranches(root) {
  const fmt = ['%(refname:short)', '%(objectname:short)', '%(committerdate:iso-strict)', '%(committerdate:unix)', '%(contents:subject)', '%(upstream:short)'].join('%1f');
  const text = git(['for-each-ref', `--format=${fmt}`, 'refs/heads'], { cwd: root }).stdout;
  return text.split(/\r?\n/).filter(Boolean).map((line) => {
    const [name, short, date, unix, subject, upstream] = line.split('\u001f');
    return { name, short, date, unix: Number(unix || 0), subject: subject ?? '', upstream: upstream || null };
  });
}

export function branchExists(root, name) {
  return git(['show-ref', '--verify', '--quiet', `refs/heads/${name}`], { cwd: root }).ok;
}

export function mergeBase(root, a, b) {
  const r = git(['merge-base', a, b], { cwd: root });
  return r.ok ? r.stdout.trim() : null;
}

/** Commits that `branch` has over `base` / that `base` has over `branch`. */
export function aheadBehind(root, base, branch) {
  const r = git(['rev-list', '--left-right', '--count', `${base}...${branch}`], { cwd: root });
  if (!r.ok) return { behind: null, ahead: null };
  const [behind, ahead] = r.stdout.trim().split(/\s+/).map(Number);
  return { behind, ahead };
}

export function isMergedInto(root, branch, into) {
  return git(['merge-base', '--is-ancestor', branch, into], { cwd: root }).ok;
}

/** Worktrees currently holding this branch. */
export function worktreesForBranch(worktrees, branch) {
  return worktrees.filter((w) => w.branch === branch);
}

/** `git status --porcelain` summary for an arbitrary worktree path. */
export function worktreeStatus(path) {
  const r = git(['status', '--porcelain=v1', '--untracked-files=normal', '--ignore-submodules=none'], { cwd: path });
  if (!r.ok) return { ok: false, dirty: null, entries: [], error: (r.stderr || '').trim().slice(0, 200) };
  const entries = r.stdout.split(/\r?\n/).filter(Boolean);
  return { ok: true, dirty: entries.length > 0, entries: entries.slice(0, 20), count: entries.length };
}

/** In-progress operations that make a worktree unsafe to integrate from or into. */
export function operationsIn(path) {
  const gitDirRes = git(['rev-parse', '--absolute-git-dir'], { cwd: path });
  if (!gitDirRes.ok) return { ops: ['not-a-repository'], indexLock: false };
  const gitDir = gitDirRes.stdout.trim();
  const exists = (p) => existsSync(join(gitDir, p));
  const ops = [];
  if (isDir(join(gitDir, 'rebase-merge')) || isDir(join(gitDir, 'rebase-apply'))) ops.push('rebase');
  if (exists('MERGE_HEAD')) ops.push('merge');
  if (exists('CHERRY_PICK_HEAD')) ops.push('cherry-pick');
  if (exists('REVERT_HEAD')) ops.push('revert');
  if (exists('BISECT_LOG')) ops.push('bisect');
  return { ops, indexLock: exists('index.lock'), gitDir };
}

export function defaultBranch(root) {
  const sym = git(['symbolic-ref', '--short', 'refs/remotes/origin/HEAD'], { cwd: root });
  if (sym.ok && sym.stdout.trim()) return sym.stdout.trim().replace(/^origin\//, '');
  for (const candidate of ['main', 'master', 'trunk', 'develop']) {
    if (branchExists(root, candidate)) return candidate;
  }
  const current = git(['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: root }).stdout.trim();
  return current && current !== 'HEAD' ? current : null;
}

/** Everything the modes need, from local git only. */
export function discoverRepo(dir) {
  const root = repoRoot(dir);
  if (!root) return { isRepo: false, dir: resolve(dir) };
  const worktrees = worktreeList(root);
  const here = resolve(dir);
  const current = worktrees.find((w) => resolve(w.path) === here) ?? worktrees[0] ?? null;
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: root }).stdout.trim();
  const ops = operationsIn(root);
  return {
    isRepo: true,
    dir: root,
    name: basename(root),
    gitDir: ops.gitDir,
    branch: branch === 'HEAD' ? null : branch,
    detached: branch === 'HEAD',
    head: git(['rev-parse', 'HEAD'], { cwd: root }).stdout.trim(),
    shortHead: git(['rev-parse', '--short', 'HEAD'], { cwd: root }).stdout.trim(),
    defaultBranch: defaultBranch(root),
    worktrees,
    currentWorktree: current,
    inLinkedWorktree: Boolean(current && resolve(current.path) !== resolve(root)),
    branches: localBranches(root),
    operations: ops.ops,
    indexLock: ops.indexLock,
    gitVersion: git(['--version']).stdout.trim(),
    isShallow: git(['rev-parse', '--is-shallow-repository'], { cwd: root }).stdout.trim() === 'true',
    remotes: git(['remote', '-v'], { cwd: root }).stdout.split(/\r?\n/).filter(Boolean)
      .map((line) => line.split(/\s+/))
      .map(([name, url, kind]) => ({ name, url: redactUrl(url), kind: String(kind || '').replace(/[()]/g, '') })),
  };
}
