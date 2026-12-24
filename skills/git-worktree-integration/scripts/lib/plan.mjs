// Candidate collection, integration planning and worktree administration.
// Nothing here merges or deletes; it only decides, creates the integration worktree and
// records what a human should do about cleanup.
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  GWI_HOME, WORKTREE_ROOT, acquireLock, aheadBehind, git, isDir, isMergedInto, mergeBase,
  operationsIn, readJson, sha8, worktreeStatus, worktreesForBranch, nowId,
} from './git.mjs';

/** Repository-local configuration; read-only, never written by this skill. */
export function loadConfig(root) {
  const raw = readJson(join(root, '.gwi.json'), null) ?? {};
  const repoKey = sha8(root).slice(0, 8);
  return {
    target: typeof raw.target === 'string' ? raw.target : null,
    integrationRoot: typeof raw.integrationRoot === 'string' ? raw.integrationRoot : join(WORKTREE_ROOT, repoKey),
    commands: raw.commands && typeof raw.commands === 'object' ? raw.commands : {},
    ignoreBranches: Array.isArray(raw.ignoreBranches) ? raw.ignoreBranches.filter((b) => typeof b === 'string') : [],
    maxBranches: Number.isFinite(raw.maxBranches) ? Number(raw.maxBranches) : 12,
    integrationPrefix: typeof raw.integrationPrefix === 'string' ? raw.integrationPrefix : 'gwi/integrate/',
    requireVerificationForPromote: raw.requireVerificationForPromote !== false,
    allowSemantic: raw.allowSemantic === true,
  };
}

export function resolveTarget(disco, config, flags) {
  const target = flags.target ?? config.target ?? disco.defaultBranch;
  if (!target) return { target: null, reason: 'no target branch: set --target, .gwi.json target, or create main/master' };
  if (!disco.branches.some((b) => b.name === target)) return { target: null, reason: `target branch "${target}" does not exist locally` };
  return { target, reason: null };
}

/**
 * Classify every local branch against the target.
 * status: eligible | merged | empty | ignored | target | busy | dirty | unknown
 */
export function collectCandidates(disco, target, config) {
  const rows = [];
  for (const branch of disco.branches) {
    const row = {
      name: branch.name,
      head: branch.short,
      subject: branch.subject,
      committedAt: branch.date,
      committedUnix: branch.unix,
      worktrees: worktreesForBranch(disco.worktrees, branch.name).map((w) => w.path),
      ahead: null,
      behind: null,
      status: 'unknown',
      reason: '',
    };
    if (branch.name === target) { row.status = 'target'; row.reason = 'the integration target'; rows.push(row); continue; }
    if (branch.name.startsWith(config.integrationPrefix)) { row.status = 'ignored'; row.reason = 'an integration branch of this skill'; rows.push(row); continue; }
    if (config.ignoreBranches.includes(branch.name)) { row.status = 'ignored'; row.reason = 'listed in .gwi.json ignoreBranches'; rows.push(row); continue; }
    if (disco.isShallow) { row.status = 'unknown'; row.reason = 'shallow clone: counts would be wrong'; rows.push(row); continue; }

    const counts = aheadBehind(disco.dir, target, branch.name);
    row.ahead = counts.ahead;
    row.behind = counts.behind;
    if (counts.ahead === null) { row.status = 'unknown'; row.reason = 'no common ancestor with the target'; rows.push(row); continue; }
    if (counts.ahead === 0) { row.status = 'merged'; row.reason = 'no commits the target does not already have'; rows.push(row); continue; }

    // A branch checked out somewhere must be clean and idle there.
    const holders = row.worktrees;
    let blocked = null;
    for (const path of holders) {
      if (!isDir(path)) continue;
      const ops = operationsIn(path);
      if (ops.ops.length) { blocked = `${path} has an operation in progress: ${ops.ops.join(', ')}`; break; }
      if (ops.indexLock) { blocked = `${path} holds .git/index.lock`; break; }
      const st = worktreeStatus(path);
      if (st.dirty) { blocked = `${path} has ${st.count} uncommitted change(s)`; break; }
    }
    if (blocked) { row.status = 'dirty'; row.reason = blocked; rows.push(row); continue; }
    row.status = 'eligible';
    row.reason = `${counts.ahead} commit(s) ahead of ${target}`;
    rows.push(row);
  }
  return rows;
}

