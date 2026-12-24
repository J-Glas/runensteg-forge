#!/usr/bin/env node
// production-readiness-council — deterministic readiness & commercial-protection engine.
//
// Manual invocation only. `audit`/`review`, `verify`, `fix` and `all-projects` refuse to run
// without an explicit invocation token (`--invoked` or PRC_INVOKED=1). Read-only commands
// (`doctor`, `guard`, `history`, `report`, `projects`) need no token.
//
// Reused, not re-implemented: the finding/gate/scoring primitives, the filesystem walker,
// the tool runners (gitleaks), the command detection and the project registry all come from
// the engineering-health-audit skill; git facts come from the git-publish-council conventions.
import { join, resolve, basename } from 'node:path';
import { homedir } from 'node:os';
import { readFileSync } from 'node:fs';
import {
  run, readJson, writeJson, writeText, ensureDir, walk, isDir, isFile, nowId, log, EhaError,
  AGENTS_HOME, redact,
} from '../../engineering-health-audit/scripts/lib/util.mjs';
import { detectStack, defaultCommands } from '../../engineering-health-audit/scripts/lib/stack.mjs';
import { DEFAULT_IGNORE } from '../../engineering-health-audit/scripts/lib/builtin.mjs';
import { runGitleaks, runStep, resolveBin, toolVersion } from '../../engineering-health-audit/scripts/lib/tools.mjs';
import { registry, saveRegistry, auditSlug } from '../../engineering-health-audit/scripts/lib/history.mjs';
import { AREAS, AREA_MODES, buildContext, runReadiness, normalize, dedupe, summarize } from './lib/readiness.mjs';
import {
  GATES, acquireLock, evaluateGates, latestRun, listRuns, loadRun, overallScore, projectState,
  saveRun, scoreAreas, treeFingerprint, writeArtifact,
} from './lib/store.mjs';
import {
  applyPlan, coordinationLocks, createWorktree, listWorktrees, readPlan, removeWorktree, repoFactsOf,
  worktreeDiff, writePlan,
} from './lib/worktree.mjs';
import { renderPortfolio, renderReport } from './lib/report.mjs';

const VERSION = '1.0.0';
const BUDGET_DEFAULT = 600000;

const HELP = `production-readiness-council (manual invocation only) · v${VERSION}

  node prc.mjs <command> [options]

Commands
  audit               Read-only production-readiness audit (default)
  review              Alias of audit (read-only)
  all-projects        Audit every project in the explicit registry, then compare
  fix                 Create an isolated git worktree and materialise the remediation plan
  verify              Re-run and compare against the previous run (optionally in a worktree)
  report              Re-render the report of a stored run
  history             Runs and trend for one project
  projects            list | add <path> | remove <name>
  doctor              Toolchain and integration capability matrix
  guard               Print the invocation policy

Modes (--mode)
  ${AREA_MODES.join(' | ')}

Options
  --project <path>     Project to audit (default: current directory)
  --mode <mode>        Readiness area to examine (default: all)
  --worktree <path>    Target a readiness worktree (verify) instead of the primary checkout
  --apply <plan.json>  fix: apply an explicit remediation plan inside the worktree only
  --list               fix: list readiness worktrees
  --remove <path>      fix: remove a readiness worktree
  --brand-scope <scope> internal-working, closed-beta or public-commercial
  --brand-name <name>   Exact identity selected for activation
  --brand-evidence <p>  Private scoped brand decision JSON file
  --out <dir>          Also write report.md / report.json there
  --no-commands        Do not execute project test/typecheck/build commands
  --budget-ms <n>      Hard time budget for project commands
  --json               Machine-readable stdout
  --quiet              Suppress progress lines
  --invoked            Assert explicit user invocation (required for audit, all-projects, fix, verify)

Invariants
  read-only by default · fix only inside a new isolated worktree · never pushes, publishes,
  deploys, releases or changes repository visibility · never runs the AI Council itself

Exit codes
  0 ready · 1 blocking gate FAIL · 2 usage error · 3 invocation guard refused · 4 internal error
`;

function parseArgs(argv) {
  const args = { _: [], flags: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) { args.flags[key] = next; i++; } else args.flags[key] = true;
    } else args._.push(a);
  }
  return args;
}

function requireInvocation(flags, what = 'this command') {
  if (flags.invoked || process.env.PRC_INVOKED === '1') return;
  process.stderr.write(
    'production-readiness-council: refused — this skill runs only on explicit user invocation.\n'
    + `Re-run with --invoked (or PRC_INVOKED=1) after the user asked for a production-readiness ${what}.\n`
    + 'Read-only commands (doctor, guard, history, report, projects) need no token.\n',
  );
  process.exit(3);
}

