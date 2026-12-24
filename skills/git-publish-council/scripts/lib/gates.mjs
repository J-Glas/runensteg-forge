// Publication gates. Four statuses only, and NOT VERIFIED never means PASS.
import { join } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { AGENTS_HOME, readJson } from './git.mjs';

export const STATUS = ['PASS', 'FAIL', 'NOT APPLICABLE', 'NOT VERIFIED'];

const auditScript = () => {
  const candidates = [
    process.env.GPC_AUDIT_ENGINE,
    join(AGENTS_HOME, 'skills', 'engineering-health-audit', 'scripts', 'eha.mjs'),
    join(process.env.USERPROFILE || process.env.HOME || '', '.agents', 'skills', 'engineering-health-audit', 'scripts', 'eha.mjs'),
  ].filter(Boolean);
  return candidates.find((p) => existsSync(p)) ?? null;
};

/** Reuse the audit engine's stack detection instead of duplicating it. */
export function detectCommands(dir) {
  const eha = auditScript();
  if (eha && existsSync(eha)) {
    const r = spawnSync(process.execPath, [eha, 'discover', '--project', dir], {
      encoding: 'utf8', timeout: 60000, shell: false, maxBuffer: 16 * 1024 * 1024,
    });
    try {
      const parsed = JSON.parse(r.stdout);
      return { source: 'engineering-health-audit discover', commands: parsed.commands ?? {}, stack: parsed.stack ?? null };
    } catch { /* fall through to the manifest */ }
  }
  // Fallback: read the manifest directly. Documented as a fallback, not the primary path.
  const pkg = readJson(join(dir, 'package.json'), null);
  const commands = {};
  if (pkg?.scripts) {
    const pm = existsSync(join(dir, 'pnpm-lock.yaml')) ? 'pnpm' : existsSync(join(dir, 'yarn.lock')) ? 'yarn' : 'npm';
    if (pkg.scripts.build) commands.build = [pm, 'run', 'build'];
    if (pkg.scripts.test) commands.test = [pm, 'run', 'test'];
    if (pkg.scripts.typecheck) commands.typecheck = [pm, 'run', 'typecheck'];
    if (pkg.scripts.lint) commands.lint = [pm, 'run', 'lint'];
  }
  return { source: 'package.json (audit engine unavailable)', commands, stack: null };
}

function runCommand(argv, cwd, timeout = 600000) {
  const [cmd, ...args] = argv;
  const isWin = process.platform === 'win32';
  let bin = cmd;
  let fullArgs = args;
  const { spawnSync: spawn } = { spawnSync };
  // Windows .cmd shims need cmd.exe, with strictly validated arguments.
  if (isWin && /^(npm|pnpm|yarn|npx)$/.test(cmd)) {
    if (args.some((a) => !/^[\w./:=@%+-]+$/.test(String(a)))) {
      return { status: 'NOT VERIFIED', reason: 'refused to pass an unsafe argument to a package-manager shim' };
    }
    bin = process.env.ComSpec || 'cmd.exe';
    fullArgs = ['/d', '/s', '/c', `${cmd}.cmd`, ...args];
  }
  const res = spawn(bin, fullArgs, {
    cwd, encoding: 'utf8', timeout, shell: false, maxBuffer: 32 * 1024 * 1024, windowsHide: true,
    env: { PATH: process.env.PATH ?? '', HOME: process.env.HOME ?? '', SystemRoot: process.env.SystemRoot ?? '',
      TEMP: process.env.TEMP ?? '', TMP: process.env.TMP ?? '', NO_COLOR: '1', CI: '1', USERPROFILE: process.env.USERPROFILE ?? '' },
  });
  if (res.error && /ENOENT|EINVAL|EACCES/i.test(String(res.error.message ?? ''))) {
    return { status: 'NOT VERIFIED', reason: String(res.error.message).slice(0, 200) };
  }
  const tail = `${res.stdout ?? ''}\n${res.stderr ?? ''}`.trim().slice(-3000);
  if (res.signal === 'SIGTERM') return { status: 'FAIL', reason: `timed out after ${timeout}ms`, output: tail };
  return { status: res.status === 0 ? 'PASS' : 'FAIL', reason: res.status === 0 ? '' : `exit ${res.status}`, output: tail };
}

