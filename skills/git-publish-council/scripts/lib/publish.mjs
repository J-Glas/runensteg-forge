// Staging, commit execution and push — with verification at every step.
import { join } from 'node:path';
import { git, gitOut, sha, redact, stagedDigest, remoteHead } from './git.mjs';

/** Stage exactly the paths in a plan entry. Supports deletions via -A. */
export function stageFiles(dir, files) {
  const safe = files.filter((f) => typeof f === 'string' && f && !f.startsWith('-'));
  if (safe.length !== files.length) {
    return { ok: false, reason: 'a path in the plan looked like an option and was rejected' };
  }
  const r = git(['add', '-A', '--', ...safe], { cwd: dir });
  return { ok: r.ok, reason: r.ok ? '' : redact(r.stderr.trim()).slice(0, 300), files: safe };
}

/** What is actually staged right now, and does it equal what we planned? */
export function stagedPaths(dir) {
  const out = gitOut(['diff', '--cached', '--name-only', '-z'], { cwd: dir });
  return out.split('\0').filter(Boolean);
}

export function unstagedPaths(dir) {
  const out = gitOut(['diff', '--name-only', '-z'], { cwd: dir });
  return out.split('\0').filter(Boolean);
}

/**
 * Commit the currently staged content with an explicit message.
 * Never amends, never changes author identity, never bypasses hooks.
 */
export function commit(dir, message, { allowEmpty = false, sign = null, files = null } = {}) {
  // Hooks always run: bypassing them would defeat the repository's own gates.
  // --only with pathspecs commits exactly these paths and leaves anything else the
  // user (or another agent) had staged untouched in the index.
  const finalArgs = ['commit', '-m', message];
  if (files?.length) finalArgs.push('--only', '--', ...files);
  if (allowEmpty) finalArgs.push('--allow-empty');
  if (sign === true) finalArgs.push('-S');
  const r = git(finalArgs, { cwd: dir, timeout: 180000 });
  if (!r.ok) {
    const detail = redact(`${r.stderr}\n${r.stdout}`).trim().slice(0, 1200);
    return { ok: false, reason: detail || `git commit exited ${r.status}`, stdout: r.stdout };
  }
  const head = gitOut(['rev-parse', 'HEAD'], { cwd: dir }).trim();
  const short = gitOut(['rev-parse', '--short', 'HEAD'], { cwd: dir }).trim();
  const show = gitOut(['show', '--stat', '--oneline', '--no-color', 'HEAD'], { cwd: dir });
  const subject = gitOut(['log', '-1', '--format=%s'], { cwd: dir }).trim();
  const committed = gitOut(['show', '--pretty=format:', '--name-only', 'HEAD'], { cwd: dir })
    .split('\n').map((l) => l.trim()).filter(Boolean);
  return { ok: true, hash: head, short, subject, files: committed, stat: show.split(/\r?\n/).slice(0, 40).join('\n') };
}

/**
 * Push one branch to one existing remote. No force, no tags, no upstream guessing
 * beyond the configured tracking branch.
 */
export function push(dir, { remote, branch, setUpstream = false, timeout = 180000 }) {
  if (!remote || !branch) return { ok: false, reason: 'remote and branch are required' };
  if (branch === 'HEAD' || /^[-\s]/.test(branch) || /[:\s]/.test(branch)) {
    return { ok: false, reason: `refusing to push branch "${branch}"` };
  }
  const args = ['push', '--porcelain', remote, `refs/heads/${branch}:refs/heads/${branch}`];
  if (setUpstream) args.push('--set-upstream');
  const r = git(args, { cwd: dir, timeout });
  const porcelain = r.stdout.trim().split(/\r?\n/).filter(Boolean);
  const rejected = porcelain.some((l) => /^!/.test(l)) || /\[rejected\]|non-fast-forward|fetch first/i.test(`${r.stdout}${r.stderr}`);
  return {
    ok: r.ok && !rejected,
    rejected,
    reason: r.ok && !rejected ? '' : redact(`${r.stderr}\n${r.stdout}`).trim().slice(0, 1200),
    porcelain,
    remote,
    branch,
  };
}

/** Verify that the remote actually holds the commit we think we pushed. */
export function verifyRemote(dir, { remote, branch, expectedHash }) {
  const head = remoteHead(dir, remote, branch);
  if (!head.verified) return { verified: false, reason: head.reason ?? 'ls-remote failed' };
  if (!head.exists) return { verified: false, reason: `branch ${branch} does not exist on ${remote} after push` };
  return {
    verified: head.sha === expectedHash,
    remoteSha: head.sha,
    expectedHash,
    reason: head.sha === expectedHash ? '' : `remote holds ${String(head.sha).slice(0, 8)}, expected ${String(expectedHash).slice(0, 8)}`,
  };
}

/** Re-check that nothing changed between review and execution. */
export function revalidate(dir, { expectedDigest, expectedHead }) {
  const head = gitOut(['rev-parse', 'HEAD'], { cwd: dir }).trim();
  const staged = stagedDigest(dir);
  const problems = [];
  if (expectedHead && head !== expectedHead) problems.push(`HEAD moved from ${String(expectedHead).slice(0, 8)} to ${String(head).slice(0, 8)}`);
  if (expectedDigest && staged.digest !== expectedDigest) problems.push('staged content changed since the review');
  return { ok: problems.length === 0, problems, head, staged };
}

export { sha, join };