function projectPath(flags) {
  const p = resolve(flags.project ?? process.cwd());
  if (!isDir(p)) throw new EhaError(`project directory not found: ${p}`, 2);
  const home = resolve(homedir());
  if (p === home || /^[A-Za-z]:\\?$/.test(p) || p === resolve('/')) {
    throw new EhaError(`refusing to examine ${p} — point at a project directory, not a drive or the home directory`, 2);
  }
  if (!isFile(join(p, '.git')) && !isDir(join(p, '.git'))) {
    // not fatal: a fixture or an exported tree may have no git metadata
    log(`note: ${basename(p)} is not a git repository — git-dependent facts will be reported as unavailable`, Boolean(flags.quiet || flags.json));
  }
  return p;
}

const MODE_AREAS = (mode) => (mode === 'all' ? Object.keys(AREAS) : [mode]);

function collectFiles(dir) {
  const ignore = [...DEFAULT_IGNORE, '.prc', 'readiness', 'worktrees'];
  const local = join(dir, '.prc', 'ignore');
  if (isFile(local)) {
    for (const line of readFileSync(local, 'utf8').split(/\r?\n/)) {
      const t = line.trim();
      if (t && !t.startsWith('#')) ignore.push(t);
    }
  }
  return walk(dir, { ignore, maxFiles: 20000, maxDepth: 12 });
}

const PUBLISH_REGISTRY = /\b(npm publish|pnpm publish|yarn publish|vsce publish|twine upload|docker push|cargo publish|mvn deploy|gradle publish)\b|webstore|marketplace|chrome-webstore-upload|gh extension (release|publish)|\beas submit\b/i;
const PUBLISH_SELFHOSTED = /\bgh release create\b|\bhub release create\b|\bsoftprops\/action-gh-release\b/i;

/** Top-level `on:` triggers, with the one distinction that matters: a tag-only push is a deliberate act. */
function workflowTriggers(text) {
  const triggers = [];
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => /^on\s*:/.test(l));
  if (start < 0) return triggers;
  const inline = lines[start].replace(/^on\s*:/, '').trim();
  if (inline) {
    for (const t of inline.replace(/[[\]]/g, '').split(',')) if (t.trim()) triggers.push({ name: t.trim(), tagsOnly: false });
  }
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim() || /^\s*#/.test(line)) continue;
    if (/^\S/.test(line)) break; // next top-level key ends the trigger block
    const m = line.match(/^(\s+)([A-Za-z_-]+):\s*(.*)$/);
    if (!m || m[1].length !== 2) continue;
    let tags = false;
    let branches = false;
    for (let j = i + 1; j < lines.length; j++) {
      const sub = lines[j];
      if (!sub.trim() || /^\s*#/.test(sub)) continue;
      const sm = sub.match(/^(\s+)([A-Za-z_-]+):/);
      if (!sm) break;
      if (sm[1].length <= 2) break;
      if (sm[2] === 'tags') tags = true;
      if (sm[2] === 'branches') branches = true;
    }
    triggers.push({ name: m[2], tagsOnly: tags && !branches });
  }
  return triggers;
}

/** Repository facts for the "stays private" invariant. Read-only. */
function repositoryFacts(dir) {
  const pkg = readJson(join(dir, 'package.json'), null);
  const publishWorkflows = [];
  const wfDir = join(dir, '.github', 'workflows');
  if (isDir(wfDir)) {
    for (const f of walk(wfDir, { maxFiles: 50, maxDepth: 2 })) {
      const text = readFileSync(join(wfDir, f), 'utf8');
      const channel = PUBLISH_REGISTRY.test(text) ? 'registry' : PUBLISH_SELFHOSTED.test(text) ? 'release' : null;
      if (!channel) continue;
      const triggers = workflowTriggers(text);
      // Ordinary commits must never publish. A tag push or a manual dispatch is a decision
      // someone takes on purpose, so it counts as deliberate; a branch push or a schedule does not.
      const automatic = triggers.some((t) => t.name === 'schedule'
        || (t.name === 'push' && !t.tagsOnly)
        || t.name === 'pull_request_target');
      publishWorkflows.push({ file: f, channel, automatic, triggers: triggers.map((t) => t.name + (t.tagsOnly ? ':tags' : '')) });
    }
  }
  return {
    rootPublishable: Boolean(pkg) && pkg.private !== true,
    publishConfigRegistry: Boolean(pkg?.publishConfig?.registry),
    publishWorkflows,
    // kept for the report schema: any workflow that can publish at all
    hasGitHubReleaseWorkflow: publishWorkflows.length > 0,
    workflows: publishWorkflows.map((w) => w.file),
  };
}