/** Deterministic order: smallest change set first, then oldest commit, then name. */
export function orderCandidates(rows, limit) {
  return rows
    .filter((r) => r.status === 'eligible')
    .sort((a, b) => (a.ahead - b.ahead) || (a.committedUnix - b.committedUnix) || a.name.localeCompare(b.name))
    .slice(0, limit);
}

export function integrationBranchName(config, id = nowId()) {
  return `${config.integrationPrefix}${id}`;
}

export function integrationWorktreePath(config, id) {
  return join(config.integrationRoot, id);
}

/**
 * Create the isolated integration worktree on a new branch from the target.
 * `git worktree add -b <branch> <path> <target>` — no checkout of the user's worktree,
 * no change to the target branch, nothing outside the configured integration root.
 */
export function createIntegrationWorktree(disco, config, target, id) {
  const branch = integrationBranchName(config, id);
  const path = integrationWorktreePath(config, id);
  mkdirSync(config.integrationRoot, { recursive: true });
  if (existsSync(path)) {
    const entries = readdirSync(path);
    if (entries.length > 0) throw new Error(`integration path already exists and is not empty: ${path}`);
  }
  const r = git(['worktree', 'add', '-b', branch, path, target], { cwd: disco.dir, timeoutMs: 180_000 });
  if (!r.ok) {
    return { ok: false, branch, path, error: (r.stderr || r.error || '').trim().slice(0, 400) };
  }
  return { ok: true, branch, path, base: target };
}

/**
 * Merge one branch into the integration worktree.
 * Conflicts are aborted immediately, so the worktree stays pristine for the next candidate.
 */
export function mergeIntoIntegration(path, branch, { noFf = false } = {}) {
  const args = ['merge', '--no-edit'];
  args.push(noFf ? '--no-ff' : '--ff');
  args.push(branch);
  const r = git(args, { cwd: path, timeoutMs: 300_000, env: { GIT_MERGE_AUTOEDIT: 'no' } });
  if (r.ok) {
    const sha = git(['rev-parse', '--short', 'HEAD'], { cwd: path }).stdout.trim();
    return { ok: true, sha, output: (r.stdout || '').trim().slice(0, 400) };
  }
  const conflicted = git(['diff', '--name-only', '--diff-filter=U'], { cwd: path }).stdout
    .split(/\r?\n/).filter(Boolean);
  const abort = git(['merge', '--abort'], { cwd: path });
  return {
    ok: false,
    conflicted,
    aborted: abort.ok,
    error: (r.stderr || r.stdout || r.error || '').trim().slice(0, 600),
  };
}

/** Is the integration worktree still pristine? */
export function integrationState(path) {
  if (!isDir(path)) return { exists: false };
  const status = worktreeStatus(path);
  const ops = operationsIn(path);
  const head = git(['rev-parse', '--short', 'HEAD'], { cwd: path }).stdout.trim();
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: path }).stdout.trim();
  const full = git(['rev-parse', 'HEAD'], { cwd: path }).stdout.trim();
  return { exists: true, clean: !status.dirty, dirtyCount: status.count ?? 0, ops: ops.ops, head, full, branch };
}

/**
 * Cleanup recommendations only. Nothing is deleted, moved or pruned — the output is text a
 * human (or a later, explicitly authorised skill) can act on.
 */
