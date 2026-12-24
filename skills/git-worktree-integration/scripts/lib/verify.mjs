// Verification gates inside the integration worktree, and the guarded promotion step.
// Commands come from package.json scripts (or .gwi.json) and run with a timeout; a gate
// that cannot run is NOT VERIFIED, never a pass.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { git, isDir, isMergedInto, operationsIn, readJson, worktreeStatus, worktreesForBranch } from './git.mjs';

const DEFAULT_TIMEOUT_MS = 15 * 60 * 1000;
const DETECT = [
  ['typecheck', ['typecheck', 'tsc', 'types']],
  ['test', ['test', 'tests', 'vitest', 'jest']],
  ['build', ['build']],
  ['lint', ['lint']],
];

/** Which gates exist for this repository, and how to run them. */
export function detectCommands(root, overrides = {}) {
  const pkg = readJson(join(root, 'package.json'), null);
  const scripts = pkg?.scripts ?? {};
  const detected = {};
  for (const [gate, names] of DETECT) {
    const hit = names.find((n) => typeof scripts[n] === 'string');
    if (hit) detected[gate] = { command: ['pnpm', 'run', hit], source: `package.json scripts.${hit}`, timeoutMs: DEFAULT_TIMEOUT_MS };
  }
  if (existsSync(join(root, 'pyproject.toml')) && !detected.test) {
    detected.test = { command: ['python', '-m', 'pytest', '-q'], source: 'pyproject.toml', timeoutMs: DEFAULT_TIMEOUT_MS };
  }
  return { ...detected, ...sanitizeOverrides(overrides) };
}

/**
 * `.gwi.json` commands: either an argv array (preferred, no quoting rules) or a string,
 * which is split on whitespace because nothing here goes through a shell.
 */
function sanitizeOverrides(overrides) {
  const out = {};
  const toArgv = (value) => (Array.isArray(value)
    ? value.filter((part) => typeof part === 'string' && part !== '')
    : String(value).trim().split(/\s+/).filter(Boolean));
  for (const [gate, value] of Object.entries(overrides ?? {})) {
    if (typeof value === 'string' || Array.isArray(value)) {
      const argv = toArgv(value);
      if (argv.length) out[gate] = { command: argv, source: '.gwi.json', timeoutMs: DEFAULT_TIMEOUT_MS };
      continue;
    }
    if (value && typeof value === 'object' && (typeof value.command === 'string' || Array.isArray(value.command))) {
      const argv = toArgv(value.command);
      if (!argv.length) continue;
      out[gate] = {
        command: argv,
        source: '.gwi.json',
        timeoutMs: Number(value.timeoutMs) > 0 ? Number(value.timeoutMs) : DEFAULT_TIMEOUT_MS,
      };
    }
  }
  return out;
}

/**
 * Run the gates in `cwd`. Status per gate: PASS | FAIL | NOT APPLICABLE | NOT VERIFIED.
 * Command output is bounded and never contains environment dumps.
 */