export const GATES = [
  { id: 'secrets-worktree', title: 'No credential in the working tree or staged content', blocking: true },
  { id: 'secrets-history', title: 'No credential in the outgoing commit history', blocking: true },
  { id: 'prohibited-files', title: 'No prohibited file in the publication scope', blocking: true },
  { id: 'oversize', title: 'No oversized or binary artefact', blocking: true },
  { id: 'critical-findings', title: 'No confirmed critical finding in the changed code', blocking: true },
  { id: 'conflicts', title: 'No unresolved merge state', blocking: true },
  { id: 'tree-stable', title: 'Working tree stable during review', blocking: true },
  { id: 'tests', title: 'Tests pass', blocking: true },
  { id: 'typecheck', title: 'Type check passes', blocking: true },
  { id: 'lint', title: 'Lint passes', blocking: false },
  { id: 'divergence', title: 'No unreviewed upstream divergence', blocking: true },
  { id: 'remote', title: 'Push destination is an existing authorised remote', blocking: true },
  { id: 'branch-protection', title: 'Branch protection requirements known', blocking: false },
  { id: 'ci-status', title: 'CI status verified', blocking: false },
];

const gate = (id) => GATES.find((g) => g.id === id);

function mk(id, status, evidence, extra = {}) {
  const def = gate(id) ?? { id, title: id, blocking: true };
  return { id, title: def.title, blocking: def.blocking, status: STATUS.includes(status) ? status : 'NOT VERIFIED', evidence, ...extra };
}

/**
 * Evaluate every publication gate.
 * @param {object} ctx discovery + scan results + options
 */
