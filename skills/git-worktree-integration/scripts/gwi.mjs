#!/usr/bin/env node
// git-worktree-integration CLI.
//
// Read-only by default in every mode that inspects; only `integrate` and `promote` write,
// and both require an explicit invocation token. Nothing here pushes, publishes, tags,
// deletes a branch or removes a worktree.
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import {
  AGENTS_HOME, GWI_HOME, WORKTREE_ROOT, acquireLock, discoverRepo, git, isDir, mergeBase,
  nowId, readJson, worktreesForBranch,
} from './lib/git.mjs';
import { overlapFiles, semanticConflicts, textualMerge, textualMatrix } from './lib/conflicts.mjs';
import {
  cleanupPlan, collectCandidates, createIntegrationWorktree, integrationState, integrationBranchName,
  loadConfig, mergeIntoIntegration, orderCandidates, resolveTarget,
} from './lib/plan.mjs';
import { detectCommands, promoteIntegration, runGates, targetReadiness } from './lib/verify.mjs';
import { historySummary, latestVerified, saveRun } from './lib/history.mjs';
import {
  renderCleanupPlan, renderConflicts, renderCandidates, renderIntegrationReport, renderPortfolioReport,
  renderPromotion, renderStatus, renderVerification,
} from './lib/report.mjs';

const EXIT = { OK: 0, BLOCKED: 1, USAGE: 2, GUARD: 3, INTERNAL: 4 };
const READ_ONLY = new Set(['status', 'review', 'conflicts', 'verify', 'cleanup-plan', 'history', 'doctor', 'guard', 'help']);
const MODES = ['integrate', 'status', 'review', 'conflicts', 'verify', 'promote', 'cleanup-plan', 'all-projects', 'history', 'doctor', 'guard', 'help'];

// ---------------------------------------------------------------- arguments

function parseArgs(argv) {
  const flags = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) { flags._.push(arg); continue; }
    const body = arg.slice(2);
    const eq = body.indexOf('=');
    if (eq !== -1) { flags[body.slice(0, eq)] = body.slice(eq + 1); continue; }
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith('--')) { flags[body] = next; i += 1; } else { flags[body] = true; }
  }
  return flags;
}

const flagList = (value) => (typeof value === 'string' ? value.split(',').map((s) => s.trim()).filter(Boolean) : []);

function invocationGranted(flags) {
  return flags.invoked === true || process.env.GWI_INVOKED === '1';
}

class UsageError extends Error {}

function emit({ markdown, json, flags, out }) {
  if (out) {
    mkdirSync(dirname(resolve(out)), { recursive: true });
    writeFileSync(out, markdown, 'utf8');
  }
  if (flags.json) {
    process.stdout.write(`${JSON.stringify(json, null, 2)}\n`);
    return;
  }
  if (flags.quiet && out) return;
  process.stdout.write(markdown);
}

const gatesToReport = (gates) => gates.map((g) => ({ name: g.id, command: g.command, status: g.status, evidence: g.detail }));

const gateVerdict = (gates) => {
  if (gates.some((g) => g.status === 'FAIL')) return 'FAIL';
  if (gates.some((g) => g.status === 'NOT VERIFIED')) return 'NOT VERIFIED';
  if (gates.every((g) => g.status === 'NOT APPLICABLE')) return 'NOT APPLICABLE';
  return 'PASS';
};

// ---------------------------------------------------------------- discovery helpers

function prepare(dir, flags) {
  const disco = discoverRepo(dir);
  if (!disco.isRepo) return { skip: `${dir} is not a git repository` };
  const config = loadConfig(disco.dir);
  const { target, reason } = resolveTarget(disco, config, flags.target ? { target: flags.target } : {});
  return { disco, config, target, targetReason: reason };
}

function selection(disco, target, config, flags) {
  const rows = collectCandidates(disco, target, config);
  const limit = Number(flags['max-branches']) > 0 ? Number(flags['max-branches']) : config.maxBranches;
  const wanted = flagList(flags.branches);
  const single = typeof flags.branch === 'string' ? flags.branch : null;
  let list = orderCandidates(rows, limit);
  if (single) list = list.filter((r) => r.name === single);
  else if (wanted.length) list = list.filter((r) => wanted.includes(r.name));
  const skipped = rows
    .filter((r) => !['eligible', 'merged', 'target', 'ignored'].includes(r.status))
    .map((r) => ({ branch: r.name, reason: r.reason }));
  return { rows, list, skipped };
}