function commandsFor(dir, stack) {
  const cfg = readJson(join(dir, '.prc', 'config.json'), null) ?? readJson(join(dir, 'prc.config.json'), null) ?? {};
  const merged = { ...defaultCommands(stack), ...(cfg.commands ?? {}) };
  const out = {};
  for (const [k, v] of Object.entries(merged)) {
    if (Array.isArray(v) && v.length) out[k] = v;
    else if (typeof v === 'string' && v.trim()) out[k] = v.trim().split(/\s+/);
  }
  return out;
}

function historyDiff(previous, findings, runId) {
  if (!previous) return { previousRunId: null, previousScore: null, newCount: 0, resolvedCount: 0, newIds: [], resolvedIds: [] };
  const prevIds = new Set((previous.findings ?? []).map((f) => f.id));
  const currentIds = new Set(findings.map((f) => f.id));
  const newIds = findings.filter((f) => !prevIds.has(f.id)).map((f) => f.id);
  const resolvedIds = (previous.findings ?? []).filter((f) => !currentIds.has(f.id)).map((f) => f.id);
  return {
    previousRunId: previous.runId,
    previousScore: previous.overall?.score ?? null,
    newCount: newIds.length,
    resolvedCount: resolvedIds.length,
    newIds,
    resolvedIds,
  };
}