export function evaluate({ repo, entries, scope, scan, commands, options = {}, signals = {} }) {
  const out = [];

  // --- secrets in the working tree (audit engine) ---
  if (!scan.worktree) {
    out.push(mk('secrets-worktree', 'NOT VERIFIED', 'audit engine unavailable'));
  } else if (scan.worktree.status === 'NOT VERIFIED') {
    out.push(mk('secrets-worktree', 'NOT VERIFIED', scan.worktree.reason));
  } else {
    const st = scan.worktree.secretGate;
    out.push(mk('secrets-worktree', st === 'PASS' ? 'PASS' : st === 'FAIL' ? 'FAIL' : 'NOT VERIFIED',
      `audit run ${scan.worktree.runId}: secrets gate ${st}`));
  }

  // --- secrets in outgoing history (gitleaks over the push range) ---
  if (!scan.history || scan.history.status === 'NOT VERIFIED') {
    out.push(mk('secrets-history', 'NOT VERIFIED', scan.history?.reason ?? 'history not scanned'));
  } else {
    const confirmed = scan.history.findings.filter((f) => f.confidence === 'confirmed');
    const suspected = scan.history.findings.filter((f) => f.confidence !== 'confirmed');
    // History is expensive to fix and already published to whoever fetched it: any match
    // blocks, and a suspected-only match needs an explicit override to proceed.
    const blocked = confirmed.length > 0 || (suspected.length > 0 && !options.allowSuspectedHistory);
    out.push(mk('secrets-history', blocked ? 'FAIL' : 'PASS',
      `${confirmed.length} confirmed, ${suspected.length} suspected match(es) in ${scan.history.range}`
      + (suspected.length && options.allowSuspectedHistory ? ' — suspected matches cleared by flag' : '')));
  }

  // --- prohibited / oversize files ---
  const fileFindings = scan.files ?? [];
  const prohibited = fileFindings.filter((f) => f.rule === 'blocked-path');
  out.push(mk('prohibited-files', prohibited.length ? 'FAIL' : 'PASS',
    prohibited.length ? prohibited.map((f) => f.file).join(', ').slice(0, 300) : `${scope.publishable.length} file(s) checked`));
  const oversize = fileFindings.filter((f) => f.rule === 'oversize-file' || f.rule === 'binary-content');
  out.push(mk('oversize', oversize.length ? 'FAIL' : 'PASS',
    oversize.length ? oversize.map((f) => f.file).join(', ').slice(0, 300) : 'no artefact above the limit'));

  // --- critical findings from the audit engine ---
  if (scan.worktree?.status === 'PASS') {
    const c = scan.worktree.summary?.bySeverity?.critical ?? null;
    out.push(mk('critical-findings', scan.worktree.criticalGate === 'PASS' ? 'PASS' : scan.worktree.criticalGate === 'FAIL' ? 'FAIL' : 'NOT VERIFIED',
      c === null ? 'audit summary unavailable' : `${c} confirmed critical finding(s)`));
  } else {
    out.push(mk('critical-findings', 'NOT VERIFIED', 'audit engine unavailable'));
  }

  // --- merge state ---
  const unmerged = entries.filter((e) => e.unmerged);
  const ops = repo.operations ?? {};
  const activeOps = ['rebase', 'cherryPick', 'merge', 'revert', 'bisect'].filter((k) => ops[k]);
  out.push(mk('conflicts', unmerged.length || activeOps.length ? 'FAIL' : 'PASS',
    `${unmerged.length} unmerged path(s)${activeOps.length ? `, active ${activeOps.join('/')}` : ''}`));

  // --- tree stability ---
  out.push(options.stability
    ? mk('tree-stable', options.stability.stable ? 'PASS' : 'FAIL',
      options.stability.stable ? 'status digest unchanged during review' : 'working tree changed during review — another process may be writing')
    : mk('tree-stable', 'NOT VERIFIED', 'stability probe not run'));

  // --- command gates ---
  // gate id -> command key: the manifest calls it "test", the gate calls it "tests"
  for (const [id, key] of [['tests', 'test'], ['typecheck', 'typecheck'], ['lint', 'lint']]) {
    const argv = commands[key];
    if (!argv) { out.push(mk(id, 'NOT APPLICABLE', `no ${key} command detected`)); continue; }
    if (!signals[key]) { out.push(mk(id, 'NOT VERIFIED', `${argv.join(' ')} was not executed`)); continue; }
    out.push(mk(id, signals[key].status, `${argv.join(' ')}${signals[key].reason ? ` — ${signals[key].reason}` : ''}`));
  }

  // --- divergence (push gate) ---
  const sync = options.sync;
  if (!(repo.remotes ?? []).length) {
    out.push(mk('divergence', 'NOT APPLICABLE', 'no remote configured (local-only repository)'));
  } else if (sync && sync.exists === false) {
    out.push(mk('divergence', 'NOT APPLICABLE',
      `branch "${options.branch ?? repo.branch}" is not published on ${options.remote ?? 'the remote'} yet — first push`));
  } else if (sync && sync.exists) {
    out.push(mk('divergence', (sync.behind ?? 0) > 0 ? 'FAIL' : 'PASS',
      `ahead ${sync.ahead}, behind ${sync.behind}${sync.diverged ? ' (histories diverged)' : ''} vs ${sync.ref}`));
  } else if (repo.upstream) {
    out.push(mk('divergence', (repo.behind ?? 0) > 0 ? 'FAIL' : 'PASS',
      `ahead ${repo.ahead ?? 0}, behind ${repo.behind ?? 0} (${repo.upstream})`));
  } else {
    out.push(mk('divergence', 'NOT VERIFIED', 'remote could not be fetched; divergence is unknown'));
  }

  // --- remote destination ---
  const remoteCheck = options.remoteCheck;
  if (!remoteCheck) out.push(mk('remote', 'NOT VERIFIED', 'no push destination evaluated'));
  else if (remoteCheck.ok) out.push(mk('remote', 'PASS', `${remoteCheck.remote.name} → ${remoteCheck.remote.pushUrl}`));
  else out.push(mk('remote', 'FAIL', remoteCheck.problems.join('; ')));

  // --- things this skill genuinely cannot see ---
  out.push(mk('branch-protection', 'NOT VERIFIED',
    'branch protection and required reviews live in the hosting provider; no provider API is called'));
  out.push(mk('ci-status', 'NOT VERIFIED',
    'remote CI state requires the provider API or a completed push; a successful push is not a green pipeline'));

  const failures = out.filter((g) => g.blocking && g.status === 'FAIL');
  const unverified = out.filter((g) => g.blocking && g.status === 'NOT VERIFIED');
  // Divergence and the remote destination are push concerns: a diverged remote must not
  // prevent local commits, and a bad remote must not block them either.
  const pushOnly = new Set(['divergence', 'remote']);
  const commitFailures = failures.filter((g) => !pushOnly.has(g.id));
  const verdict = failures.length ? 'BLOCKED' : unverified.length ? 'BLOCKED_ON_UNVERIFIED' : 'PASS';
  return {
    gates: out,
    ok: failures.length === 0,
    canCommit: commitFailures.length === 0,
    canPush: failures.length === 0 && unverified.length === 0,
    blockers: failures.map((g) => `${g.id}: ${g.evidence}`),
    unverified: unverified.map((g) => `${g.id}: ${g.evidence}`),
    verdict,
  };
}

/** Run the publication-relevant subset of project commands. */
export function runGateCommands(commands, dir, { include = ['typecheck', 'lint', 'test'], timeout = 600000 } = {}) {
  const signals = {};
  for (const name of include) {
    const argv = commands[name];
    if (!argv) continue;
    signals[name] = runCommand(argv, dir, timeout);
  }
  return signals;
}