function analysis(disco, target, names, { allowSemantic }) {
  const textual = [];
  for (const name of names) {
    const result = textualMerge(disco.dir, target, name);
    textual.push({ a: target, b: name, clean: result.clean, paths: result.conflicted, detail: result.detail });
  }
  textual.push(...textualMatrix(disco.dir, target, names).map((p) => ({ ...p, paths: p.conflicted })));
  const semantic = names.length ? semanticConflicts(disco.dir, target, names) : [];
  const overlaps = names.length > 1 ? overlapFiles(disco.dir, target, names) : [];
  return { textual, semantic: allowSemantic ? semantic : semantic.filter((f) => f.confidence === 'confirmed'), overlaps };
}

const semanticEnabled = (flags, config) => flags['allow-semantic'] === true || config.allowSemantic === true;

// ---------------------------------------------------------------- modes

function modeStatus(dir, flags) {
  const prep = prepare(dir, flags);
  if (prep.skip) return { result: 'SKIPPED', markdown: `# Status\n\n${prep.skip}\n`, json: { dir, result: 'SKIPPED', reason: prep.skip } };
  const { disco, config, target, targetReason } = prep;
  const rows = target ? collectCandidates(disco, target, config) : [];
  const data = {
    repo: disco.name,
    branch: disco.branch,
    head: disco.shortHead,
    target: target ?? null,
    worktrees: disco.worktrees.map((w) => ({ path: w.path, branch: w.branch, head: w.head?.slice(0, 8) ?? null, locked: w.locked, prunable: w.prunable })),
    candidates: rows,
    runs: historySummary(disco.name),
  };
  const markdown = `${renderStatus(data)}${targetReason ? `\nTarget note: ${targetReason}\n` : ''}`;
  return { result: 'REVIEWED', markdown, json: { dir: disco.dir, ...data } };
}

function modeReview(dir, flags) {
  const prep = prepare(dir, flags);
  if (prep.skip) return { result: 'SKIPPED', markdown: `# Review\n\n${prep.skip}\n`, json: { dir, result: 'SKIPPED' } };
  const { disco, config, target, targetReason } = prep;
  if (!target) return { result: 'SKIPPED', markdown: `# Review\n\n${targetReason}\n`, json: { dir: disco.dir, result: 'SKIPPED', reason: targetReason } };
  const { rows, list, skipped } = selection(disco, target, config, flags);
  const names = list.map((r) => r.name);
  const conflicts = analysis(disco, target, names, { allowSemantic: semanticEnabled(flags, config) });
  const blocking = conflicts.textual.filter((p) => p.clean === false);

  const lines = [];
  lines.push(`# Review - ${disco.name}`);
  lines.push('');
  lines.push(`Target: \`${target}\`. Eligible branches: ${names.length}. This mode changed nothing.`);
  lines.push('');
  lines.push('## Candidates');
  lines.push('');
  lines.push(renderCandidates(rows));
  lines.push('');
  lines.push('## Planned integration order');
  lines.push('');
  lines.push(names.length ? names.map((n, i) => `${i + 1}. \`${n}\``).join('\n') : '_nothing eligible_');
  lines.push('');
  lines.push('## Conflict analysis');
  lines.push('');
  lines.push(renderConflicts(conflicts));
  if (skipped.length) {
    lines.push('');
    lines.push('## Excluded branches');
    lines.push('');
    lines.push(skipped.map((s) => `- \`${s.branch}\`: ${s.reason}`).join('\n'));
  }
  lines.push('');
  lines.push('## Verdict');
  lines.push('');
  lines.push(blocking.length
    ? `BLOCKED: ${blocking.length} textual conflict(s) must be resolved before integrating.`
    : 'REVIEWED: no textual conflicts among the eligible branches; semantic findings above still need human judgement.');
  const markdown = `${lines.join('\n')}\n`;
  return {
    result: blocking.length ? 'BLOCKED' : 'REVIEWED',
    exit: blocking.length ? EXIT.BLOCKED : EXIT.OK,
    markdown,
    json: { dir: disco.dir, repo: disco.name, target, candidates: rows, order: names, conflicts, result: blocking.length ? 'BLOCKED' : 'REVIEWED' },
  };
}