async function auditProject(dir, { mode = 'all', flags = {}, fixMeta = null } = {}) {
  const project = basename(dir);
  const quiet = Boolean(flags.quiet || flags.json);
  const examined = MODE_AREAS(mode);
  const started = Date.now();
  const runId = nowId();
  const limits = [];

  const lk = acquireLock(dir);
  if (!lk.unlock) throw new EhaError(`another readiness run is in progress for ${project} (lock present)`, 4);

  const state = ensureDir(join(projectState(dir), 'tmp', runId));
  try {
    log(`production-readiness-council · ${project} · mode=${mode}`, quiet);
    const git = repoFactsOf(dir);
    const files = collectFiles(dir);
    const ctx = buildContext(dir, files);
    ctx.pkgPath = ctx.json('package.json') ? 'package.json' : 'package.json';
    log(`  scope: ${files.length} file(s), areas ${examined.join(', ')}`, quiet);

    const { findings: raw, checked } = runReadiness(ctx, { areas: examined });
    const findings = dedupe(raw.map((f) => normalize(project, f)));
    log(`  checks: ${checked} rule(s) → ${findings.length} finding(s)`, quiet);

    // Secrets: reuse the audit engine's gitleaks runner rather than a second implementation.
    let secretScan = { status: 'NOT APPLICABLE', reason: 'not part of this run', findings: [] };
    if (examined.includes('commercial') || examined.includes('security')) {
      const gl = runGitleaks(dir, state);
      secretScan = gl;
      if (gl.status === 'NOT VERIFIED') limits.push(`secret scan not executed: ${gl.reason}`);
      if (gl.findings?.length) limits.push(`${gl.findings.length} credential match(es) found by gitleaks — visible in the findings, never in the report body`);
      log(`  gitleaks: ${gl.status}${gl.findings?.length ? ` (${gl.findings.length})` : ''}`, quiet);
    }

    if (git.isRepo && git.isRoot === false) {
      limits.push(`git facts describe the parent repository at ${git.toplevel}, not ${project} — readiness for this subdirectory cannot be tied to a commit`);
    }
    // Which files can actually ship: tracked plus untracked-but-not-ignored. An ignored runtime
    // file (data/secrets.json) is a real secret on disk yet never part of the artefact, so it must
    // not decide the gate; a new, not-yet-committed source file does belong to the tree.
    let trackedFiles = null;
    if (git.isRepo) {
      const tracked = run('git', ['ls-files', '-z'], { cwd: dir, timeout: 60000 });
      const untracked = run('git', ['ls-files', '--others', '--exclude-standard', '-z'], { cwd: dir, timeout: 60000 });
      if (tracked.status === 0) {
        const NUL = String.fromCharCode(0); // -z output: never rely on escaping to express it
        const names = [...tracked.stdout.split(NUL), ...(untracked.status === 0 ? untracked.stdout.split(NUL) : [])];
        trackedFiles = new Set(names.filter(Boolean).map((f) => f.replace(/\\/g, '/')));
      }
    }
    const repoFacts = repositoryFacts(dir);

    // Project commands: same runner and semantics as the audit skill (PASS/FAIL/NOT VERIFIED).
    const stack = detectStack(dir);
    // Commands are always *detected*; --no-commands only decides whether they run, so the
    // gate can say "excluded by the caller" instead of pretending nothing was configured.
    const commands = commandsFor(dir, stack);
    const signals = { __detected: {}, __skipped: {} };
    for (const name of ['typecheck', 'test', 'build']) if (commands[name]) signals.__detected[name] = commands[name];
    if (!flags['no-commands']) {
      for (const name of ['typecheck', 'test', 'build']) {
        const argv = commands[name];
        if (!argv) continue;
        if (Date.now() - started > (Number(flags['budget-ms']) || BUDGET_DEFAULT)) {
          limits.push(`time budget reached before running \`${name}\`; its gate is NOT VERIFIED`);
          continue;
        }
        log(`  ${name}: ${argv.join(' ')}`, quiet);
        signals[name] = runStep(name, argv, dir, 900000);
      }
    } else {
      for (const name of Object.keys(signals.__detected)) signals.__skipped[name] = true;
      if (Object.keys(signals.__detected).length) {
        limits.push('project commands were excluded with --no-commands: their gates are NOT APPLICABLE, and this run does not prove the build or the tests');
      }
    }

    // A match outside the shipping set cannot leak: git-ignored runtime state never becomes part
    // of the artefact, and a test fixture holds invented values. Both are still listed, because a
    // credential in either place is worth a look, but neither may drive the readiness score.
    const TEST_PATH = /(^|\/)(tests?|__tests__|spec|fixtures?|examples?)(\/|$)|\.(test|spec)\.[a-z0-9]+$/i;
    const allFindings = findings.concat((secretScan.findings ?? []).map((f) => {
      const file = String(f.file ?? '').replace(/\\/g, '/');
      const shipped = !trackedFiles || trackedFiles.has(file);
      const testPath = TEST_PATH.test(file);
      const demoted = !shipped || testPath;
      return normalize(project, {
        rule: f.rule ?? 'readiness.security.credential',
        area: 'commercial',
        category: 'security',
        severity: demoted ? 'low' : (f.severity ?? 'high'),
        confidence: demoted ? 'suspected' : (f.confidence ?? 'confirmed'),
        title: !shipped ? 'Credential-like value in a file outside the shipped tree'
          : testPath ? 'Credential-like value in a test path' : 'Credential detected in the working tree',
        file,
        line: f.line ?? 1,
        evidence: demoted ? `${!shipped ? 'git-ignored or untracked' : 'test path'}: ${f.evidence ?? ''}` : (f.evidence ?? ''),
        framework: 'CWE-798 / OWASP ASVS V6.4',
        remediation: 'Rotate the credential, remove it from the tree and from history, then prevent recurrence.',
      });
    }));

    const gates = evaluateGates({ findings: allFindings, secretScan, repoFacts, signals, trackedFiles, projectDir: dir,
      brand: { scope: flags['brand-scope'], candidate: flags['brand-name'], evidencePath: flags['brand-evidence'] } });
    const areas = scoreAreas(allFindings, examined);
    const overall = overallScore(areas, allFindings);
    const summary = summarize(allFindings);
    const previous = latestRun(dir);

    const blockingFail = gates.some((g) => g.blocking && g.status === 'FAIL');
    const blockingUnverified = gates.some((g) => g.blocking && g.status === 'NOT VERIFIED');
    const result = blockingFail ? 'BLOCKED' : blockingUnverified ? 'NOT VERIFIED' : 'READY';

    const topActions = allFindings
      .filter((f) => ['critical', 'high'].includes(f.severity))
      .slice(0, 5)
      .map((f) => `${f.title} (\`${f.file}\`) — ${f.remediation}`);

    const record = {
      schemaVersion: 1,
      skill: 'production-readiness-council',
      version: VERSION,
      runId,
      project,
      dir,
      mode,
      examined,
      result,
      startedAt: new Date(started).toISOString(),
      finishedAt: new Date().toISOString(),
      durationMs: Date.now() - started,
      fileCount: files.length,
      checked,
      git,
      repoFacts,
      secretScan: { status: secretScan.status, reason: secretScan.reason ?? null, findings: (secretScan.findings ?? []).length },
      toolVersions: {
        node: process.version,
        gitleaks: resolveBin('gitleaks') ? toolVersion(resolveBin('gitleaks')) : 'absent',
      },
      signals: Object.fromEntries(Object.entries(signals).map(([k, v]) => [k, k === '__detected' ? v : { status: v.status, reason: v.reason ?? '', ms: v.ms ?? null }])),
      gates,
      areas,
      overall,
      summary,
      findings: allFindings,
      history: historyDiff(previous, allFindings, runId),
      topActions,
      limitations: limits,
      council: { decisions: [] },
      fix: fixMeta,
    };

    saveRun(dir, record);
    const md = renderReport(record);
    writeArtifact(dir, runId, 'report.md', md);
    writeArtifact(dir, runId, 'report.json', `${JSON.stringify(record, null, 2)}\n`);
    if (flags.out) {
      const outDir = ensureDir(resolve(String(flags.out)));
      writeJson(join(outDir, 'report.json'), record);
      writeText(join(outDir, 'report.md'), md);
      record.outDir = outDir;
    }

    if (flags.json) process.stdout.write(`${JSON.stringify(record, null, 2)}\n`);
    else {
      process.stdout.write(`\n  production-readiness-council · ${project} · ${result} · score ${overall.score ?? 'n/a'}${overall.capped ? ' (capped)' : ''}\n`);
      for (const g of gates) process.stdout.write(`    ${g.status.padEnd(14)} ${g.id}${g.status === 'PASS' ? '' : ` — ${g.evidence}`}\n`);
      process.stdout.write(`  findings: ${summary.open} open — ${Object.entries(summary.bySeverity).filter(([, v]) => v).map(([k, v]) => `${v} ${k}`).join(', ') || 'none'}\n`);
      process.stdout.write(`  report: ${join(projectState(dir), 'runs', runId, 'report.md')}\n`);
    }

    return record;
  } finally {
    lk.unlock();
  }
}