export function runGates(cwd, commands, { skip = false, only = null } = {}) {
  const results = [];
  const gates = Object.keys(commands).filter((g) => !only || only.includes(g));
  if (skip) {
    for (const gate of gates) {
      results.push({ id: gate, status: 'NOT VERIFIED', detail: 'commands skipped with --skip-commands', command: commands[gate].command.join(' ') });
    }
    return results;
  }
  if (gates.length === 0) {
    return [{ id: 'commands', status: 'NOT APPLICABLE', detail: 'no test, typecheck, build or lint command found', command: null }];
  }
  for (const gate of gates) {
    const spec = commands[gate];
    const started = Date.now();
    const run = spawnBounded(spec.command, cwd, spec.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    const durationMs = Date.now() - started;
    let status;
    if (run.spawnError) status = 'NOT VERIFIED';
    else if (run.timedOut) status = 'FAIL';
    else status = run.code === 0 ? 'PASS' : 'FAIL';
    results.push({
      id: gate,
      status,
      command: spec.command.join(' '),
      source: spec.source,
      exitCode: run.code,
      durationMs,
      detail: run.timedOut
        ? `timed out after ${Math.round((spec.timeoutMs ?? DEFAULT_TIMEOUT_MS) / 1000)} s`
        : run.spawnError
          ? `could not start: ${run.spawnError}`
          : tail(run.out, 600),
    });
  }
  return results;
}

function tail(text, limit) {
  const clean = String(text ?? '').replace(/\u001b\[[0-9;]*m/g, '').trim();
  return clean.length <= limit ? clean : `…${clean.slice(-limit)}`;
}

function spawnBounded(command, cwd, timeoutMs) {
  const r = spawnSync(command[0], command.slice(1), {
    cwd, encoding: 'utf8', timeout: timeoutMs, maxBuffer: 8 * 1024 * 1024, shell: false,
    env: { ...process.env, CI: '1', GIT_TERMINAL_PROMPT: '0' },
  });
  return {
    code: r.status,
    out: `${r.stdout ?? ''}\n${r.stderr ?? ''}`,
    timedOut: r.error?.code === 'ETIMEDOUT',
    spawnError: r.error && r.error.code !== 'ETIMEDOUT' ? r.error.message : null,
  };
}

// ---------------------------------------------------------------- promotion

/**
 * Is the target branch in a state where integrating into it is safe?
 * Requirements: checked out in exactly one worktree, that worktree clean, no operation in
 * progress, no index.lock, and no other integration lock.
 */
export function targetReadiness(disco, target) {
  const holders = worktreesForBranch(disco.worktrees, target);
  const problems = [];
  if (holders.length === 0) {
    problems.push(`${target} is not checked out in any worktree; promote needs a clean, unoccupied target worktree`);
    return { ready: false, worktree: null, problems, holders };
  }
  if (holders.length > 1) {
    problems.push(`${target} is checked out in ${holders.length} worktrees: ${holders.map((h) => h.path).join(', ')}`);
    return { ready: false, worktree: null, problems, holders };
  }
  const worktree = holders[0];
  if (!isDir(worktree.path)) {
    problems.push(`target worktree ${worktree.path} does not exist`);
    return { ready: false, worktree, problems, holders };
  }
  if (worktree.locked) problems.push(`target worktree is locked (${worktree.locked})`);
  const ops = operationsIn(worktree.path);
  if (ops.ops.length) problems.push(`${worktree.path} has an operation in progress: ${ops.ops.join(', ')}`);
  if (ops.indexLock) problems.push(`${worktree.path} holds .git/index.lock`);
  const status = worktreeStatus(worktree.path);
  if (!status.ok) problems.push(`git status failed in ${worktree.path}: ${status.error}`);
  else if (status.dirty) problems.push(`${worktree.path} has ${status.count} uncommitted change(s)`);
  return { ready: problems.length === 0, worktree, problems, holders };
}

/**
 * Fast-forward the target branch to the integration branch.
 * Only a fast-forward is allowed: no merge commit is invented, and nothing is rewritten.
 */
export function promoteIntegration(disco, { branch, target, worktree }) {
  const wasAncestor = isMergedInto(disco.dir, branch, target);
  if (wasAncestor) {
    return { ok: true, alreadyMerged: true, sha: git(['rev-parse', '--short', target], { cwd: disco.dir }).stdout.trim() };
  }
  const ffPossible = git(['merge-base', '--is-ancestor', target, branch], { cwd: disco.dir }).ok;
  if (!ffPossible) {
    return {
      ok: false,
      reason: `${target} has commits the integration branch does not have; a fast-forward is impossible and this skill never creates merge commits or rewrites history`,
    };
  }
  const before = git(['rev-parse', 'HEAD'], { cwd: worktree.path }).stdout.trim();
  const merge = git(['merge', '--ff-only', branch], { cwd: worktree.path, timeoutMs: 180_000 });
  if (!merge.ok) {
    return { ok: false, reason: (merge.stderr || merge.stdout || '').trim().slice(0, 400), before };
  }
  const after = git(['rev-parse', 'HEAD'], { cwd: worktree.path }).stdout.trim();
  const status = worktreeStatus(worktree.path);
  return {
    ok: true,
    before,
    after,
    shortAfter: git(['rev-parse', '--short', 'HEAD'], { cwd: worktree.path }).stdout.trim(),
    cleanAfter: !status.dirty,
    stdout: (merge.stdout || '').trim().slice(0, 400),
  };
}