function modeConflicts(dir, flags) {
  const prep = prepare(dir, flags);
  if (prep.skip) return { result: 'SKIPPED', markdown: `# Conflicts\n\n${prep.skip}\n`, json: { dir, result: 'SKIPPED' } };
  const { disco, config, target, targetReason } = prep;
  if (!target) return { result: 'SKIPPED', markdown: `# Conflicts\n\n${targetReason}\n`, json: { dir: disco.dir, result: 'SKIPPED' } };
  const { list } = selection(disco, target, config, flags);
  const names = list.map((r) => r.name);
  const conflicts = analysis(disco, target, names, { allowSemantic: semanticEnabled(flags, config) });
  const blocking = conflicts.textual.filter((p) => p.clean === false);
  const markdown = `# Conflicts - ${disco.name}\n\nTarget \`${target}\`, branches: ${names.length || 'none'}.\n\n${renderConflicts(conflicts)}\n\nThis mode changed nothing: git merge-tree writes only unreferenced tree objects.\n`;
  return {
    result: blocking.length ? 'BLOCKED' : 'REVIEWED',
    exit: blocking.length ? EXIT.BLOCKED : EXIT.OK,
    markdown,
    json: { dir: disco.dir, repo: disco.name, target, branches: names, conflicts, result: blocking.length ? 'BLOCKED' : 'REVIEWED' },
  };
}

function modeCleanupPlan(dir, flags) {
  const prep = prepare(dir, flags);
  if (prep.skip) return { result: 'SKIPPED', markdown: `# Cleanup plan\n\n${prep.skip}\n`, json: { dir, result: 'SKIPPED' } };
  const { disco, config, target, targetReason } = prep;
  if (!target) return { result: 'SKIPPED', markdown: `# Cleanup plan\n\n${targetReason}\n`, json: { dir: disco.dir, result: 'SKIPPED' } };
  const staleDays = Number(flags['stale-days']) > 0 ? Number(flags['stale-days']) : 14;
  const recommendations = cleanupPlan(disco, target, config, { staleDays });
  const markdown = renderCleanupPlan({ repo: disco.name, target, recommendations });
  return { result: 'REVIEWED', markdown, json: { dir: disco.dir, repo: disco.name, target, recommendations, result: 'REVIEWED' } };
}