function auditExitCode(run) {
  const clearance = run.gates.find((gate) => gate.id === 'BRAND_AND_TRADEMARK_CLEARANCE');
  return run.result === 'BLOCKED' || clearance?.status === 'NOT VERIFIED' ? 1 : 0;
}

async function cmdAudit(argv) {
  const args = parseArgs(argv);
  const mode = args.flags.mode ?? 'all';
  if (!AREA_MODES.includes(mode)) throw new EhaError(`unknown mode: ${mode} (expected ${AREA_MODES.join(', ')})`, 2);
  requireInvocation(args.flags, 'audit');
  const dir = projectPath(args.flags);
  const run = await auditProject(dir, { mode, flags: args.flags });
  process.exitCode = auditExitCode(run);
}

async function cmdAllProjects(argv) {
  const args = parseArgs(argv);
  requireInvocation(args.flags, 'portfolio audit');
  const mode = args.flags.mode ?? 'all';
  const reg = registry();
  const projects = (reg.projects ?? []).filter((p) => isDir(p.path));
  if (!projects.length) {
    throw new EhaError('no projects in the registry — add one with: prc.mjs projects add <path>', 2);
  }
  const meta = { runId: nowId(), startedAt: new Date().toISOString() };
  const runs = [];
  for (const p of projects) {
    const locks = coordinationLocks(p.path);
    if (locks.length) {
      log(`  ${p.name}: skipped — another skill holds a lock (${locks.join(', ')})`, Boolean(args.flags.quiet));
      runs.push({ project: p.name, dir: p.path, result: 'SKIPPED', findings: [], gates: [], overall: { score: null }, skipped: locks });
      continue;
    }
    try {
      runs.push(await auditProject(p.path, { mode, flags: { ...args.flags, invoked: true } }));
    } catch (err) {
      log(`  ${p.name}: failed — ${String(err.message ?? err).slice(0, 200)}`, Boolean(args.flags.quiet));
      runs.push({ project: p.name, dir: p.path, result: 'FAILED', findings: [], gates: [], overall: { score: null }, error: String(err.message ?? err).slice(0, 300) });
    }
  }
  const md = renderPortfolio(runs, meta);
  const outDir = ensureDir(join(AGENTS_HOME, 'readiness', '_portfolio'));
  const runDir = ensureDir(join(outDir, meta.runId));
  writeText(join(runDir, 'portfolio.md'), md);
  writeJson(join(runDir, 'portfolio.json'), { ...meta, projects: runs.map((r) => ({ project: r.project, dir: r.dir, result: r.result, score: r.overall?.score ?? null, blocking: r.gates.filter((g) => g.blocking && g.status !== 'PASS').map((g) => g.id) })) });
  if (args.flags.json) process.stdout.write(`${JSON.stringify({ ...meta, projects: runs.map((r) => ({ project: r.project, result: r.result, score: r.overall?.score ?? null })) }, null, 2)}\n`);
  else {
    process.stdout.write(`\n  portfolio · ${runs.length} project(s)\n`);
    for (const r of runs) process.stdout.write(`    ${String(r.result).padEnd(12)} ${r.project} · score ${r.overall?.score ?? 'n/a'}\n`);
    process.stdout.write(`  report: ${join(runDir, 'portfolio.md')}\n`);
  }
  process.exitCode = runs.some((r) => r.result === 'BLOCKED') ? 1 : 0;
}