export function cleanupPlan(disco, target, config, { staleDays = 14 } = {}) {
  const recommendations = [];
  const now = Date.now();
  const integrationBranches = disco.branches.filter((b) => b.name.startsWith(config.integrationPrefix));

  for (const wt of disco.worktrees) {
    const isIntegration = wt.branch?.startsWith(config.integrationPrefix) || resolve(wt.path).startsWith(resolve(config.integrationRoot));
    const present = isDir(wt.path);
    let ageDays = null;
    try { ageDays = Math.round((now - statSync(wt.path).mtimeMs) / 86_400_000); } catch { /* missing */ }
    if (!present) {
      recommendations.push({
        kind: 'worktree', target: wt.path, branch: wt.branch, action: 'prune-metadata',
        reason: 'worktree directory is gone; `git worktree prune` would drop the stale metadata',
        command: 'git worktree prune --dry-run', safe: true,
      });
      continue;
    }
    if (wt.locked) {
      recommendations.push({
        kind: 'worktree', target: wt.path, branch: wt.branch, action: 'leave-locked',
        reason: `worktree is locked (${wt.locked}); only its owner may remove it`, command: null, safe: false,
      });
      continue;
    }
    if (!isIntegration) {
      recommendations.push({
        kind: 'worktree', target: wt.path, branch: wt.branch, action: 'keep',
        reason: 'not an integration worktree of this skill; it belongs to a human or another agent',
        command: null, safe: false,
      });
      continue;
    }
    const state = integrationState(wt.path);
    const mergedBranches = wt.branch && target ? isMergedInto(disco.dir, wt.branch, target) : false;
    if (!state.clean) {
      recommendations.push({
        kind: 'worktree', target: wt.path, branch: wt.branch, action: 'keep-dirty',
        reason: `${state.dirtyCount} uncommitted change(s) — removing it would lose work`,
        command: null, safe: false,
      });
      continue;
    }
    if (mergedBranches && ageDays !== null && ageDays >= staleDays) {
      recommendations.push({
        kind: 'worktree', target: wt.path, branch: wt.branch, action: 'remove-candidate',
        reason: `clean, fully merged into ${target}, untouched for ${ageDays} day(s)`,
        command: `git worktree remove "${wt.path}"`,
        followUp: `git branch -d "${wt.branch}"`,
        safe: true,
      });
      continue;
    }
    recommendations.push({
      kind: 'worktree', target: wt.path, branch: wt.branch, action: 'keep',
      reason: mergedBranches
        ? `clean and merged, but younger than ${staleDays} day(s)`
        : `not merged into ${target} yet`,
      command: null, safe: false,
    });
  }

  for (const branch of disco.branches) {
    if (branch.name === target) continue;
    const holders = worktreesForBranch(disco.worktrees, branch.name);
    const merged = isMergedInto(disco.dir, branch.name, target);
    const isIntegration = branch.name.startsWith(config.integrationPrefix);
    if (holders.length > 0) continue; // checked out somewhere: never a removal candidate
    if (merged) {
      recommendations.push({
        kind: 'branch', target: branch.name, action: isIntegration ? 'remove-candidate' : 'merged-elsewhere',
        reason: `fully merged into ${target} and not checked out in any worktree`,
        command: `git branch -d "${branch.name}"`,
        safe: isIntegration,
      });
    } else if (isIntegration) {
      recommendations.push({
        kind: 'branch', target: branch.name, action: 'keep',
        reason: `integration branch not merged into ${target}`,
        command: null, safe: false,
      });
    }
  }

  for (const stale of staleIntegrationDirs(config)) {
    recommendations.push({
      kind: 'directory', target: stale, action: 'inspect',
      reason: 'directory under the integration root that git no longer tracks as a worktree',
      command: `git worktree prune --dry-run`, safe: false,
    });
  }

  return recommendations;
}

function staleIntegrationDirs(config) {
  try {
    const entries = readdirSync(config.integrationRoot, { withFileTypes: true }).filter((e) => e.isDirectory());
    return entries.map((e) => join(config.integrationRoot, e.name)).filter((p) => !existsSync(join(p, '.git')));
  } catch {
    return [];
  }
}

export function runDir(repoName, id) {
  return join(GWI_HOME, repoName, 'runs', id);
}

export function cleanupEmptyIntegrationRoot(config) {
  try {
    if (existsSync(config.integrationRoot) && readdirSync(config.integrationRoot).length === 0) {
      rmSync(config.integrationRoot, { recursive: true, force: true });
    }
  } catch { /* best effort */ }
}

export { acquireLock, mergeBase, nowId };