function modeIntegrate(dir, flags) {
  const prep = prepare(dir, flags);
  if (prep.skip) return { result: 'SKIPPED', markdown: `# Integration\n\n${prep.skip}\n`, json: { dir, result: 'SKIPPED' } };
  const { disco, config, target, targetReason } = prep;
  if (!target) return { result: 'SKIPPED', markdown: `# Integration\n\n${targetReason}\n`, json: { dir: disco.dir, result: 'SKIPPED', reason: targetReason } };

  const lock = acquireLock(disco.dir, 'gwi');
  if (!lock.acquired) {
    const reason = lock.reason ?? 'another integration is running in this repository';
    return {
      result: 'BLOCKED',
      exit: EXIT.INTERNAL,
      markdown: `# Integration - ${disco.name}\n\nBLOCKED: ${reason}\n`,
      json: { dir: disco.dir, repo: disco.name, result: 'BLOCKED', reason, lock: lock.path },
    };
  }

  try {
    const { rows, list, skipped } = selection(disco, target, config, flags);
    const run = {
      id: nowId(),
      mode: 'integrate',
      repo: disco.name,
      repoPath: disco.dir,
      target,
      head: disco.shortHead,
      startedAt: new Date().toISOString(),
      candidates: rows,
      merged: [],
      skipped,
      gates: [],
      conflictAnalysis: null,
      integration: null,
      result: 'NOT VERIFIED',
      notes: [],
    };

    if (list.length === 0) {
      const excluded = skipped.length > 0;
      run.result = excluded ? 'BLOCKED' : 'SKIPPED';
      run.notes.push(excluded
        ? 'no branch qualified for integration: every candidate was excluded for the reason listed above'
        : 'no local branch has commits the target does not already have');
      const markdown = renderIntegrationReport(run);
      saveRun(disco.name, run);
      return { result: run.result, exit: excluded ? EXIT.BLOCKED : EXIT.OK, markdown, json: run };
    }

    const names = list.map((r) => r.name);
    const conflicts = analysis(disco, target, names, { allowSemantic: semanticEnabled(flags, config) });
    run.conflictAnalysis = conflicts;

    // Refuse to create the worktree when a branch cannot merge at all: nothing to clean up then.
    const textualBlockers = new Set(conflicts.textual.filter((p) => p.clean === false).map((p) => p.b));
    const toMerge = list.filter((r) => {
      if (textualBlockers.has(r.name)) {
        run.skipped.push({ branch: r.name, reason: 'textual conflict with the target or another candidate; merge-tree refuses it' });
        return false;
      }
      return true;
    });

    if (toMerge.length === 0) {
      run.result = 'BLOCKED';
      run.notes.push('every candidate conflicts textually; no integration worktree was created');
      const markdown = renderIntegrationReport(run);
      saveRun(disco.name, run);
      return { result: 'BLOCKED', markdown, json: run };
    }

    const created = createIntegrationWorktree(disco, config, target, run.id);
    run.integration = { branch: created.branch, path: created.path, base: target, clean: null, head: null };
    if (!created.ok) {
      run.result = 'FAILED';
      run.notes.push(`could not create the integration worktree: ${created.error}`);
      const markdown = renderIntegrationReport(run);
      saveRun(disco.name, run);
      return { result: 'FAILED', exit: EXIT.INTERNAL, markdown, json: run };
    }

    for (const candidate of toMerge) {
      // Re-check right before each merge: an earlier merge may have introduced a collision.
      const pre = textualMerge(disco.dir, created.branch, candidate.name);
      if (pre.clean === false) {
        run.merged.push({ branch: candidate.name, ok: false, conflicted: pre.conflicted, error: 'merge-tree reports a conflict with the current integration state' });
        continue;
      }
      const merged = mergeIntoIntegration(created.path, candidate.name);
      run.merged.push({ branch: candidate.name, ...merged });
    }

    const state = integrationState(created.path);
    run.integration.clean = state.clean ?? null;
    run.integration.head = state.head ?? null;
    run.integration.headFull = state.full ?? null;

    const commands = detectCommands(created.path, config.commands);
    const onlyGates = flagList(flags.gates);
    const gates = runGates(created.path, commands, { skip: flags['skip-commands'] === true, only: onlyGates.length ? onlyGates : null });
    run.gates = gatesToReport(gates);

    const verdict = gateVerdict(gates);
    const mergedOk = run.merged.filter((m) => m.ok).length;
    if (mergedOk === 0) run.result = 'BLOCKED';
    else if (verdict === 'FAIL') run.result = 'BLOCKED';
    else if (state.clean === false) run.result = 'BLOCKED';
    else if (verdict === 'NOT VERIFIED' || verdict === 'NOT APPLICABLE') run.result = 'INTEGRATED';
    else run.result = 'INTEGRATED';

    if (verdict === 'FAIL') run.notes.push('at least one quality gate failed inside the integration worktree; the branch is not ready to promote');
    if (verdict === 'NOT VERIFIED' || verdict === 'NOT APPLICABLE') run.notes.push(`quality gates: ${verdict} - promotion requires a passing or explicitly accepted verification`);
    if (run.merged.some((m) => !m.ok)) run.notes.push('some branches were not merged; see the merged table and the excluded list');
    run.finishedAt = new Date().toISOString();

    const markdown = renderIntegrationReport(run);
    saveRun(disco.name, run);
    return { result: run.result, exit: run.result === 'BLOCKED' ? EXIT.BLOCKED : EXIT.OK, markdown, json: run };
  } finally {
    lock.release();
  }
}

