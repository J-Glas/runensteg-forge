#!/usr/bin/env node
// engineering-health-audit — deterministic audit engine.
// Manual invocation only: every state-changing or expensive command requires an
// explicit invocation token (`--invoked` or EHA_INVOKED=1).
import { join, resolve, basename } from 'node:path';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import {
  run, readJson, writeJson, ensureDir, walk, isDir, isFile, nowId, log, lockFile,
  EhaError, AGENTS_HOME, AUDITS, redact, sha, bySeverity,
} from './lib/util.mjs';
import { detectStack, defaultCommands } from './lib/stack.mjs';
import { runBuiltin, DEFAULT_IGNORE } from './lib/builtin.mjs';
import { runGitleaks, runOsv, runSyft, runSemgrep, runStep, capabilityMatrix, resolveBin, toolVersion, toolchainPaths } from './lib/tools.mjs';
import { normalizeFinding, dedupe, diffRuns, summarize, filterByMode, MODE_CATEGORIES, SEVERITIES } from './lib/findings.mjs';
import { evaluateGates, scoreDimension, overallScore, gradeFor } from './lib/gates.mjs';
import { renderMarkdown, renderPortfolio } from './lib/report.mjs';
import * as H from './lib/history.mjs';

const MODES = ['quick', 'standard', 'deep', 'security', 'stability', 'quality', 'performance', 'architecture', 'release'];
const BUDGETS = { quick: 180000, standard: 900000, deep: 3600000 };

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

const HELP = `engineering-health-audit (manual invocation only)

  node eha.mjs <command> [options]

Commands
  scan                Run an audit (default when a mode is given)
  verify              Re-run and compare against the previous run
  report              Render the report of a stored run
  history             List runs and the trend for one project
  projects            list | add <path> | remove <name>   (explicit project registry)
  discover            Print the detected stack for a project
  add-findings        Merge semantic findings from a JSON file into the last run
  doctor              Tool capability matrix and infrastructure health
  guard               Print the invocation policy and the current guard state
  fix                 Print the authorised remediation plan (never edits code itself)

Options (scan/verify)
  --project <path>    Project to audit (default: current directory)
  --mode <mode>       ${MODES.join(' | ')}
  --since <gitref>    Only report findings in files changed since this ref (quick, incremental)
  --findings <file>   Merge semantic (LLM/human) findings from a JSON file
  --offline           Skip every check that needs the network
  --no-commands       Do not execute project build/test/typecheck commands
  --no-cache          Ignore cached scanner results
  --budget-ms <n>     Hard time budget for the run
  --out <dir>         Also write report.md / report.json into this directory
  --invoked           Assert explicit user invocation (required for scan, verify, fix, all-projects)
  --json              Machine-readable stdout
  --quiet             Suppress progress lines

Exit codes
  0 ok · 1 blocking gate FAIL or confirmed critical · 2 usage error
  3 invocation guard refused / approval required · 4 internal error
`;

function requireInvocation(flags) {
  if (flags.invoked || process.env.EHA_INVOKED === '1') return;
  process.stderr.write(
    'engineering-health-audit: refused — this skill runs only on explicit user invocation.\n'
    + 'Re-run with --invoked (or EHA_INVOKED=1) after the user asked for an audit.\n');
  process.exit(3);
}

function projectPath(flags) {
  const p = resolve(flags.project ?? process.cwd());
  if (!isDir(p)) throw new EhaError(`project directory not found: ${p}`, 2);
  const home = resolve(homedir());
  if (p === resolve('/') || /^[A-Za-z]:\\?$/.test(p) || p === home) {
    throw new EhaError(`refusing to audit ${p} — point at a project directory, not a drive or the home directory`, 2);
  }
  return p;
}