async function cmdFix(argv) {
  const args = parseArgs(argv);
  const flags = args.flags;
  const dir = projectPath(flags);

  if (flags.list) {
    const list = listWorktrees(dir).filter((w) => w.path.includes('worktrees'));
    process.stdout.write(list.length ? `${list.map((w) => `${w.branch ?? '(detached)'}  ${w.path}`).join('\n')}\n` : 'no readiness worktrees\n');
    return;
  }
  // Everything that creates or deletes state requires the explicit invocation token.
  requireInvocation(flags, 'fix');
  if (flags.remove) {
    const ok = removeWorktree(dir, String(flags.remove));
    process.stdout.write(ok ? `removed ${flags.remove}\n` : `could not remove ${flags.remove}\n`);
    process.exitCode = ok ? 0 : 4;
    return;
  }

  const runId = nowId();
  const wt = createWorktree(dir, { runId, base: flags.base ?? 'HEAD' });
  try {
    const audit = await auditProject(wt.path, { mode: flags.mode ?? 'all', flags: { ...flags, quiet: true }, fixMeta: { path: wt.path, branch: wt.branch, base: wt.base, primaryUntouched: true, applied: [] } });

    // Materialise the plan inside the worktree — never in the user's checkout.
    const entries = audit.findings.map((f) => ({
      id: f.id, severity: f.severity, area: f.area, title: f.title, file: f.file, line: f.line,
      remediation: f.remediation, action: 'to-decide',
    }));
    const planPath = writePlan(wt.path, entries, {
      runId, project: basename(dir), createdAt: new Date().toISOString(), base: wt.base, branch: wt.branch,
      note: 'Fill in action/content/expected per entry, then run: prc.mjs fix --project <dir> --apply <plan.json> --invoked',
    });
    writeText(join(wt.path, '.prc', 'plan.json'), `${JSON.stringify({ runId, entries }, null, 2)}\n`);

    let applied = [];
    if (flags.apply) {
      const plan = readPlan(resolve(String(flags.apply)));
      applied = applyPlan(wt.path, plan);
      const diff = worktreeDiff(wt.path);
      audit.fix = { ...audit.fix, applied, diff };
      writeText(join(wt.path, '.prc', 'applied.json'), `${JSON.stringify({ runId, applied, diff }, null, 2)}\n`);
    }

    if (flags.commit && applied.length) {
      run(['git', 'add', '--', ...applied.map((a) => a.path)], { cwd: wt.path, timeout: 60000 });
      const msg = `chore(readiness): remediation batch for ${basename(dir)}\n\nApplied by production-readiness-council in an isolated worktree.\n${applied.map((a) => `- ${a.path} (${a.action})`).join('\n')}\n`;
      const c = run(['git', 'commit', '-m', msg], { cwd: wt.path, timeout: 120000 });
      audit.fix.commit = { status: c.status === 0 ? 'COMMITTED' : 'FAILED', output: redact((c.stdout || c.stderr || '').trim()).slice(0, 400) };
    }

    const primary = repoFactsOf(dir);
    audit.fix.primaryHeadUnchanged = primary.head === wt.headBefore;
    const md = renderReport(audit);
    writeText(join(wt.path, '.prc', 'readiness-report.md'), md);

    if (flags.json) process.stdout.write(`${JSON.stringify({ worktree: wt, applied, findings: audit.findings.length, gates: audit.gates }, null, 2)}\n`);
    else {
      process.stdout.write(`\n  fix · isolated worktree ready\n`);
      process.stdout.write(`    worktree: ${wt.path}\n    branch:   ${wt.branch} (base ${wt.base})\n`);
      process.stdout.write(`    plan:     ${planPath}\n`);
      process.stdout.write(`    findings: ${audit.findings.length} (${audit.findings.filter((f) => ['critical', 'high'].includes(f.severity)).length} high/critical)\n`);
      process.stdout.write(`    primary checkout: ${audit.fix.primaryHeadUnchanged ? 'unchanged' : 'CHANGED — investigate'}\n`);
      process.stdout.write(`    applied:  ${applied.length ? applied.map((a) => a.path).join(', ') : 'nothing yet — fill the plan, then --apply'}\n`);
      process.stdout.write('    nothing was pushed, merged, tagged or released.\n');
    }
    process.exitCode = audit.result === 'BLOCKED' ? 1 : 0;
  } catch (err) {
    // Leave the worktree for inspection only when something was applied; otherwise clean up.
    if (!flags.keep) removeWorktree(dir, wt.path);
    throw err;
  }
}