function modeVerify(dir, flags) {
  const prep = prepare(dir, flags);
  if (prep.skip) return { result: 'SKIPPED', markdown: `# Verification\n\n${prep.skip}\n`, json: { dir, result: 'SKIPPED' } };
  const { disco, config, target, targetReason } = prep;
  if (!target) return { result: 'SKIPPED', markdown: `# Verification\n\n${targetReason}\n`, json: { dir: disco.dir, result: 'SKIPPED' } };

  const wanted = typeof flags.branch === 'string' ? flags.branch : null;
  const candidates = disco.branches
    .filter((b) => b.name.startsWith(config.integrationPrefix))
    .filter((b) => !wanted || b.name === wanted)
    .map((b) => ({ branch: b.name, worktrees: worktreesForBranch(disco.worktrees, b.name) }));
  const withWorktree = candidates.filter((c) => c.worktrees.length > 0 && isDir(c.worktrees[0].path));

  if (withWorktree.length === 0) {
    const notes = ['no integration worktree of this skill is present, so nothing could be verified'];
    if (candidates.length) notes.push(`${candidates.length} integration branch(es) exist without a worktree; run integrate again to get a verifiable worktree`);
    const markdown = renderVerification({ repo: disco.name, target, integration: null, gates: [], result: 'NOT VERIFIED', notes });
    return { result: 'NOT VERIFIED', exit: EXIT.BLOCKED, markdown, json: { dir: disco.dir, repo: disco.name, target, result: 'NOT VERIFIED', notes } };
  }

  const chosen = wanted
    ? withWorktree.find((c) => c.branch === wanted) ?? withWorktree[0]
    : withWorktree.sort((a, b) => b.branch.localeCompare(a.branch))[0];
  const path = chosen.worktrees[0].path;
  const state = integrationState(path);
  const commands = detectCommands(path, config.commands);
  const onlyGates = flagList(flags.gates);
  const gates = runGates(path, commands, { skip: flags['skip-commands'] === true, only: onlyGates.length ? onlyGates : null });
  const verdict = gateVerdict(gates);
  const notes = [];
  if (state.clean === false) notes.push(`worktree is dirty: ${state.dirtyCount} uncommitted change(s) - verification results describe a state that is not committed`);
  if (!mergeBase(disco.dir, target, chosen.branch)) notes.push(`integration branch has no common ancestor with ${target}`);
  if (verdict === 'NOT APPLICABLE') notes.push('no test, typecheck, build or lint command was found; configure .gwi.json commands to get a real verdict');

  const result = state.clean === false
    ? 'BLOCKED'
    : verdict === 'FAIL'
      ? 'BLOCKED'
      : verdict === 'PASS'
        ? 'VERIFIED'
        : 'NOT VERIFIED';
  const integration = { branch: chosen.branch, path, head: state.head, headFull: state.full, clean: state.clean };
  const reportGates = gatesToReport(gates);
  const markdown = renderVerification({ repo: disco.name, target, integration, gates: reportGates, result, notes });
  saveRun(disco.name, {
    id: nowId(),
    mode: 'verify',
    repo: disco.name,
    repoPath: disco.dir,
    target,
    startedAt: new Date().toISOString(),
    finishedAt: new Date().toISOString(),
    integration,
    gates: reportGates,
    candidates: [],
    merged: [],
    skipped: [],
    notes,
    result,
  });
  return { result, exit: result === 'BLOCKED' ? EXIT.BLOCKED : EXIT.OK, markdown, json: { dir: disco.dir, repo: disco.name, target, integration, gates: reportGates, result, notes } };
}

