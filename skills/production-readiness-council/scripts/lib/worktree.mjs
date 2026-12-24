// Isolated remediation worktrees. Fix mode never edits the repository the user is working in:
// it creates a fresh git worktree on its own branch, writes the plan there, and only ever
// applies edits inside that directory. Nothing here pushes, merges, tags or touches a remote.
import { join, resolve, relative, isAbsolute, basename } from 'node:path';
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, readdirSync } from 'node:fs';
import {
  AGENTS_HOME, run, isDir, isFile, assertInside, EhaError, writeJson, readJson,
} from '../../../engineering-health-audit/scripts/lib/util.mjs';
import { projectState, READINESS_ROOT } from './store.mjs';

export const WORKTREES_ROOT = join(AGENTS_HOME, 'worktrees', 'prc');

const git = (args, cwd, timeout = 60000) => run('git', args, { cwd, timeout });

export function repoFactsOf(dir) {
  const inside = git(['rev-parse', '--is-inside-work-tree'], dir, 15000);
  if (inside.status !== 0) return { isRepo: false };
  const head = git(['rev-parse', '--short', 'HEAD'], dir, 15000);
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD'], dir, 15000);
  const status = git(['status', '--porcelain'], dir, 30000);
  const remotes = git(['remote', '-v'], dir, 15000);
  const toplevel = git(['rev-parse', '--show-toplevel'], dir, 15000);
  const top = toplevel.status === 0 ? toplevel.stdout.trim() : null;
  return {
    isRepo: true,
    // Only a project that *is* the repository root can be described by these facts; a
    // subdirectory reports the parent repository's state, which must be labelled as such.
    isRoot: Boolean(top) && resolve(top) === resolve(dir),
    head: head.status === 0 ? head.stdout.trim() : null,
    branch: branch.status === 0 ? branch.stdout.trim() : null,
    dirty: status.status === 0 ? status.stdout.trim().split(/\r?\n/).filter(Boolean).length : null,
    remotes: remotes.status === 0
      ? remotes.stdout.trim().split(/\r?\n/).filter(Boolean)
        .map((l) => l.replace(/(\/\/)[^@/]+@/, '$1«redacted»@'))
      : [],
    toplevel: top ?? resolve(dir),
    statusPorcelain: status.status === 0 ? status.stdout.trim() : '',
  };
}

/**
 * Cooperative coordination with the other skills: an audit, a publication run or another
 * readiness run holding a lock means the tree is in use, so we refuse instead of racing.
 * Both sibling skills key their state directory as "<basename>-<hash>", so a prefix match
 * finds a live lock without duplicating their private naming scheme.
 */
export function coordinationLocks(dir) {
  const short = basename(resolve(dir));
  const found = [];
  for (const kind of ['audits', 'publications']) {
    const base = join(AGENTS_HOME, kind);
    let entries = [];
    try { entries = readdirSync(base); } catch { entries = []; }
    const match = entries.filter((d) => d === short || d.startsWith(`${short}-`));
    if (match.length === 1) {
      const lock = join(base, match[0], '.lock');
      if (isFile(lock)) found.push(lock);
    }
  }
  const own = join(projectState(dir), '.lock');
  if (isFile(own)) found.push(own);
  return found;
}

export function createWorktree(dir, { runId, base = 'HEAD' }) {
  const facts = repoFactsOf(dir);
  if (!facts.isRepo) throw new EhaError(`not a git repository: ${dir} — fix mode needs isolated worktrees`, 2);
  const root = facts.toplevel;
  // Running inside a parent repository would create a worktree of *that* repository, quietly
  // editing something the user did not point at. Only the repository root is an acceptable
  // fix target.
  if (resolve(root) !== resolve(dir)) {
    throw new EhaError(`fix mode needs the repository root: ${dir} is inside ${root}`, 2);
  }
  const locks = coordinationLocks(root);
  if (locks.length) {
    throw new EhaError(`refusing fix mode: another skill holds a lock (${locks.join(', ')}) — retry when it finishes`, 4);
  }
  const path = join(WORKTREES_ROOT, basename(root), runId);
  if (existsSync(path)) throw new EhaError(`worktree already exists: ${path}`, 4);
  mkdirSync(join(path, '..'), { recursive: true });
  const branch = `prc/fix/${runId}`;
  const add = git(['worktree', 'add', '-b', branch, path, base], root, 180000);
  if (add.status !== 0) {
    throw new EhaError(`git worktree add failed: ${(add.stderr || add.stdout || '').trim().slice(0, 300)}`, 4);
  }
  return { path, branch, base, repoRoot: root, headBefore: facts.head };
}

