// Pre-publication security audit: working tree, staged content and — critically —
// the outgoing commit history that a push would publish.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { statSync, existsSync, readFileSync } from 'node:fs';
import { gitOut, sha, redact, AGENTS_HOME } from './git.mjs';
import { BLOCKED_PATTERNS } from './classify.mjs';

const TOOLCHAIN = [
  process.env.GPC_TOOLCHAIN_BIN,
  join(AGENTS_HOME, 'compliance-toolchain', 'bin'),
  join(process.env.USERPROFILE || process.env.HOME || '', '.agents', 'compliance-toolchain', 'bin'),
].filter(Boolean);

export function findTool(name) {
  const exts = process.platform === 'win32' ? ['.exe', ''] : [''];
  const dirs = [...TOOLCHAIN, ...(process.env.PATH ?? '').split(process.platform === 'win32' ? ';' : ':')];
  for (const d of dirs) {
    if (!d) continue;
    for (const ext of exts) {
      const p = join(d, `${name}${ext}`);
      try { if (statSync(p).isFile()) return p; } catch {}
    }
  }
  return null;
}

function parseJsonFile(p) {
  try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; }
}

/**
 * Scan the commits that a push would publish. A secret that is already committed is
 * a blocker even when the working tree is clean: rewriting history is not something
 * this skill does.
 */
export function scanOutgoingHistory(dir, { range, maxSeconds = 180, workDir }) {
  const bin = findTool('gitleaks');
  if (!bin) {
    return { status: 'NOT VERIFIED', reason: 'gitleaks not installed; outgoing history was not scanned', findings: [] };
  }
  const report = join(workDir, 'gitleaks-history.json');
  const logOpts = range || 'HEAD';
  const res = spawnTool(bin, ['git', dir, '--log-opts', logOpts, '--report-format', 'json',
    '--report-path', report, '--no-banner', '--redact', '--exit-code', '0', '--max-target-megabytes', '4'], { timeout: maxSeconds * 1000 });
  const data = parseJsonFile(report);
  if (data === null) {
    return { status: 'NOT VERIFIED', reason: `gitleaks produced no report (exit ${res.status}): ${(res.stderr || '').split('\n')[0].slice(0, 200)}`, findings: [] };
  }
  const findings = (Array.isArray(data) ? data : []).map((leak) => ({
    rule: `gitleaks.${leak.RuleID ?? 'unknown'}`,
    severity: /generic-api-key/i.test(leak.RuleID ?? '') ? 'medium' : /aws|private-key|openai|github|slack|stripe/i.test(leak.RuleID ?? '') ? 'critical' : 'high',
    confidence: /generic-api-key/i.test(leak.RuleID ?? '') ? 'suspected' : 'confirmed',
    commit: leak.Commit ?? null,
    file: leak.File ?? '',
    line: leak.StartLine ?? 1,
    title: `Secret in outgoing history: ${leak.RuleID ?? 'unknown'}`,
    evidence: redact(`match length ${String(leak.Match ?? leak.Secret ?? '').length}`),
  }));
  return { status: 'PASS', tool: bin, range: logOpts, findings, note: `${findings.length} record(s)` };
}

function spawnTool(bin, args, opts = {}) {
  const res = spawnSync(bin, args, {
    encoding: 'utf8', timeout: opts.timeout ?? 120000, shell: false,
    maxBuffer: 64 * 1024 * 1024, windowsHide: true,
    env: { PATH: process.env.PATH ?? '', HOME: process.env.HOME ?? process.env.USERPROFILE ?? '',
      SystemRoot: process.env.SystemRoot ?? '', TEMP: process.env.TEMP ?? '', TMP: process.env.TMP ?? '',
      NO_COLOR: '1', CI: '1' },
  });
  return {
    status: res.status, stdout: res.stdout ?? '', stderr: res.stderr ?? '',
    error: res.error ? String(res.error.message ?? res.error) : null,
  };
}

/**
 * Path of the audit engine. AGENTS_HOME may be redirected (tests, alternate setups),
 * so the real home is a fallback: the engine is a shared integration, not local state.
 */
export function auditEnginePath() {
  const candidates = [
    process.env.GPC_AUDIT_ENGINE,
    join(AGENTS_HOME, 'skills', 'engineering-health-audit', 'scripts', 'eha.mjs'),
    join(process.env.USERPROFILE || process.env.HOME || '', '.agents', 'skills', 'engineering-health-audit', 'scripts', 'eha.mjs'),
  ].filter(Boolean);
  return candidates.find((p) => existsSync(p)) ?? null;
}