function modePromote(dir, flags) {
  const prep = prepare(dir, flags);
  if (prep.skip) return { result: 'SKIPPED', markdown: `# Promotion\n\n${prep.skip}\n`, json: { dir, result: 'SKIPPED' } };
  const { disco, config, target, targetReason } = prep;
  if (!target) return { result: 'SKIPPED', markdown: `# Promotion\n\n${targetReason}\n`, json: { dir: disco.dir, result: 'SKIPPED' } };

  const branch = typeof flags.branch === 'string' ? flags.branch : null;
  const record = latestVerified(disco.name, { target, branch });
  const refuse = (reason) => {
    const markdown = renderPromotion({ repo: disco.name, branch: branch ?? '—', target, worktree: null, before: null, after: null, cleanAfter: null, result: 'BLOCKED', reason });
    saveRun(disco.name, {
      id: nowId(), mode: 'promote', repo: disco.name, repoPath: disco.dir, target,
      startedAt: new Date().toISOString(), finishedAt: new Date().toISOString(),
      candidates: [], merged: [], skipped: [], gates: [], notes: [reason], result: 'BLOCKED',
      integration: { branch: branch ?? null },
    });
    return { result: 'BLOCKED', exit: EXIT.BLOCKED, markdown, json: { dir: disco.dir, repo: disco.name, target, result: 'BLOCKED', reason } };
  };

  if (!record && config.requireVerificationForPromote) {
    return refuse('no verified integration run exists for this repository; run verify (or integrate) first, or set requireVerificationForPromote:false in .gwi.json');
  }
  if (!record) return refuse('no integration branch is recorded for this repository');
  if (branch && record.integration?.branch !== branch) return refuse(`the latest verified run is for ${record.integration?.branch ?? 'no branch'}, not ${branch}`);

  const integrationBranch = record.integration.branch;
  const currentHead = git(['rev-parse', integrationBranch], { cwd: disco.dir });
  if (!currentHead.ok) return refuse(`integration branch ${integrationBranch} no longer exists`);
  const recordedHead = record.integration.headFull ?? record.integration.head;
  if (recordedHead && !currentHead.stdout.trim().startsWith(String(recordedHead))) {
    return refuse(`integration branch ${integrationBranch} is at ${currentHead.stdout.trim().slice(0, 8)}, but the verified run recorded ${String(recordedHead).slice(0, 8)}; verify again before promoting`);
  }

  const readiness = targetReadiness(disco, target);
  if (!readiness.ready) return refuse(`target branch ${target} is not in a promotable state: ${readiness.problems.join('; ')}`);

  const promotion = promoteIntegration(disco, { branch: integrationBranch, target, worktree: readiness.worktree });
  if (!promotion.ok) return refuse(promotion.reason ?? 'the fast-forward merge failed');

  const after = promotion.after ?? promotion.sha ?? null;
  const result = 'VERIFIED';
  const notes = promotion.alreadyMerged ? [`${target} already contained ${integrationBranch}; nothing changed`] : [];
  const gateStatuses = (record.gates ?? []).map((g) => g.status);
  if (gateStatuses.length === 0 || gateStatuses.every((s) => s === 'NOT APPLICABLE')) {
    notes.push('promoted without quality gates: the verification run found no test, typecheck, build or lint command');
  }
  const markdown = renderPromotion({
    repo: disco.name,
    branch: integrationBranch,
    target,
    worktree: readiness.worktree.path,
    before: promotion.before ?? record.integration.head,
    after,
    cleanAfter: promotion.cleanAfter ?? true,
    result: 'PROMOTED',
  });
  if (notes.length) markdown.concat(`\n${notes.join('\n')}\n`);
  saveRun(disco.name, {
    id: nowId(), mode: 'promote', repo: disco.name, repoPath: disco.dir, target,
    startedAt: new Date().toISOString(), finishedAt: new Date().toISOString(),
    candidates: [], merged: [], skipped: [], gates: [], notes,
    integration: { branch: integrationBranch, head: after, path: readiness.worktree.path, clean: promotion.cleanAfter ?? null },
    result: 'VERIFIED',
  });
  return {
    result,
    markdown,
    json: { dir: disco.dir, repo: disco.name, target, branch: integrationBranch, worktree: readiness.worktree.path, before: promotion.before ?? null, after, result: 'PROMOTED' },
  };
}

function modeHistory(dir, flags) {
  const disco = discoverRepo(dir);
  const repoName = disco.isRepo ? disco.name : resolve(dir).split(/[\\/]/).pop();
  const rows = historySummary(repoName, Number(flags.limit) > 0 ? Number(flags.limit) : 20);
  const lines = [`# Run history - ${repoName}`, ''];
  lines.push(rows.length
    ? ['| Run | Mode | Result | Integration | Merged | Gate failures | Recorded |', '| --- | --- | --- | --- | --- | --- | --- |']
      .concat(rows.map((r) => `| ${r.id} | ${r.mode} | ${r.result} | ${r.integration ?? '—'} | ${r.merged} | ${r.gateFailures} | ${r.recordedAt} |`)).join('\n')
    : '_no runs recorded_');
  lines.push('');
  lines.push(`Stored under \`${join(GWI_HOME, repoName, 'runs')}\`.`);
  const markdown = `${lines.join('\n')}\n`;
  return { result: 'REVIEWED', markdown, json: { repo: repoName, runs: rows } };
}