function gitFacts(dir) {
  const head = run('git', ['rev-parse', '--short', 'HEAD'], { cwd: dir, timeout: 15000 });
  const branch = run('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: dir, timeout: 15000 });
  const status = run('git', ['status', '--porcelain'], { cwd: dir, timeout: 30000 });
  return {
    gitHead: head.status === 0 ? head.stdout.trim() : null,
    branch: branch.status === 0 ? branch.stdout.trim() : null,
    dirty: status.status === 0 ? status.stdout.trim().length > 0 : null,
    dirtyCount: status.status === 0 ? status.stdout.trim().split(/\r?\n/).filter(Boolean).length : 0,
  };
}

function collectFiles(dir, { sinceRef = null } = {}) {
  const ignore = [...DEFAULT_IGNORE];
  const localIgnore = join(dir, '.eha', 'ignore');
  if (isFile(localIgnore)) {
    for (const line of readFileSync(localIgnore, 'utf8').split(/\r?\n/)) {
      const t = line.trim();
      if (t && !t.startsWith('#')) ignore.push(t);
    }
  }
  let files = walk(dir, { ignore, maxFiles: 20000, maxDepth: 12 });
  let scope = 'repository';
  if (sinceRef) {
    const changed = H.changedFiles(dir, sinceRef);
    if (changed.ok) {
      const set = new Set(changed.files);
      files = files.filter((f) => set.has(f));
      scope = `changed since ${sinceRef} (+ uncommitted)`;
    }
  }
  return { files, ignore, scope };
}

function commandsFor(dir, stack) {
  const cfg = readJson(join(dir, '.eha', 'config.json'), null) ?? readJson(join(dir, 'eha.config.json'), null) ?? {};
  const detected = defaultCommands(stack);
  const merged = { ...detected, ...(cfg.commands ?? {}) };
  const out = {};
  for (const [k, v] of Object.entries(merged)) {
    if (Array.isArray(v) && v.length) out[k] = v;
    else if (typeof v === 'string' && v.trim()) out[k] = v.trim().split(/\s+/);
  }
  return out;
}

/** Cache key: unchanged tree, unchanged tool versions, same offline decision. */
function scannerCacheKey(dir, files, offline) {
  const h = H.treeHash(dir, files);
  const versions = ['gitleaks', 'osv-scanner', 'syft', 'semgrep']
    .map((t) => { const b = resolveBin(t); return b ? `${t}@${toolVersion(b)}` : `${t}@absent`; })
    .join(',');
  return `${h}|offline:${offline ? 1 : 0}|${versions}`;
}

function semanticFindingsFrom(file, project) {
  const data = readJson(file, null);
  if (!data) throw new EhaError(`cannot read findings file: ${file}`, 2);
  const list = Array.isArray(data) ? data : (data.findings ?? []);
  return list.map((f) => normalizeFinding(project, { ...f, source: f.source ?? 'semantic' }, 'semantic'));
}

async function scanCommand(argv) {
  const args = parseArgs(argv);
  const flags = args.flags;
  const mode = flags.mode ?? args._[1] ?? 'standard';
  if (!MODES.includes(mode)) throw new EhaError(`unknown mode: ${mode} (expected ${MODES.join(', ')})`, 2);
  requireInvocation(flags);

  const dir = projectPath(flags);
  const project = basename(dir);
  const quiet = Boolean(flags.quiet);
  const started = Date.now();
  const runId = nowId();
  const stateDir = H.projectDir(dir);
  ensureDir(stateDir);
  const unlock = lockFile(join(stateDir, '.lock'));
  if (!unlock) throw new EhaError(`another audit is running for ${project} (lock present)`, 4);

  const limits = [];
  const nextActions = [];
  const risks = [];
  const phases = ['discovery', 'baseline', 'automated-analysis', 'semantic-analysis', 'validation', 'prioritisation', 'verification', 'reporting'];
  const workDir = ensureDir(join(stateDir, 'tmp', runId));

  try {
    log(`engineering-health-audit · ${project} · mode=${mode}`, quiet);
    const stack = detectStack(dir);
    const baseline = gitFacts(dir);
    const { files, scope } = collectFiles(dir, { sinceRef: flags.since === true ? (baseline.gitHead ?? 'HEAD~1') : flags.since });
    log(`  discovery: ${files.length} files (${scope}), language ${stack.primaryLanguage}`, quiet);

    // ---------- automated analysis ----------
    const toolsRun = [];
    const builtin = runBuiltin(dir, files, stack);
    toolsRun.push({ id: 'builtin', status: 'PASS', version: 'built-in', note: `${builtin.scanned.length} file(s) analysed` });
    log(`  builtin: ${builtin.findings.length} finding(s)`, quiet);

    const scannerResults = {};
    const wantNetwork = !flags.offline && mode !== 'quick';
    const cacheKey = scannerCacheKey(dir, files, Boolean(flags.offline));
    const cache = flags['no-cache'] ? null : H.readCache(dir);
    const cacheHit = Boolean(cache && cache.scannerKey === cacheKey);
    if (cacheHit) limits.push('scanner results were reused from the cache: code tree and tool versions are unchanged since the last run');
    const cached = (id) => (cacheHit ? cache.results?.[id] : null);
    const includeSecrets = ['quick', 'standard', 'deep', 'security', 'release'].includes(mode);

    if (includeSecrets && cached('gitleaks')) {
      scannerResults.gitleaks = { ...cached('gitleaks'), note: 'cached (tree and tool version unchanged)' };
      toolsRun.push({ id: 'gitleaks', status: scannerResults.gitleaks.status, version: scannerResults.gitleaks.version, note: scannerResults.gitleaks.note });
      log('  gitleaks: cached', quiet);
    } else if (includeSecrets) {
      const gl = runGitleaks(dir, workDir);
      scannerResults.gitleaks = gl;
      toolsRun.push({ id: 'gitleaks', status: gl.status, version: gl.version, note: gl.reason ?? gl.note });
      log(`  gitleaks: ${gl.status}${gl.findings ? ` (${gl.findings.length})` : ''}`, quiet);
    } else {
      scannerResults.gitleaks = { status: 'NOT APPLICABLE', reason: `not part of mode ${mode}`, findings: [] };
      toolsRun.push({ id: 'gitleaks', status: 'NOT APPLICABLE', note: `not part of mode ${mode}` });
    }

    if (['standard', 'deep', 'security', 'release'].includes(mode)) {
      for (const id of ['osv', 'syft', 'semgrep']) {
        const hit = cached(id);
        if (hit) {
          scannerResults[id] = { ...hit, note: 'cached (tree and tool version unchanged)' };
          toolsRun.push({ id: id === 'osv' ? 'osv-scanner' : id, status: hit.status, version: hit.version, note: scannerResults[id].note });
          log(`  ${id}: cached`, quiet);
        }
      }
      if (!scannerResults.osv) {
        const osv = runOsv(dir, workDir, { offline: Boolean(flags.offline) });
        scannerResults.osv = osv;
        toolsRun.push({ id: 'osv-scanner', status: osv.status, version: osv.version, note: osv.reason ?? osv.note });
        log(`  osv-scanner: ${osv.status}${osv.findings ? ` (${osv.findings.length})` : ''}`, quiet);
      }
      if (!scannerResults.syft) {
        const syft = runSyft(dir, workDir);
        scannerResults.syft = syft;
        toolsRun.push({ id: 'syft', status: syft.status, version: syft.version, note: syft.reason ?? `${syft.inventory?.components ?? 0} components` });
        log(`  syft: ${syft.status}`, quiet);
      }
      if (!scannerResults.semgrep) {
        const sg = runSemgrep(dir, workDir);
        scannerResults.semgrep = sg;
        toolsRun.push({ id: 'semgrep', status: sg.status, version: sg.version, note: sg.reason ?? sg.note });
      }
    } else {
      for (const id of ['osv', 'syft', 'semgrep']) {
        // record the skip so the gate reports NOT APPLICABLE instead of NOT VERIFIED
        scannerResults[id] = { status: 'NOT APPLICABLE', reason: `not part of mode ${mode}`, findings: [] };
        toolsRun.push({ id: id === 'osv' ? 'osv-scanner' : id, status: 'NOT APPLICABLE', note: `not part of mode ${mode}` });
      }
    }
    if (!wantNetwork && !flags.offline) limits.push(`mode ${mode} skips network-dependent scanners by design (use standard or deep)`);
    if (flags.offline) limits.push('offline mode: dependency and vulnerability databases were not queried');

    // ---------- project commands (deterministic gates) ----------
    const commands = flags['no-commands'] ? {} : commandsFor(dir, stack);
    const signals = {};
    const runCommands = ['standard', 'deep', 'release'].includes(mode) && !flags['no-commands'];
    if (runCommands) {
      const order = ['typecheck', 'lint', 'test', 'build'];
      for (const name of order) {
        const argv2 = commands[name];
        if (!argv2) continue;
        if (Date.now() - started > (Number(flags['budget-ms']) || BUDGETS[mode] || BUDGETS.standard)) {
          limits.push(`time budget reached before running \`${name}\`; gate reported NOT VERIFIED`);
          continue;
        }
        log(`  ${name}: ${argv2.join(' ')}`, quiet);
        signals[name] = runStep(name, argv2, dir, 900000);
        toolsRun.push({ id: `command:${name}`, status: signals[name].status, version: '', note: signals[name].reason || `exit ok in ${Math.round((signals[name].ms ?? 0) / 1000)}s` });
      }
    } else if (!flags['no-commands']) {
      limits.push(`mode ${mode} does not execute build/test commands; those gates are NOT VERIFIED`);
    }

    // ---------- merge findings ----------
    let findings = [...builtin.findings.map((f) => normalizeFinding(project, f, 'builtin'))];
    for (const [id, res] of Object.entries(scannerResults)) {
      if (res.findings) findings = findings.concat(res.findings.map((f) => normalizeFinding(project, f, id)));
    }
    if (flags.findings) {
      findings = findings.concat(semanticFindingsFrom(flags.findings, project));
      log(`  semantic findings merged from ${flags.findings}`, quiet);
    }
    const scoped = filterByMode(findings, mode);
    const deduped = dedupe(scoped);
    const previous = H.latestRun(dir);
    const { findings: merged, resolved } = diffRuns(project, deduped, previous, runId);

    const inventory = scannerResults.syft?.inventory ?? null;
    const gates = evaluateGates({ findings: merged, scannerResults, commands, inventory, signals });
    const scannedOk = builtin.scanned.length > 1;
    const dimensions = {
      security: scoreDimension(merged, 'security', scannedOk),
      stability: scoreDimension(merged, 'stability', scannedOk),
      quality: scoreDimension(merged, 'quality', scannedOk),
      // architecture and performance are only scored when a dedicated mode looked at them
      architecture: scoreDimension(merged, 'architecture', ['architecture', 'deep'].includes(mode) && scannedOk),
      performance: scoreDimension(merged, 'performance', ['performance', 'deep'].includes(mode) && Boolean(commands.performance)),
      testing: scoreDimension(merged, 'testing', scannedOk || Boolean(signals.test)),
      'supply-chain': scoreDimension(merged, 'supply-chain', Boolean(scannerResults.osv || scannerResults.syft)),
    };
    const overall = overallScore(dimensions, merged);

    if (dimensions.performance === null) nextActions.push('Performance is not measured: provide a benchmark command in .eha/config.json (`commands.performance`) or run mode `performance` with profiling data.');
    if (toolsRun.some((t) => t.status === 'NOT VERIFIED')) nextActions.push('Install the missing scanners listed under section 3 to close the NOT VERIFIED gates (see references/tool-selection.md).');
    for (const t of toolsRun) if (t.status === 'NOT APPLICABLE' && /performance/.test(t.id)) nextActions.push('No performance tooling was available.');
    if (merged.some((f) => f.category === 'security' && f.severity === 'critical')) nextActions.push('Rotate the exposed credential before anything else: rotation, then history cleanup, then prevention.');
    if (overall.capped) risks.push('A confirmed critical finding exists; the aggregate score is capped and the release is not ready.');

    const finished = new Date();
    const record = {
      schemaVersion: 1,
      runId, project, dir, mode,
      startedAt: new Date(started).toISOString(),
      finishedAt: finished.toISOString(),
      durationMs: finished.getTime() - started,
      baseline, scopeCategories: MODE_CATEGORIES[mode] ?? MODE_CATEGORIES.standard,
      phases, scan: { files: files.length, scanned: builtin.scanned.length, scope },
      stack: {
        primaryLanguage: stack.primaryLanguage, languages: stack.languages, ecosystems: stack.ecosystems,
        frameworks: stack.frameworks ?? [], packageManagers: stack.packageManagers, testFrameworks: stack.testFrameworks,
        databases: stack.databases, aiIntegrations: stack.aiIntegrations, mcpServers: stack.mcpServers,
        ci: stack.ci, containers: stack.containers, securityControls: stack.securityControls, notes: stack.notes,
      },
      tools: toolsRun,
      commands,
      inventory,
      findings: merged,
      resolved,
      summary: summarize(merged),
      gates,
      dimensions,
      overall,
      fixes: [],
      risks,
      limits,
      nextActions,
      waitForUser: true,
    };

    const runDir = H.saveRun(dir, record);
    const md = renderMarkdown(record);
    H.saveText(dir, runId, 'report.md', md);
    writeFileSync(join(runDir, 'report.json'), JSON.stringify(record, null, 2), 'utf8');
    if (flags.out) {
      const outDir = ensureDir(resolve(flags.out));
      writeFileSync(join(outDir, `audit-${runId}.md`), md, 'utf8');
      writeFileSync(join(outDir, `audit-${runId}.json`), JSON.stringify(record, null, 2), 'utf8');
    }
    if (!flags['no-cache'] && !flags.since) {
      H.writeCache(dir, {
        scannerKey: cacheKey,
        savedAt: new Date().toISOString(),
        results: Object.fromEntries(Object.entries(scannerResults).map(([k, v]) => [k, { status: v.status, version: v.version, note: v.note ?? v.reason, findings: v.findings ?? [], inventory: v.inventory }])),
      });
    }
    // keep the history bounded
    H.pruneRuns(dir, 30);
    rmSync(workDir, { recursive: true, force: true });

    const blocking = gates.filter((g) => g.blocking && g.status === 'FAIL');
    if (flags.json) {
      process.stdout.write(`${JSON.stringify({ runId, project, mode, overall, summary: record.summary, gates, report: join(runDir, 'report.md') }, null, 2)}\n`);
    } else {
      log('', quiet);
      log(`  overall: ${overall.score === null ? 'not measured' : `${overall.score}/100 (${gradeFor(overall.score)})`}${overall.capped ? ' [capped]' : ''}`, quiet);
      log(`  findings: ${record.summary.open} open — ${SEVERITIES.map((x) => `${record.summary.bySeverity[x] ?? 0} ${x}`).join(', ')}`, quiet);
      log(`  gates: ${gates.map((g) => `${g.id}=${g.status}`).join(' ')}`, quiet);
      log(`  report: ${join(runDir, 'report.md')}`, quiet);
    }
    return blocking.length ? 1 : 0;
  } finally {
    unlock();
  }
}

function reportCommand(argv) {
  const args = parseArgs(argv);
  const dir = projectPath(args.flags);
  const runId = args._[1] ?? H.listRuns(dir).slice(-1)[0];
  if (!runId) throw new EhaError('no run recorded for this project', 2);
  const record = H.loadRun(dir, runId) ?? H.latestRun(dir);
  if (!record) throw new EhaError(`run not found: ${runId}`, 2);
  const md = renderMarkdown(record);
  if (args.flags.out) writeFileSync(join(ensureDir(resolve(args.flags.out)), `audit-${record.runId}.md`), md, 'utf8');
  process.stdout.write(md);
  return 0;
}

function historyCommand(argv) {
  const args = parseArgs(argv);
  const dir = projectPath(args.flags);
  const rows = H.trend(dir, 20);
  if (args.flags.json) { process.stdout.write(`${JSON.stringify(rows, null, 2)}\n`); return 0; }
  if (!rows.length) { log(`no audits recorded for ${basename(dir)} yet`); return 0; }
  log(`audit history for ${basename(dir)}`);
  log('runId           mode       score  crit high open  release');
  for (const r of rows) {
    log(`${r.runId.padEnd(15)} ${String(r.mode).padEnd(10)} ${String(r.score ?? 'n/a').padEnd(6)} ${String(r.critical).padEnd(4)} ${String(r.high).padEnd(4)} ${String(r.open).padEnd(5)} ${r.releaseReady}`);
  }
  return 0;
}

function projectsCommand(argv) {
  const args = parseArgs(argv);
  const sub = args._[1] ?? 'list';
  const reg = H.registry();
  const projects = reg.projects ?? [];
  if (sub === 'list') {
    if (args.flags.json) { process.stdout.write(`${JSON.stringify(reg, null, 2)}\n`); return 0; }
    if (!projects.length) { log('registry is empty — add with: eha.mjs projects add <path>'); return 0; }
    for (const p of projects) log(`${p.name.padEnd(28)} ${p.path}${p.enabled === false ? ' (disabled)' : ''}`);
    return 0;
  }
  if (sub === 'add') {
    const target = resolve(args._[2] ?? '.');
    if (!isDir(target)) throw new EhaError(`not a directory: ${target}`, 2);
    if (projects.some((p) => resolve(p.path) === target)) { log(`already registered: ${target}`); return 0; }
    projects.push({ name: basename(target), path: target, enabled: true, addedAt: new Date().toISOString() });
    H.saveRegistry({ ...reg, projects });
    log(`registered ${basename(target)} → ${target}`);
    return 0;
  }
  if (sub === 'remove') {
    const key = args._[2];
    if (!key) throw new EhaError('usage: projects remove <name|path>', 2);
    const kept = projects.filter((p) => p.name !== key && resolve(p.path) !== resolve(key));
    if (kept.length === projects.length) throw new EhaError(`not registered: ${key}`, 2);
    H.saveRegistry({ ...reg, projects: kept });
    log(`removed ${key}`);
    return 0;
  }
  throw new EhaError(`unknown projects subcommand: ${sub}`, 2);
}

function discoverCommand(argv) {
  const args = parseArgs(argv);
  const dir = projectPath(args.flags);
  const stack = detectStack(dir);
  const { files, scope } = collectFiles(dir, {});
  const out = { project: basename(dir), dir, scope, fileCount: files.length, stack, commands: commandsFor(dir, stack) };
  process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
  return 0;
}

function doctorCommand() {
  const rows = capabilityMatrix();
  const paths = toolchainPaths();
  log('engineering-health-audit — capability matrix');
  log('');
  for (const r of rows) log(`${r.available ? 'ok      ' : 'missing '} ${r.id.padEnd(12)} ${r.note}`);
  log('');
  log(`compliance toolchain: ${paths.exists ? paths.complianceToolchain : 'not installed'}`);
  log(`audit history root:   ${AUDITS}`);
  const reg = H.registry();
  log(`project registry:     ${reg.projects?.length ?? 0} project(s) — ${H.REGISTRY_FILE}`);
  const missing = rows.filter((r) => !r.available && r.id !== 'builtin').map((r) => r.id);
  if (missing.length) log(`not available (checks become NOT VERIFIED): ${missing.join(', ')}`);
  return 0;
}

function guardCommand() {
  const invoked = process.env.EHA_INVOKED === '1';
  log('engineering-health-audit — invocation policy');
  log('');
  log('  activation: manual only — never at session start, never after code changes,');
  log('              never through background processes or delegation.');
  log('  enforced by: explicit invocation token required for scan, verify, fix, all-projects.');
  log(`  token present in this shell: ${invoked ? 'yes (EHA_INVOKED=1)' : 'no'}`);
  log('  read-only commands available without a token: doctor, guard, discover, report, history, projects.');
  return 0;
}

function fixCommand(argv) {
  const args = parseArgs(argv);
  requireInvocation(args.flags);
  const dir = projectPath(args.flags);
  const latest = H.latestRun(dir);
  if (!latest) throw new EhaError('no audit run found — run `scan` first', 2);
  const plan = latest.findings
    .filter((f) => !['fixed', 'false-positive', 'accepted'].includes(f.status))
    .sort(bySeverity)
    .map((f, i) => ({
      step: i + 1, id: f.id, severity: f.severity, category: f.category,
      file: f.file, line: f.line, action: f.remediation || f.title,
      verification: f.verification || 'Re-run the audit in verify mode and confirm the finding disappears.',
    }));
  if (args.flags.json) { process.stdout.write(`${JSON.stringify({ runId: latest.runId, plan }, null, 2)}\n`); return 3; }
  log(`remediation plan for ${latest.project} (run ${latest.runId})`);
  log('');
  for (const p of plan) log(`${String(p.step).padStart(2)}. [${p.severity}] ${p.id} ${p.file}:${p.line} — ${p.action}`);
  log('');
  log('This command never edits code. Apply fixes in the editor (or let the agent do it');
  log('with batch verification), then re-run `scan` / `verify`. Exit code 3 = approval required.');
  return 3;
}

function addFindingsCommand(argv) {
  const args = parseArgs(argv);
  requireInvocation(args.flags);
  const dir = projectPath(args.flags);
  const file = args.flags.file ?? args._[1];
  if (!file) throw new EhaError('usage: add-findings --file <findings.json> [--project <path>]', 2);
  const latest = H.latestRun(dir);
  if (!latest) throw new EhaError('no audit run found — run `scan` first', 2);
  const project = basename(dir);
  const extra = semanticFindingsFrom(file, project);
  const merged = dedupe([...latest.findings, ...extra]);
  const runId = H.listRuns(dir).slice(-1)[0];
  latest.findings = merged;
  latest.summary = summarize(merged);
  latest.gates = evaluateGates({
    findings: merged,
    scannerResults: Object.fromEntries(latest.tools.map((t) => [t.id, { status: t.status, findings: [], reason: t.note }])),
    commands: latest.commands ?? {}, inventory: latest.inventory ?? null,
    signals: Object.fromEntries(latest.tools.filter((t) => t.id.startsWith('command:')).map((t) => [t.id.slice(8), { status: t.status, reason: t.note }])),
  });
  const runDir = H.saveRun(dir, latest);
  H.saveText(dir, runId, 'report.md', renderMarkdown(latest));
  log(`merged ${extra.length} semantic finding(s) into run ${runId}`);
  log(`report: ${join(runDir, 'report.md')}`);
  return 0;
}

async function allProjectsCommand(argv) {
  const args = parseArgs(argv);
  requireInvocation(args.flags);
  const mode = args.flags.mode ?? 'standard';
  const reg = H.registry();
  const projects = (reg.projects ?? []).filter((p) => p.enabled !== false);
  if (!projects.length) throw new EhaError('project registry is empty — add projects with `projects add <path>`', 2);
  const runs = [];
  for (const p of projects) {
    log(`\n=== ${p.name} (${p.path})`);
    const before = Date.now();
    try {
      // sequential on purpose: bounded resource use, no parallel scanner storms
      const code = await scanCommand(['scan', '--project', p.path, '--mode', mode, '--invoked', '--quiet',
        ...(args.flags.offline ? ['--offline'] : []), ...(args.flags['no-commands'] ? ['--no-commands'] : []),
        ...(args.flags.since ? ['--since', String(args.flags.since)] : [])]);
      const askedRun = H.latestRun(p.path);
      if (askedRun) runs.push({ ...askedRun, exitCode: code, ms: Date.now() - before });
    } catch (error) {
      log(`  failed: ${error.message}`);
      runs.push({ project: p.name, mode, runId: 'failed', summary: { bySeverity: {} }, gates: [], findings: [], overall: {}, error: error.message });
    }
  }
  if (!runs.length) return 0;
  const portfolio = renderPortfolio(runs);
  const target = ensureDir(join(AUDITS, '_portfolio'));
  const file = join(target, `portfolio-${nowId()}.md`);
  writeFileSync(file, portfolio, 'utf8');
  writeFileSync(file.replace(/\.md$/, '.json'), JSON.stringify(runs.map((r) => ({ project: r.project, runId: r.runId, overall: r.overall, summary: r.summary, gates: r.gates })), null, 2), 'utf8');
  log(`\nportfolio report: ${file}`);
  return runs.some((r) => (r.gates ?? []).some((g) => g.id === 'release-ready' && g.status === 'FAIL')) ? 1 : 0;
}

async function main() {
  const argv = process.argv.slice(2);
  const cmd = argv[0] && !argv[0].startsWith('--') ? argv[0] : 'scan';
  const rest = argv[0] && !argv[0].startsWith('--') ? argv.slice(1) : argv;
  try {
    switch (cmd) {
      case 'scan': return await scanCommand(['scan', ...rest]);
      case 'verify': return await scanCommand(['scan', ...rest]);
      case 'report': return reportCommand(['report', ...rest]);
      case 'history': return historyCommand(['history', ...rest]);
      case 'projects': return projectsCommand(['projects', ...rest]);
      case 'discover': return discoverCommand(['discover', ...rest]);
      case 'add-findings': return addFindingsCommand(['add-findings', ...rest]);
      case 'doctor': return doctorCommand();
      case 'guard': return guardCommand();
      case 'fix': return fixCommand(['fix', ...rest]);
      case 'all-projects': return await allProjectsCommand(['all-projects', ...rest]);
      case 'help': case '--help': case '-h': process.stdout.write(HELP); return 0;
      case 'version': case '--version': process.stdout.write('engineering-health-audit 1.0.0\n'); return 0;
      default:
        if (MODES.includes(cmd)) return await scanCommand(['scan', '--mode', cmd, ...rest]);
        process.stderr.write(`unknown command: ${cmd}\n\n${HELP}`);
        return 2;
    }
  } catch (error) {
    const code = error instanceof EhaError ? error.code : 4;
    process.stderr.write(`engineering-health-audit: ${redact(error.message)}\n`);
    return code;
  }
}

main().then((code) => { process.exitCode = code; }).catch((error) => {
  process.stderr.write(`engineering-health-audit: fatal ${redact(String(error?.stack ?? error))}\n`);
  process.exitCode = 4;
});
