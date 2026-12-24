// Git primitives for git-publish-council. Every command is constructed as an argv
// array with shell:false, so no repository content can be reinterpreted as a command.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, mkdirSync, writeFileSync, renameSync, statSync, unlinkSync, openSync, closeSync } from 'node:fs';
import { join, resolve, basename, relative } from 'node:path';
import { homedir, platform } from 'node:os';

export const HOME = homedir();
export const IS_WIN = platform() === 'win32';
export const AGENTS_HOME = process.env.AGENTS_HOME || join(HOME, '.agents');
export const PUBLICATIONS = join(AGENTS_HOME, 'publications');

export class GpcError extends Error {
  constructor(message, code = 4) { super(message); this.code = code; this.name = 'GpcError'; }
}

export const sha = (s, len = 8) => createHash('sha256').update(String(s)).digest('hex').slice(0, len);

const SECRET_URL = /\/\/[^/@\s]+:[^/@\s]+@/;
/** Remote URLs may embed credentials; they never reach a report or the console. */
export function redactUrl(url) {
  if (!url) return '';
  return String(url).replace(SECRET_URL, '//«credentials-redacted»@');
}

const TOKEN_PATTERNS = [
  /(sk-[A-Za-z0-9_-]{12,})/g, /(gh[pousr]_[A-Za-z0-9]{16,})/g, /(AKIA[0-9A-Z]{16})/g,
  /(AIza[0-9A-Za-z_-]{20,})/g, /(xox[baprs]-[A-Za-z0-9-]{10,})/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]{0,4000}?-----END [A-Z ]*PRIVATE KEY-----/g,
];
export function redact(input) {
  let s = typeof input === 'string' ? input : JSON.stringify(input ?? '');
  for (const re of TOKEN_PATTERNS) s = s.replace(re, (m) => `«redacted:${m.length}b:${sha(m, 6)}»`);
  s = s.replace(/((?:password|passwd|secret|token|api[_-]?key|apikey|auth)\s*[:=]\s*)(['"])([^'"\s]{8,})\2/gi,
    (_m, p1, q, v) => `${p1}${q}«redacted:${sha(v, 6)}»${q}`);
  return s;
}

/** Run git with a fixed, validated environment and no shell. */
export function git(args, opts = {}) {
  const { cwd, timeout = 120000, input = undefined } = opts;
  const env = {
    PATH: process.env.PATH ?? '',
    HOME: HOME,
    USERPROFILE: process.env.USERPROFILE ?? HOME,
    SystemRoot: process.env.SystemRoot ?? '',
    windir: process.env.windir ?? '',
    TEMP: process.env.TEMP ?? '', TMP: process.env.TMP ?? '',
    GIT_TERMINAL_PROMPT: '0',
    GIT_ASKPASS: 'echo',
    GIT_CONFIG_NOSYSTEM: '1',
    LC_ALL: 'C.UTF-8',
    LANG: 'C.UTF-8',
    // never let a hook- or config-injected pager/editor hang a headless run
    GIT_PAGER: 'cat',
    GIT_EDITOR: 'true',
    ...(opts.env ?? {}),
  };
  const res = spawnSync('git', args, {
    cwd, encoding: 'utf8', env, shell: false, timeout, input,
    maxBuffer: 64 * 1024 * 1024, windowsHide: true,
  });
  return {
    args, status: res.status, signal: res.signal ?? null,
    stdout: res.stdout ?? '', stderr: res.stderr ?? '',
    error: res.error ? String(res.error.message ?? res.error) : null,
    ok: res.status === 0 && !res.error,
  };
}

export function gitOut(args, opts = {}) {
  const r = git(args, opts);
  return r.ok ? r.stdout : '';
}

export function readJson(p, fallback = null) {
  try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return fallback; }
}

export function writeText(p, text) {
  mkdirSync(join(p, '..'), { recursive: true });
  const tmp = `${p}.tmp-${process.pid}-${Date.now()}`;
  writeFileSync(tmp, text, 'utf8');
  try { renameSync(tmp, p); } catch (e) { try { unlinkSync(tmp); } catch {} throw e; }
}

export function writeJson(p, data) { writeText(p, `${JSON.stringify(data, null, 2)}\n`); }

export function isDir(p) { try { return statSync(p).isDirectory(); } catch { return false; } }

export function nowId() {
  const d = new Date();
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}-${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}`;
}

/** Cooperative repository lock: one publisher per repository at a time. */
export function acquireLock(dir, kind = 'gpc') {
  const lockPath = join(dir, '.git', `${kind}.lock`);
  if (!isDir(join(dir, '.git'))) return { release: () => {}, path: null, acquired: false, reason: 'not a git directory' };
  try {
    const fd = openSync(lockPath, 'wx');
    closeSync(fd);
    writeFileSync(lockPath, JSON.stringify({ pid: process.pid, at: new Date().toISOString(), kind }), 'utf8');
    return { release: () => { try { unlinkSync(lockPath); } catch {} }, path: lockPath, acquired: true };
  } catch {
    const st = readJson(lockPath, null);
    let stale = false;
    try { stale = Date.now() - statSync(lockPath).mtimeMs > 30 * 60 * 1000; } catch {}
    if (stale) {
      try { unlinkSync(lockPath); } catch {}
      return acquireLock(dir, kind);
    }
    return {
      release: () => {}, path: lockPath, acquired: false,
      reason: `another publisher holds ${lockPath}`,
      holder: st,
    };
  }
}

// ------------------------------------------------------------------ repository discovery

export function repoRoot(dir) {
  const r = git(['rev-parse', '--show-toplevel'], { cwd: dir });
  return r.ok ? r.stdout.trim() : null;
}

export function gitDir(dir) {
  const r = git(['rev-parse', '--absolute-git-dir'], { cwd: dir });
  return r.ok ? r.stdout.trim() : null;
}

function parseRemotes(text) {
  const map = new Map();
  for (const line of text.split(/\r?\n/)) {
    const m = /^(\S+)\t(\S+)\s+\((fetch|push)\)$/.exec(line.trim());
    if (!m) continue;
    const [, name, url, kind] = m;
    const entry = map.get(name) ?? { name, fetchUrl: null, pushUrl: null };
    if (kind === 'fetch') entry.fetchUrl = url; else entry.pushUrl = url;
    map.set(name, entry);
  }
  return [...map.values()];
}

/**
 * Full repository state. Everything here comes from local git; nothing is inferred
 * from a README or from a hook's output.
 */
export function discover(dir) {
  const root = repoRoot(dir);
  if (!root) return { isRepo: false, dir };
  const branch = gitOut(['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: root }).trim();
  const head = gitOut(['rev-parse', 'HEAD'], { cwd: root }).trim();
  const shortHead = gitOut(['rev-parse', '--short', 'HEAD'], { cwd: root }).trim();
  const defaultRef = gitOut(['symbolic-ref', '--short', 'refs/remotes/origin/HEAD'], { cwd: root }).trim();
  const remotesRaw = gitOut(['remote', '-v'], { cwd: root });
  const remotes = parseRemotes(remotesRaw).map((r) => ({
    name: r.name,
    fetchUrl: redactUrl(r.fetchUrl),
    pushUrl: redactUrl(r.pushUrl),
    hasCredentials: SECRET_REMOTE.test(r.fetchUrl ?? '') || SECRET_REMOTE.test(r.pushUrl ?? ''),
    isLocalPath: /^(\.|\/|[A-Za-z]:[\\/])/.test(r.pushUrl ?? '') || String(r.pushUrl ?? '').startsWith('file://'),
  }));
  const upstream = gitOut(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}'], { cwd: root }).trim();
  const upstreamExists = Boolean(upstream);
  const ahead = upstreamExists ? Number(gitOut(['rev-list', '--count', '@{upstream}..HEAD'], { cwd: root }).trim() || 0) : null;
  const behind = upstreamExists ? Number(gitOut(['rev-list', '--count', 'HEAD..@{upstream}'], { cwd: root }).trim() || 0) : null;

  const ops = {
    rebase: isDir(join(root, '.git', 'rebase-merge')) || isDir(join(root, '.git', 'rebase-apply')),
    cherryPick: existsSync(join(root, '.git', 'CHERRY_PICK_HEAD')),
    merge: existsSync(join(root, '.git', 'MERGE_HEAD')),
    revert: existsSync(join(root, '.git', 'REVERT_HEAD')),
    bisect: existsSync(join(root, '.git', 'BISECT_LOG')),
    indexLock: existsSync(join(root, '.git', 'index.lock')),
  };

  const stash = gitOut(['stash', 'list'], { cwd: root }).trim().split(/\r?\n/).filter(Boolean);
  const worktrees = gitOut(['worktree', 'list', '--porcelain'], { cwd: root })
    .split(/\r?\n\r?\n/).filter(Boolean).map((block) => {
      const lines = block.split(/\r?\n/);
      const path = lines.find((l) => l.startsWith('worktree '))?.slice(9) ?? '';
      const head = lines.find((l) => l.startsWith('HEAD '))?.slice(5) ?? '';
      const branch = lines.find((l) => l.startsWith('branch '))?.slice(7) ?? '';
      return { path, head, branch };
    });

  const signing = {
    commitSign: gitOut(['config', '--get', 'commit.gpgsign'], { cwd: root }).trim() || null,
    signingKey: Boolean(gitOut(['config', '--get', 'user.signingkey'], { cwd: root }).trim()),
    user: gitOut(['config', '--get', 'user.name'], { cwd: root }).trim() || null,
    email: gitOut(['config', '--get', 'user.email'], { cwd: root }).trim() || null,
  };

  const hooksDir = gitOut(['rev-parse', '--git-path', 'hooks'], { cwd: root }).trim();
  const hookNames = ['pre-commit', 'pre-push', 'commit-msg', 'post-commit', 'prepare-commit-msg'];
  const hooks = hookNames
    .map((h) => ({ name: h, path: hooksDir ? join(root, hooksDir, h) : null }))
    .filter((h) => h.path && existsSync(h.path) && !h.path.endsWith('.sample'))
    .map((h) => ({ name: h.name, present: true }));

  const lfs = gitOut(['config', '--get', 'filter.lfs.required'], { cwd: root }).trim() === 'true'
    || existsSync(join(root, '.gitattributes'));

  const submodules = gitOut(['submodule', 'status'], { cwd: root }).trim().split(/\r?\n/).filter(Boolean);

  return {
    isRepo: true,
    dir: root,
    name: basename(root),
    branch,
    detached: branch === 'HEAD',
    head,
    shortHead,
    defaultBranch: defaultRef ? defaultRef.replace(/^origin\//, '') : null,
    remotes,
    upstream: upstream || null,
    ahead,
    behind,
    operations: ops,
    stash,
    worktrees,
    signing,
    hooks,
    lfs,
    submodules,
    isShallow: gitOut(['rev-parse', '--is-shallow-repository'], { cwd: root }).trim() === 'true',
    gitVersion: gitOut(['--version']).trim(),
  };
}

const SECRET_REMOTE = /\/\/[^/@\s]+:[^/@\s]+@/;

// ------------------------------------------------------------------ working tree state

const STATUS_MAP = {
  M: 'modified', A: 'added', D: 'deleted', R: 'renamed', C: 'copied', U: 'unmerged', '?': 'untracked', '!': 'ignored',
};

/** Parse `git status --porcelain=v1 -z` into entries with staged/unstaged detail. */
export function status(dir) {
  const r = git(['status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignore-submodules=none'], { cwd: dir });
  if (!r.ok) throw new GpcError(`git status failed: ${r.stderr.trim().slice(0, 300)}`);
  const parts = r.stdout.split('\0');
  const entries = [];
  for (let i = 0; i < parts.length; i++) {
    const rec = parts[i];
    if (!rec || rec.length < 4) continue;
    const x = rec[0]; const y = rec[1]; const path = rec.slice(3);
    let origPath = null;
    if (x === 'R' || x === 'C' || y === 'R' || y === 'C') {
      origPath = parts[i + 1] ?? null;
      i++;
    }
    entries.push({
      path, origPath,
      staged: x !== ' ' && x !== '?',
      unstaged: y !== ' ' && y !== '?',
      untracked: x === '?' && y === '?',
      index: STATUS_MAP[x] ?? x,
      worktree: STATUS_MAP[y] ?? y,
      unmerged: x === 'U' || y === 'U' || (x === 'A' && y === 'A') || (x === 'D' && y === 'D'),
    });
  }
  return entries;
}

/** Staged diff digest: the exact bytes that a commit would contain. */
export function stagedDigest(dir) {
  const r = git(['diff', '--cached', '--binary', '--no-color'], { cwd: dir });
  const names = gitOut(['diff', '--cached', '--name-status'], { cwd: dir });
  return { digest: sha(`${r.stdout}|${names}`, 16), files: names.trim().split(/\r?\n/).filter(Boolean) };
}

export function diffStatFor(dir, paths, { staged = true } = {}) {
  const args = ['diff', '--numstat', ...(staged ? ['--cached'] : [])];
  if (paths?.length) args.push('--', ...paths);
  const out = gitOut(args, { cwd: dir });
  const rows = out.trim().split(/\r?\n/).filter(Boolean).map((l) => {
    const [add, del, file] = l.split('\t');
    return { file, added: Number(add) || 0, deleted: Number(del) || 0 };
  });
  return {
    rows,
    added: rows.reduce((s, r) => s + r.added, 0),
    deleted: rows.reduce((s, r) => s + r.deleted, 0),
  };
}

/** Commits that would leave the local repository on push. */
export function outgoingCommits(dir, { upstream = null, limit = 100 } = {}) {
  const range = upstream ? `${upstream}..HEAD` : 'HEAD';
  const args = upstream
    ? ['log', '--format=%H%x09%h%x09%an%x09%ae%x09%ad%x09%s', '--date=short', range]
    : ['log', '--format=%H%x09%h%x09%an%x09%ae%x09%ad%x09%s', '--date=short', '-n', String(limit), 'HEAD'];
  const out = gitOut(args, { cwd: dir });
  const commits = out.trim().split(/\r?\n/).filter(Boolean).map((line) => {
    const [hash, short, author, email, date, ...subject] = line.split('\t');
    return { hash, short, author, email, date, subject: subject.join('\t') };
  });
  return { range, scope: upstream ? 'unpushed commits (upstream..HEAD)' : `newest ${limit} commits (no upstream configured)`, commits };
}

/**
 * Fetch the target branch and compare local and remote. A first push (branch not yet
 * on the remote) is NOT divergent; a moved remote is.
 */
export function syncState(dir, { remote, branch, offline = false }) {
  const ref = `refs/remotes/${remote}/${branch}`;
  let fetched = false;
  let fetchError = null;
  if (!offline) {
    const f = git(['fetch', '--no-tags', remote, `refs/heads/${branch}:${ref}`], { cwd: dir, timeout: 90000 });
    fetched = f.ok;
    if (!f.ok) fetchError = redactUrl(`${f.stderr}`.trim()).slice(0, 300) || `fetch exited ${f.status}`;
  }
  const exists = git(['show-ref', '--verify', '--quiet', ref], { cwd: dir }).status === 0;
  if (!exists) return { fetched, fetchError, exists: false, ahead: null, behind: null, diverged: false };
  const ahead = Number(gitOut(['rev-list', '--count', `${ref}..HEAD`], { cwd: dir }).trim() || 0);
  const behind = Number(gitOut(['rev-list', '--count', `HEAD..${ref}`], { cwd: dir }).trim() || 0);
  const remoteSha = gitOut(['rev-parse', ref], { cwd: dir }).trim();
  return { fetched, fetchError, exists: true, ahead, behind, diverged: behind > 0 && ahead > 0, remoteSha, ref };
}

export function hasRemoteBranch(dir, remote, branch) {
  const r = git(['ls-remote', '--heads', remote, branch], { cwd: dir, timeout: 60000 });
  if (!r.ok) return { verified: false, reason: r.stderr.trim().slice(0, 200) };
  return { verified: true, exists: r.stdout.trim().length > 0, sha: r.stdout.trim().split(/\s+/)[0] ?? null };
}

export function remoteHead(dir, remote, branch) {
  const r = git(['ls-remote', remote, `refs/heads/${branch}`], { cwd: dir, timeout: 60000 });
  if (!r.ok) return { verified: false, reason: r.stderr.trim().slice(0, 200) };
  const line = r.stdout.trim();
  if (!line) return { verified: true, exists: false, sha: null };
  return { verified: true, exists: true, sha: line.split(/\s+/)[0] };
}

export function relativePath(root, p) { return relative(root, resolve(root, p)).split('\\').join('/'); }