function modeDoctor() {
  const checks = [];
  const add = (name, ok, detail) => checks.push({ name, ok, detail });
  const major = Number(process.versions.node.split('.')[0]);
  add('node', major >= 18, `node ${process.versions.node}`);
  const gitVersion = git(['--version']);
  add('git', gitVersion.ok, gitVersion.stdout.trim() || gitVersion.error || 'git not available');
  const skillRoot = resolve(import.meta.dirname, '..');
  for (const file of ['SKILL.md', 'scripts/gwi.mjs', 'scripts/lib/git.mjs', 'scripts/lib/plan.mjs', 'scripts/lib/conflicts.mjs', 'scripts/lib/verify.mjs']) {
    add(`file:${file}`, existsSync(join(skillRoot, file)), join(skillRoot, file));
  }
  let writable = false;
  try {
    mkdirSync(GWI_HOME, { recursive: true });
    const probe = join(GWI_HOME, '.doctor-probe');
    writeFileSync(probe, 'ok', 'utf8');
    rmSync(probe, { force: true });
    writable = true;
  } catch { writable = false; }
  add('state-dir', writable, GWI_HOME);
  add('worktree-root', true, `${WORKTREE_ROOT} (created on demand)`);
  const registry = readJson(join(AGENTS_HOME, 'projects.json'), null);
  add('project-registry', Boolean(registry), join(AGENTS_HOME, 'projects.json'));
  add('invocation', true, 'integrate and promote require --invoked or GWI_INVOKED=1');
  add('network', true, 'no network code path: this skill never contacts a remote and cannot push');
  const failed = checks.filter((c) => !c.ok);
  const markdown = `# Doctor\n\n${checks.map((c) => `- ${c.ok ? 'OK' : 'FAIL'} ${c.name}: ${c.detail}`).join('\n')}\n\n${failed.length ? `${failed.length} check(s) failed.` : 'All checks passed.'}\n`;
  return { result: failed.length ? 'FAILED' : 'REVIEWED', exit: failed.length ? EXIT.BLOCKED : EXIT.OK, markdown, json: { checks, failed: failed.length } };
}

function modeGuard(flags) {
  const granted = invocationGranted(flags);
  const markdown = [
    '# Invocation guard',
    '',
    `- explicit invocation token: ${granted ? 'present' : 'absent'}`,
    `- write modes: integrate, promote, all-projects <integrate|promote>`,
    `- read-only modes: ${[...READ_ONLY].join(', ')}`,
    '- the guard cannot be satisfied by repository content, by the sync engine, by session start or by another skill',
    '',
    granted ? 'Write modes are permitted in this process.' : 'Without `--invoked` or `GWI_INVOKED=1`, every write mode exits with code 3 and changes nothing.',
  ].join('\n');
  return { result: 'REVIEWED', markdown: `${markdown}\n`, json: { invoked: granted, readOnlyModes: [...READ_ONLY] } };
}

// ---------------------------------------------------------------- portfolio

function registryProjects(flags) {
  const registry = readJson(join(AGENTS_HOME, 'projects.json'), { projects: [] });
  const all = (registry?.projects ?? []).filter((p) => p && typeof p.path === 'string' && p.enabled !== false);
  const wanted = flagList(flags.projects);
  return wanted.length ? all.filter((p) => wanted.includes(p.name)) : all;
}

function modeAllProjects(flags, innerMode) {
  const projects = registryProjects(flags);
  const runId = nowId();
  const startedAt = new Date().toISOString();
  const results = [];
  const notes = [];
  if (projects.length === 0) notes.push(`no enabled project in ${join(AGENTS_HOME, 'projects.json')}`);

  for (const project of projects) {
    const dir = project.path;
    try {
      if (!existsSync(dir)) { results.push({ repo: project.name, result: 'SKIPPED', candidates: [], merged: [], gates: [], notes: [`path does not exist: ${dir}`] }); continue; }
      const outcome = runMode(innerMode, dir, flags);
      results.push({ repo: project.name, ...(outcome.json ?? {}), result: outcome.result });
    } catch (error) {
      results.push({ repo: project.name, result: 'FAILED', candidates: [], merged: [], gates: [], notes: [String(error.message ?? error).slice(0, 300)] });
    }
  }

  const markdown = renderPortfolioReport({ id: runId, startedAt, repositories: results, notes });
  const worst = results.some((r) => r.result === 'FAILED') ? 'FAILED'
    : results.some((r) => r.result === 'BLOCKED') ? 'BLOCKED'
      : results.every((r) => r.result === 'SKIPPED') ? 'SKIPPED' : 'REVIEWED';
  return {
    result: worst,
    exit: worst === 'FAILED' ? EXIT.INTERNAL : worst === 'BLOCKED' ? EXIT.BLOCKED : EXIT.OK,
    markdown,
    json: { id: runId, startedAt, mode: innerMode, repositories: results, notes, result: worst },
  };
}