async function cmdVerify(argv) {
  const args = parseArgs(argv);
  requireInvocation(args.flags, 'verification');
  const target = args.flags.worktree ? resolve(String(args.flags.worktree)) : projectPath(args.flags);
  if (args.flags.worktree && !isDir(target)) throw new EhaError(`worktree not found: ${target}`, 2);
  if (args.flags.worktree) {
    const rel = target.split(/[\\/]/).slice(-3, -1).join('/');
    if (!/worktrees[\\/]prc/i.test(target)) {
      throw new EhaError(`refusing to verify ${target} — pass a worktree created by this skill (…/worktrees/prc/…)`, 4);
    }
    log(`  verifying worktree ${rel}`, Boolean(args.flags.quiet));
  }
  const run = await auditProject(target, { mode: args.flags.mode ?? 'all', flags: args.flags });
  if (!args.flags.json) {
    process.stdout.write(`\n  verify · ${run.project} · ${run.result}\n`);
    process.stdout.write(`    score: ${run.history.previousScore ?? 'n/a'} → ${run.overall.score ?? 'n/a'}\n`);
    process.stdout.write(`    resolved: ${run.history.resolvedCount} · new: ${run.history.newCount}\n`);
  }
  process.exitCode = auditExitCode(run);
}

function cmdReport(argv) {
  const args = parseArgs(argv);
  const dir = projectPath(args.flags);
  const runId = args.flags.run ?? listRuns(dir).slice(-1)[0];
  if (!runId) throw new EhaError('no stored run for this project', 2);
  const run = loadRun(dir, runId);
  if (!run) throw new EhaError(`run not found: ${runId}`, 2);
  process.stdout.write(args.flags.json ? `${JSON.stringify(run, null, 2)}\n` : renderReport(run));
}

function cmdHistory(argv) {
  const args = parseArgs(argv);
  const dir = projectPath(args.flags);
  const runs = listRuns(dir);
  if (!runs.length) { process.stdout.write('no readiness runs recorded for this project\n'); return; }
  const rows = runs.slice(-10).map((r) => loadRun(dir, r)).filter(Boolean);
  if (args.flags.json) { process.stdout.write(`${JSON.stringify(rows.map((r) => ({ runId: r.runId, result: r.result, score: r.overall?.score ?? null, findings: r.summary?.open ?? 0 })), null, 2)}\n`); return; }
  process.stdout.write(`readiness history · ${basename(dir)}\n`);
  for (const r of rows) process.stdout.write(`  ${r.runId}  ${String(r.result).padEnd(12)} score ${String(r.overall?.score ?? 'n/a').padEnd(4)} findings ${r.summary?.open ?? 0}  mode ${r.mode}\n`);
  const first = rows[0];
  const last = rows[rows.length - 1];
  if (rows.length > 1) process.stdout.write(`  trend: ${first.overall?.score ?? 'n/a'} → ${last.overall?.score ?? 'n/a'} over ${rows.length} run(s)\n`);
}

function cmdProjects(argv) {
  const args = parseArgs(argv);
  const action = args._[0] ?? 'list';
  const reg = registry();
  const projects = reg.projects ?? [];
  if (action === 'list') {
    if (!projects.length) { process.stdout.write('registry is empty — add: prc.mjs projects add <path>\n'); return; }
    for (const p of projects) process.stdout.write(`  ${p.name.padEnd(28)} ${p.path}\n`);
    return;
  }
  if (action === 'add') {
    const target = args._[1] ?? args.flags.path;
    if (!target) throw new EhaError('usage: projects add <path>', 2);
    const p = resolve(String(target));
    if (!isDir(p)) throw new EhaError(`not a directory: ${p}`, 2);
    const name = basename(p);
    if (projects.some((x) => resolve(x.path) === p)) { process.stdout.write(`already registered: ${name}\n`); return; }
    projects.push({ name, path: p, addedAt: new Date().toISOString(), addedBy: 'production-readiness-council' });
    saveRegistry({ ...reg, projects });
    process.stdout.write(`registered ${name} → ${p}\n`);
    return;
  }
  if (action === 'remove') {
    const name = args._[1] ?? args.flags.name;
    if (!name) throw new EhaError('usage: projects remove <name>', 2);
    const next = projects.filter((x) => x.name !== name && auditSlug(x.path) !== name);
    saveRegistry({ ...reg, projects: next });
    process.stdout.write(`removed ${name} (${projects.length - next.length} entry)\n`);
    return;
  }
  throw new EhaError(`unknown projects action: ${action} (list | add | remove)`, 2);
}