/** Worktree/staged secret scan through the audit engine when available. */
export function scanWorktreeViaAudit(dir) {
  const eha = auditEnginePath();
  if (!eha) {
    return { status: 'NOT VERIFIED', reason: 'engineering-health-audit not installed; quality and secret gates cannot run', findings: [] };
  }
  const r = spawnTool(process.execPath, [eha, 'scan', '--project', dir, '--mode', 'quick', '--invoked', '--json', '--quiet'], { timeout: 240000 });
  let parsed = null;
  try { parsed = JSON.parse(r.stdout); } catch { parsed = null; }
  if (!parsed) {
    return { status: 'NOT VERIFIED', reason: `audit engine produced no JSON (exit ${r.status}): ${(r.stderr || '').split('\n')[0].slice(0, 200)}`, findings: [] };
  }
  return {
    status: 'PASS',
    runId: parsed.runId,
    summary: parsed.summary,
    report: parsed.report,
    findings: [],
    secretGate: (parsed.gates ?? []).find((g) => g.id === 'secrets')?.status ?? 'NOT VERIFIED',
    criticalGate: (parsed.gates ?? []).find((g) => g.id === 'critical')?.status ?? 'NOT VERIFIED',
    grade: parsed.overall ?? null,
  };
}

/** Deterministic file-level checks: blocked names, oversize, binary content. */
export function scanFiles(dir, paths, { maxBytes = 5 * 1024 * 1024 } = {}) {
  const findings = [];
  for (const p of paths) {
    const abs = join(dir, p);
    for (const rule of BLOCKED_PATTERNS) {
      if (rule.re.test(p)) {
        findings.push({
          rule: 'blocked-path', severity: 'critical', confidence: 'confirmed',
          file: p, title: `Prohibited file in the publication scope (${rule.why})`,
          remediation: 'Remove it from the index, add it to .gitignore, and never publish it.',
        });
        break;
      }
    }
    let st;
    try { st = statSync(abs); } catch { continue; }
    if (!st.isFile()) continue;
    if (st.size > maxBytes) {
      findings.push({
        rule: 'oversize-file', severity: 'high', confidence: 'confirmed', file: p,
        title: `File is ${(st.size / 1048576).toFixed(1)} MiB — larger than the ${(maxBytes / 1048576).toFixed(0)} MiB publication limit`,
        remediation: 'Use Git LFS or keep the artefact out of version control.',
      });
    }
    try {
      const head = readFileSync(abs, { encoding: null, flag: 'r' }).subarray(0, 8192);
      if (head.includes(0)) {
        findings.push({
          rule: 'binary-content', severity: 'low', confidence: 'suspected', file: p,
          title: 'Binary content is being published', remediation: 'Confirm this artefact belongs in version control.',
        });
      }
    } catch {}
  }
  return findings;
}

/** Is the working tree changing under us (another agent, a build, a watcher)? */
export function workingTreeStability(dir) {
  const first = gitOut(['status', '--porcelain=v1', '-z'], { cwd: dir });
  const started = Date.now();
  const wait = ms => { const t = Date.now() + ms; while (Date.now() < t) { /* deliberate short wait */ } };
  wait(600);
  const second = gitOut(['status', '--porcelain=v1', '-z'], { cwd: dir });
  return { stable: sha(first, 16) === sha(second, 16), durationMs: Date.now() - started };
}

/** Reject push destinations this skill must never use. */
export function validateRemote(repo, remoteName, { allowLocalPath = true } = {}) {
  const problems = [];
  const remote = (repo.remotes ?? []).find((r) => r.name === remoteName);
  if (!remote) {
    return { ok: false, problems: [`remote "${remoteName}" is not configured — this skill never adds remotes`] };
  }
  if (!remote.pushUrl) problems.push(`remote "${remoteName}" has no push URL`);
  if (remote.hasCredentials) problems.push(`remote "${remoteName}" embeds credentials in its URL — fix the remote configuration first`);
  if (!allowLocalPath && remote.isLocalPath) problems.push(`remote "${remoteName}" is a local path`);
  const url = remote.pushUrl ?? '';
  if (/^(https?|ssh|git):\/\//.test(url) || /^[\w.-]+@[\w.-]+:/.test(url)) {
    // fine: a real network remote that is already configured
  } else if (!/^(\.|\/|[A-Za-z]:[\\/]|file:)/.test(url)) {
    problems.push(`remote "${remoteName}" has an unrecognised URL scheme`);
  }
  return { ok: problems.length === 0, remote, problems };
}