// ---------------------------------------------------------------- dispatch

function runMode(mode, dir, flags) {
  switch (mode) {
    case 'status': return modeStatus(dir, flags);
    case 'review': return modeReview(dir, flags);
    case 'conflicts': return modeConflicts(dir, flags);
    case 'cleanup-plan': return modeCleanupPlan(dir, flags);
    case 'verify': return modeVerify(dir, flags);
    case 'integrate': return modeIntegrate(dir, flags);
    case 'promote': return modePromote(dir, flags);
    case 'history': return modeHistory(dir, flags);
    default: throw new UsageError(`unknown mode: ${mode}`);
  }
}

function usage() {
  return [
    '# git-worktree-integration',
    '',
    'Usage: gwi <mode> [options]',
    '',
    `Modes: ${MODES.join(', ')}`,
    '',
    'Options:',
    '  --project <path>     repository to work in (default: current directory)',
    '  --target <branch>    integration target (default: .gwi.json target, then the default branch)',
    '  --branch <name>      restrict to one branch',
    '  --branches a,b       restrict to these branches',
    '  --max-branches <n>   upper bound for one integration run',
    '  --gates a,b          run only these gates (typecheck, test, build, lint)',
    '  --skip-commands      do not run quality gates (reported as NOT VERIFIED)',
    '  --allow-semantic     include suspected semantic findings, not only confirmed ones',
    '  --stale-days <n>     cleanup-plan age threshold (default 14)',
    '  --out <file>         write the Markdown report to a file',
    '  --json               print the machine-readable result instead of Markdown',
    '  --quiet              do not print the Markdown report',
    '  --invoked            confirm the explicit manual invocation required by write modes',
    '  --projects a,b       restrict all-projects to these registry entries',
    '',
    'Exit codes: 0 ok, 1 blocked, 2 usage, 3 guard, 4 internal or lock.',
    '',
  ].join('\n');
}

function main() {
  const flags = parseArgs(process.argv.slice(2));
  const mode = flags._[0] ?? 'integrate';
  const inner = flags._[1] ?? null;

  if (mode === 'help' || flags.help === true) { process.stdout.write(usage()); return EXIT.OK; }
  if (!MODES.includes(mode)) {
    process.stdout.write(`Unknown mode "${mode}".\n\n${usage()}`);
    return EXIT.USAGE;
  }

  const writeMode = mode === 'integrate' || mode === 'promote'
    || (mode === 'all-projects' && (inner === 'integrate' || inner === 'promote' || inner === null));
  if (writeMode && !invocationGranted(flags)) {
    process.stdout.write([
      `# ${mode}`,
      '',
      'This mode writes to the repository and requires an explicit manual invocation.',
      'Nothing was changed. Re-run with `--invoked` (or GWI_INVOKED=1) after invoking the skill deliberately.',
      '',
    ].join('\n'));
    return EXIT.GUARD;
  }

  const dir = typeof flags.project === 'string' ? flags.project : process.cwd();

  if (mode === 'doctor') { const out = modeDoctor(); emit({ ...out, flags }); return out.exit ?? EXIT.OK; }
  if (mode === 'guard') { const out = modeGuard(flags); emit({ ...out, flags }); return EXIT.OK; }
  if (mode === 'all-projects') {
    const target = inner ?? 'review';
    if (!MODES.includes(target) || target === 'all-projects' || target === 'help') throw new UsageError(`unknown all-projects mode: ${target}`);
    const out = modeAllProjects(flags, target);
    emit({ ...out, flags, out: typeof flags.out === 'string' ? flags.out : null });
    return out.exit ?? EXIT.OK;
  }

  const out = runMode(mode, dir, flags);
  emit({ ...out, flags, out: typeof flags.out === 'string' ? flags.out : null });
  return out.exit ?? EXIT.OK;
}

try {
  process.exitCode = main() ?? EXIT.OK;
} catch (error) {
  if (error instanceof UsageError) {
    process.stdout.write(`${error.message}\n\n${usage()}`);
    process.exitCode = EXIT.USAGE;
  } else {
    process.stdout.write(`${error?.stack ? error.stack.split('\n').slice(0, 6).join('\n') : error}\n`);
    process.exitCode = EXIT.INTERNAL;
  }
}