function cmdDoctor(argv) {
  const args = parseArgs(argv);
  const bins = ['git', 'gitleaks', 'osv-scanner', 'syft'];
  const rows = bins.map((b) => {
    const p = resolveBin(b);
    return { tool: b, present: Boolean(p), version: p ? toolVersion(p) : null };
  });
  const data = {
    skill: 'production-readiness-council',
    version: VERSION,
    node: process.version,
    agentsHome: AGENTS_HOME,
    readinessRoot: join(AGENTS_HOME, 'readiness'),
    worktreeRoot: join(AGENTS_HOME, 'worktrees', 'prc'),
    tools: rows,
    gates: GATES.map((g) => ({ id: g.id, blocking: g.blocking })),
    modes: AREA_MODES,
    canonical: join(AGENTS_HOME, 'skills', 'production-readiness-council'),
    reused: [
      'engineering-health-audit: util, walker, gitleaks/osv runners, command detection, registry',
      'git-publish-council: git facts shape, lock-file coordination, remote redaction',
      'ai-council: decision protocol for the judgement layer (never executed automatically)',
      'codeguard: security rule vocabulary for findings with a CWE',
      'codebase-insights: LOC/portfolio measurement referenced in reports, not duplicated',
    ],
  };
  process.stdout.write(args.flags.json ? `${JSON.stringify(data, null, 2)}\n` : [
    `production-readiness-council v${VERSION} · node ${process.version}`,
    `  canonical skill: ${data.canonical}`,
    `  readiness state: ${data.readinessRoot}`,
    `  worktrees:       ${data.worktreeRoot}`,
    '  tools:',
    ...rows.map((r) => `    ${r.present ? 'present' : 'MISSING'}  ${r.tool}${r.version ? ` ${r.version}` : ''}`),
    '  modes: ' + AREA_MODES.join(', '),
    '  reused from: ' + data.reused.join(' | '),
    '',
  ].join('\n'));
}

function cmdGuard() {
  process.stdout.write([
    'production-readiness-council — invocation policy',
    '',
    '  manual-only: audit, all-projects, fix and verify require --invoked (or PRC_INVOKED=1).',
    '  read-only:   doctor, guard, history, report, projects.',
    '  read-only default: `audit` changes nothing in the repository.',
    '  fix:         remediation happens only inside a new isolated git worktree; the primary',
    '               checkout is never edited, and nothing is pushed, published, deployed,',
    '               released or made public by any command.',
    '  coordination: a live lock from the audit or publication skill blocks fix mode.',
    '',
  ].join('\n'));
}

async function main() {
  const argv = process.argv.slice(2);
  const cmd = argv[0] && !argv[0].startsWith('--') ? argv[0] : 'audit';
  const rest = argv[0] && !argv[0].startsWith('--') ? argv.slice(1) : argv;

  try {
    switch (cmd) {
      case 'audit': case 'review': case 'scan': await cmdAudit(rest); break;
      case 'all-projects': case 'portfolio': await cmdAllProjects(rest); break;
      case 'fix': await cmdFix(rest); break;
      case 'verify': await cmdVerify(rest); break;
      case 'report': cmdReport(rest); break;
      case 'history': cmdHistory(rest); break;
      case 'projects': cmdProjects(rest); break;
      case 'doctor': cmdDoctor(rest); break;
      case 'guard': cmdGuard(); break;
      case 'help': case '--help': case '-h': process.stdout.write(HELP); break;
      case 'version': case '--version': process.stdout.write(`${VERSION}\n`); break;
      default:
        process.stderr.write(`unknown command: ${cmd}\n\n${HELP}`);
        process.exitCode = 2;
    }
  } catch (err) {
    const code = err instanceof EhaError ? err.code : 4;
    process.stderr.write(`production-readiness-council: ${String(err.message ?? err).slice(0, 500)}\n`);
    process.exitCode = code;
  }
}

main();