export function listWorktrees(dir) {
  const facts = repoFactsOf(dir);
  if (!facts.isRepo) return [];
  const r = git(['worktree', 'list', '--porcelain'], facts.toplevel, 30000);
  if (r.status !== 0) return [];
  return r.stdout.split(/\r?\n\r?\n/).map((block) => {
    const lines = block.split(/\r?\n/);
    const p = /^worktree (.+)$/.exec(lines[0] ?? '')?.[1];
    const branch = /^branch (.+)$/m.exec(block)?.[1];
    return p ? { path: p, branch: branch?.replace('refs/heads/', '') ?? null } : null;
  }).filter(Boolean);
}

/** Remove a worktree created by this skill. Refuses any path outside the readiness root. */
export function removeWorktree(dir, path) {
  const target = resolve(path);
  const inside = relative(resolve(WORKTREES_ROOT), target);
  if (inside.startsWith('..') || isAbsolute(inside)) {
    throw new EhaError(`refusing to remove ${target} — not a readiness worktree`, 4);
  }
  const facts = repoFactsOf(dir);
  if (!facts.isRepo) throw new EhaError(`not a git repository: ${dir}`, 2);
  const r = git(['worktree', 'remove', '--force', target], facts.toplevel, 120000);
  if (r.status !== 0) {
    try { rmSync(target, { recursive: true, force: true }); } catch { /* reported by existsSync */ }
  }
  git(['worktree', 'prune'], facts.toplevel, 60000);
  return !existsSync(target);
}

export function worktreeDiff(path) {
  const status = git(['status', '--porcelain'], path, 60000);
  const stat = git(['diff', '--stat'], path, 60000);
  return {
    status: status.status === 0 ? status.stdout.trim() : '',
    stat: stat.status === 0 ? stat.stdout.trim() : '',
    untracked: status.status === 0
      ? status.stdout.trim().split(/\r?\n/).filter((l) => l.startsWith('??')).map((l) => l.slice(3).trim())
      : [],
  };
}

const FORBIDDEN = [
  /(^|\/)\.git(\/|$)/i,
  /(^|\/)node_modules(\/|$)/i,
  /(^|\/)\.env(\.|$)/i,
  /(^|\/)\.prc(\/|$)/i,
];

/**
 * Apply a remediation plan inside the worktree only. Every entry is explicit:
 *   { path, action: "create" | "replace", content, expected? }
 * A `replace` without the exact current content (`expected`) is refused, so a stale plan can
 * never overwrite a file that changed in the meantime.
 */
export function applyPlan(worktreePath, plan) {
  const root = resolve(worktreePath);
  if (!isDir(root)) throw new EhaError(`worktree not found: ${root}`, 2);
  const entries = Array.isArray(plan) ? plan : (plan?.entries ?? []);
  if (!entries.length) throw new EhaError('remediation plan has no entries', 2);

  const applied = [];
  for (const entry of entries) {
    const rel = String(entry.path ?? '');
    if (!rel || isAbsolute(rel)) throw new EhaError(`plan entry has no relative path: ${JSON.stringify(entry).slice(0, 120)}`, 2);
    if (FORBIDDEN.some((re) => re.test(rel))) throw new EhaError(`refusing to write protected path: ${rel}`, 4);
    const target = assertInside(root, join(root, rel));
    const action = entry.action ?? 'create';
    if (action === 'create') {
      if (existsSync(target)) throw new EhaError(`refusing to overwrite existing file with action=create: ${rel}`, 4);
      mkdirSync(join(target, '..'), { recursive: true });
      writeFileSync(target, entry.content ?? '', 'utf8');
      applied.push({ path: rel, action });
      continue;
    }
    if (action === 'replace') {
      if (!existsSync(target)) throw new EhaError(`action=replace but the file does not exist: ${rel}`, 4);
      const current = readFileSync(target, 'utf8');
      if (typeof entry.expected !== 'string' || current !== entry.expected) {
        throw new EhaError(`refusing to replace ${rel}: current content does not match the plan (stale plan)`, 4);
      }
      writeFileSync(target, entry.content ?? '', 'utf8');
      applied.push({ path: rel, action });
      continue;
    }
    throw new EhaError(`unknown action "${action}" for ${rel} (expected create or replace)`, 2);
  }
  return applied;
}

export function writePlan(worktreePath, plan, meta = {}) {
  const dir = join(worktreePath, '.prc');
  mkdirSync(dir, { recursive: true });
  writeJson(join(dir, 'plan.json'), { ...meta, entries: plan.entries ?? plan });
  return join(dir, 'plan.json');
}

export function readPlan(file) {
  const data = readJson(file, null);
  if (!data) throw new EhaError(`cannot read plan file: ${file}`, 2);
  return data;
}

export { READINESS_ROOT };
