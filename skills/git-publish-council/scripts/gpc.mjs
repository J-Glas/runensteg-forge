#!/usr/bin/env node
// git-publish-council — deterministic publication engine.
// Manual invocation only: commit, push, all-projects and release-check require an
// explicit token (--invoked or GPC_INVOKED=1). review and security are read-only.
import { resolve, basename, join } from 'node:path';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import {
  AGENTS_HOME, discover, status, outgoingCommits, nowId, readJson,
  acquireLock, redact, redactUrl, writeJson, GpcError, isDir, repoRoot, remoteHead, syncState, gitOut,
} from './lib/git.mjs';
import {
  classifyFile, planCommits, defaultMessage, validateMessage, planMatches, scopeOf,
} from './lib/classify.mjs';
import { scanOutgoingHistory, scanWorktreeViaAudit, scanFiles, workingTreeStability, validateRemote, findTool } from './lib/security.mjs';
import { evaluate, detectCommands, runGateCommands } from './lib/gates.mjs';
import { stageFiles, commit, push, verifyRemote, revalidate, stagedPaths } from './lib/publish.mjs';
import { renderMarkdown, renderPortfolio } from './lib/report.mjs';
import * as H from './lib/history.mjs';

const MODES = ['review', 'commit', 'push', 'release-check', 'security', 'verify', 'history', 'plan', 'all-projects', 'doctor', 'guard'];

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

const HELP = `git-publish-council (manual invocation only)

  node gpc.mjs <mode> [options]

Modes
  review         Read-only: state, diff analysis, security audit, gates, commit plan
  commit         Stage and commit the reviewed plan — never pushes
  push           review → commit → push to the existing authorised remote (default)
  security       Secret and prohibited-file audit of the publication scope only
  plan           Write the commit plan as JSON for message refinement
  release-check  SemVer / changelog / readiness assessment — changes nothing
  verify         Check whether HEAD is actually published on the remote
  history        Previous publication runs for this repository
  all-projects   Run review|commit|push across the registered project portfolio
  doctor         Tool and integration matrix
  guard          Invocation policy and current guard state

Options
  --project <path>          Repository (default: current directory)
  --plan <file>             Apply a refined commit plan (messages, grouping)
  --single-commit           One commit for everything publishable
  --max-files-per-commit <n>   Split oversized groups (default 40)
  --remote <name>           Push target (default: the branch's upstream remote, else origin)
  --branch <name>           Branch to push (default: current branch)
  --skip-commands           Do not run test/typecheck/lint gates
  --allow-local-only        Include files normally kept local (.agents/, harness state)
  --allow-unverified <ids>  Ignore these unverified non-secret gates (comma separated)
  --allow-suspected-history Proceed although the outgoing history has *suspected* secret matches
  --offline                 Do not touch the network (fetch/ls-remote/push)
  --out <dir>               Also write report.md/run.json there
  --invoked                 Assert explicit user invocation (required for commit/push/all-projects)
  --json                    Machine-readable result
  --quiet                   Suppress progress output

Exit codes
  0 ok · 1 blocked (a mandatory gate failed) · 2 usage error
  3 invocation guard refused / approval required · 4 internal error · 5 committed but not pushed
`;

const log = (msg, quiet) => { if (!quiet) process.stdout.write(`${msg}\n`); };

function requireInvocation(flags, what) {
  if (flags.invoked || process.env.GPC_INVOKED === '1') return;
  process.stderr.write(
    `git-publish-council: refused — ${what} requires an explicit user invocation.\n`
    + 'Manual invocation is authorisation for ordinary validated commits and pushes.\n'
    + 'Re-run with --invoked (or GPC_INVOKED=1) after the user asked for it, or use `review`.\n');
  process.exit(3);
}

function projectPath(flags) {
  const p = resolve(flags.project ?? process.cwd());
  if (!isDir(p)) throw new GpcError(`not a directory: ${p}`, 2);
  const root = repoRoot(p);
  if (!root) throw new GpcError(`not a git repository: ${p}`, 2);
  return root;
}

function analysisOf(dir, flags) {
  const repo = discover(dir);
  const entries = status(dir);
  const classified = entries.map(classifyFile);
  const scope = {
    publishable: classified.filter((e) => e.kind === 'publishable'),
    excluded: classified.filter((e) => e.kind === 'excluded'),
    localOnly: classified.filter((e) => e.kind === 'local-only' && !flags['allow-local-only']),
    blocked: classified.filter((e) => e.kind === 'blocked'),
    localOnlyAllowed: classified.filter((e) => e.kind === 'local-only' && flags['allow-local-only']),
  };
  return { repo, entries, classified, scope };
}

function pickTarget(repo, flags) {
  const upstreamRemote = repo.upstream ? repo.upstream.split('/')[0] : null;
  const remoteName = flags.remote || upstreamRemote || (repo.remotes[0]?.name ?? null);
  const branch = flags.branch || repo.branch;
  if (!remoteName) return { remote: null, branch, url: null };
  const remote = repo.remotes.find((r) => r.name === remoteName);
  return { remote: remoteName, branch, url: remote?.pushUrl ?? null };
}

/**
 * The whole pipeline. `mode` decides how far it goes.
 * Returns a run record; the caller decides the exit code.
 */
function runPipeline(dir, mode, flags) {
  const started = Date.now();
  const runId = nowId();
  const quiet = Boolean(flags.quiet);
  const write = mode === 'commit' || mode === 'push';
  const risks = [];
  const nextActions = [];
  const commits = [];
  let plan = { commits: [], notes: [] };
  let pushResult = null;
  let result = 'REVIEWED';
  let blockers = [];
  let unverified = [];
  let gateResult = { gates: [], canCommit: false, canPush: false, verdict: 'BLOCKED' };

  log(`git-publish-council · ${basename(dir)} · mode=${mode}`, quiet);
  const lock = write ? acquireLock(dir) : { acquired: true, release: () => {} };
  if (write && !lock.acquired) {
    return {
      runId, mode, result: 'SKIPPED', skipped: true,
      reason: `cooperative lock not acquired — ${lock.reason}`,
      dir, started,
    };
  }

  try {
    // ---------------------------------------------------------------- discovery
    const { repo, entries, scope } = analysisOf(dir, flags);
    log(`  repo: ${repo.name} · branch ${repo.branch}${repo.upstream ? ` → ${repo.upstream}` : ' (no upstream)'} · ${entries.length} change(s)`, quiet);

    const initial = {
      staged: entries.filter((e) => e.staged).length,
      unstaged: entries.filter((e) => e.unstaged).length,
      untracked: entries.filter((e) => e.untracked).length,
    };
    const target = pickTarget(repo, flags);
    const outgoing = outgoingCommits(dir, { upstream: repo.upstream });

    // ---------------------------------------------------------------- hard stops
    if (repo.operations?.rebase || repo.operations?.merge || repo.operations?.cherryPick || repo.operations?.revert) {
      const active = ['rebase', 'merge', 'cherryPick', 'revert'].filter((k) => repo.operations[k]);
      risks.push(`repository is mid-${active.join('/')}; publication is unsafe until it completes`);
      blockers = [`active git operation: ${active.join('/')}`];
      result = 'BLOCKED';
    }
    const unmerged = entries.filter((e) => e.unmerged);
    if (unmerged.length) {
      blockers.push(`${unmerged.length} unresolved merge conflict(s)`);
      result = 'BLOCKED';
    }

    // ---------------------------------------------------------------- security
    const workDir = join(H.repoDir(dir), 'tmp', runId);
    mkdirSync(workDir, { recursive: true });
    const stability = write ? workingTreeStability(dir) : null;
    const historyRange = repo.upstream ? `${repo.upstream}..HEAD` : 'HEAD';
    const scanHistory = (mode === 'security' || mode === 'review' || write)
      ? scanOutgoingHistory(dir, { range: historyRange, workDir }) : null;
    const scanWorktree = (mode === 'security' || mode === 'review' || write)
      ? scanWorktreeViaAudit(dir) : null;
    const fileFindings = scanFiles(dir, [
      ...scope.publishable.map((e) => e.path),
      ...scope.localOnlyAllowed.map((e) => e.path),
      ...scope.blocked.map((e) => e.path), // blocked files must make the gate fail, not just a note
    ]);
    log(`  security: worktree=${scanWorktree?.status ?? 'skipped'} history=${scanHistory?.status ?? 'skipped'} files=${fileFindings.length}`, quiet);

    if ((scanHistory?.findings ?? []).length) {
      const confirmed = (scanHistory.findings ?? []).filter((f) => f.confidence === 'confirmed').length;
      risks.push(`A possible credential exists in the outgoing commit history (${confirmed} confirmed, `
        + `${(scanHistory.findings ?? []).length - confirmed} suspected). Removing it from the working tree does not help — `
        + 'rotate the credential if it is real, and decide explicitly how to clean the history (this skill never rewrites shared history).');
      nextActions.push('Rotate the exposed credential first, then plan the history cleanup with the repository owner.');
    }
    if (scope.blocked.length) {
      blockers.push(`prohibited file(s) in scope: ${scope.blocked.map((e) => e.path).slice(0, 5).join(', ')}`);
      nextActions.push('Remove the prohibited file from the index (`git rm --cached <path>`) and add it to .gitignore.');
    }

    // ---------------------------------------------------------------- quality gates
    const commands = flags['skip-commands'] ? {} : detectCommands(dir).commands;
    let signals = {};
    if (write && !flags['skip-commands']) {
      log(`  gates: ${Object.keys(commands).join(', ') || 'no commands detected'}`, quiet);
      signals = runGateCommands(commands, dir, { include: ['typecheck', 'lint', 'test'], timeout: 900000 });
    }
    const remoteCheck = mode === 'push' && repo.remotes.length
      ? validateRemote(repo, target.remote, { allowLocalPath: true })
      : null;
    let sync = null;
    if (mode === 'push' && target.remote && repo.remotes.some((r) => r.name === target.remote)) {
      sync = syncState(dir, { remote: target.remote, branch: target.branch, offline: Boolean(flags.offline) });
      if (sync.fetchError) risks.push(`remote fetch failed: ${sync.fetchError}`);
      log(`  remote: ${target.remote}/${target.branch} ${sync.exists ? `(ahead ${sync.ahead}, behind ${sync.behind})` : '(not published yet)'}`, quiet);
    }
    gateResult = evaluate({
      repo, entries, scope,
      scan: { worktree: scanWorktree, history: scanHistory, files: fileFindings },
      commands,
      options: { stability, remoteCheck, sync, remote: target.remote, branch: target.branch,
        allowSuspectedHistory: Boolean(flags['allow-suspected-history']) },
      signals,
    });
    blockers = [...new Set([...blockers, ...gateResult.blockers])];
    if (blockers.length) {
      nextActions.push('If this decision is contested (severity, scope, or what may be published), '
        + 'convene the AI Council via the `ai-council` skill at level 2 with this report as the input.');
    }
    unverified = gateResult.unverified;
    log(`  gates: ${gateResult.gates.map((g) => `${g.id}=${g.status}`).join(' ')}`, quiet);

    // ---------------------------------------------------------------- plan
    plan = { commits: planCommits(scope.publishable.concat(scope.localOnlyAllowed), {
      maxFilesPerCommit: Number(flags['max-files-per-commit']) || 40,
      singleCommit: Boolean(flags['single-commit']),
    }), notes: [] };
    for (const c of plan.commits) c.message = defaultMessage(c);
    plan.quality = 'heuristic';

    if (flags.plan) {
      const refined = readJson(resolve(flags.plan), null);
      if (!refined?.commits?.length) throw new GpcError(`plan file has no commits: ${flags.plan}`, 2);
      const match = planMatches(refined, scope.publishable);
      if (!match.ok) {
        blockers.push(`plan does not match the working tree (${match.missing.length} missing, ${match.unplanned.length} unplanned)`);
        plan.notes.push('The repository changed after the plan was written; re-run review and rewrite the plan.');
        result = 'BLOCKED';
      }
      plan = { ...refined, quality: 'refined' };
      const errors = [];
      for (const [i, c] of plan.commits.entries()) {
        const v = validateMessage(c.message ?? '', { files: c.files });
        if (!v.ok) errors.push(`commit ${i + 1}: ${v.errors.join('; ')}`);
      }
      if (errors.length) {
        blockers.push(...errors);
        result = 'BLOCKED';
      }
    } else if (write) {
      const bad = plan.commits
        .map((c, i) => ({ i, v: validateMessage(c.message, { files: c.files }) }))
        .filter((x) => !x.v.ok);
      if (bad.length) {
        plan.notes.push('Some default messages are too generic; write a plan with `mode plan` and refine the messages.');
      }
    }

    // ---------------------------------------------------------------- execute
    const commitBlockers = blockers.filter((b) => !/^(divergence|remote):/.test(b));
    if (!commitBlockers.length && gateResult.canCommit && (mode === 'commit' || mode === 'push')) {
      let lastHead = repo.head;
      for (const [i, c] of plan.commits.entries()) {
        if (!c.files.length) continue;
        const stage = stageFiles(dir, c.files);
        if (!stage.ok) { blockers.push(`staging failed: ${stage.reason}`); result = 'BLOCKED'; break; }
        const stagedNow = gitOut(['diff', '--cached', '--name-only'], { cwd: dir }).trim();
        if (!stagedNow) {
          plan.notes.push(`skipped commit ${i + 1}: nothing to record for ${c.files.slice(0, 3).join(', ')} (no effective change)`);
          continue;
        }
        const check = revalidate(dir, { expectedHead: lastHead });
        if (!check.ok) {
          blockers.push(...check.problems);
          result = 'BLOCKED';
          break;
        }
        const res = commit(dir, c.message, {
          files: c.files,
          sign: repo.signing.commitSign === 'true' ? true : null,
        });
        if (!res.ok) { blockers.push(`commit ${i + 1} failed: ${res.reason}`); result = 'BLOCKED'; break; }
        const unexpected = res.files.filter((f) => !c.files.includes(f));
        if (unexpected.length) {
          risks.push(`commit ${res.short} contains file(s) outside its plan entry: ${unexpected.slice(0, 5).join(', ')}`);
        }
        commits.push({ ...res, planned: c });
        lastHead = res.hash;
        log(`  committed ${res.short} ${res.subject}`, quiet);
      }
      if (commits.length && !result.startsWith('BLOCK')) result = 'COMMITTED';
    } else if ((mode === 'commit' || mode === 'push') && commitBlockers.length) {
      result = 'BLOCKED';
    }

    // ---------------------------------------------------------------- push
    let remoteVerify = null;
    const pushBlockers = blockers;
    const aheadToPush = repo.upstream ? (repo.ahead ?? 0) > 0
      : (sync ? (sync.exists ? (sync.ahead ?? 0) > 0 : true) : false);
    const hasSomethingToPush = Boolean(commits.length) || aheadToPush;
    if (mode === 'push' && hasSomethingToPush && gateResult.canPush && !pushBlockers.length && !flags.offline) {
      const head = commits.length ? commits[commits.length - 1].hash : repo.head;
      const res = push(dir, { remote: target.remote, branch: target.branch, setUpstream: !repo.upstream });
      pushResult = res;
      if (!res.ok) {
        blockers.push(`push rejected: ${res.reason}`);
        result = 'FAILED';
        nextActions.push('Inspect the remote state (`git fetch` + `git log`) and reconcile deliberately; this skill never force-pushes.');
      } else {
        remoteVerify = verifyRemote(dir, { remote: target.remote, branch: target.branch, expectedHash: head });
        pushResult.verify = remoteVerify;
        result = remoteVerify.verified ? 'PUSHED' : 'PARTIALLY PUSHED';
        if (!remoteVerify.verified) {
          blockers.push(`remote state not verified: ${remoteVerify.reason}`);
          nextActions.push('Re-run `verify` once the remote is reachable; do not assume the push landed.');
        } else {
          nextActions.push('Remote CI status is unknown: check the pipeline before treating this as released.');
        }
      }
    } else if (mode === 'push' && hasSomethingToPush && flags.offline) {
      risks.push('offline mode: pushed nothing; commits are local');
      result = 'COMMITTED';
    } else if (mode === 'push' && hasSomethingToPush && !gateResult.canPush) {
      if (!repo.remotes.length) {
        result = 'COMMITTED';
        risks.push('local-only repository: there is no remote, so nothing was pushed (a local repository is never published implicitly)');
      } else {
        result = 'PARTIALLY PUSHED';
        risks.push(`committed locally but not pushed: ${unverified.slice(0, 3).join('; ') || 'unverified blocking gate'}`);
      }
    }

    if (mode === 'review') result = blockers.length ? 'BLOCKED' : 'REVIEWED';
    if (mode === 'security') result = blockers.length ? 'BLOCKED' : 'REVIEWED';
    if (mode === 'release-check') result = 'REVIEWED';

    // ---------------------------------------------------------------- final state
    const after = status(dir);
    const remaining = {
      staged: after.filter((e) => e.staged).length,
      unstaged: after.filter((e) => e.unstaged).length,
      untracked: after.filter((e) => e.untracked).length,
      sample: after.slice(0, 20).map((e) => e.path),
    };
    if (remaining.unstaged + remaining.untracked > 0) {
      nextActions.push(`${remaining.unstaged + remaining.untracked} local change(s) remain unpublished (excluded, local-only or new work).`);
    }

    const release = mode === 'release-check' ? assessRelease(dir, { plan, scope, repo, commits }) : null;
    if (release) {
      risks.push(...release.risks);
      nextActions.push(...release.nextActions);
    }

    const finished = Date.now();
    const record = {
      schemaVersion: 1,
      runId, mode, repo: {
        name: repo.name, dir: repo.dir, branch: repo.branch, defaultBranch: repo.defaultBranch,
        head: repo.head, upstream: repo.upstream, ahead: repo.ahead, behind: repo.behind,
        remotes: repo.remotes, operations: repo.operations, stash: repo.stash,
        worktrees: repo.worktrees, hooks: repo.hooks, signing: repo.signing,
      },
      target: { remote: target.remote, branch: target.branch, url: redactUrl(target.url) },
      startedAt: new Date(started).toISOString(),
      finishedAt: new Date(finished).toISOString(),
      durationMs: finished - started,
      initial,
      outgoing,
      security: {
        worktree: scanWorktree,
        history: scanHistory ? { ...scanHistory, findings: scanHistory.findings } : null,
        files: fileFindings,
      },
      gates: gateResult.gates,
      verdict: gateResult.verdict,
      blockers, unverified,
      scope: {
        publishable: scope.publishable.map((e) => ({ file: e.path, type: e.type })),
        excluded: scope.excluded.map((e) => ({ file: e.path, why: e.why })),
        localOnly: scope.localOnly.map((e) => ({ file: e.path, why: e.why })),
        blocked: scope.blocked.map((e) => ({ file: e.path, why: e.why })),
      },
      plan: { commits: plan.commits, quality: plan.quality, notes: plan.notes },
      commits: commits.map((c) => ({ hash: c.hash, short: c.short, subject: c.subject, files: c.files })),
      push: pushResult,
      remaining,
      council: null,
      risks, nextActions,
      release,
      result,
    };
    record.reportPath = null;
    return record;
  } finally {
    lock.release();
  }
}

/** Deterministic release assessment: SemVer hint from the diff and commit types. */
function assessRelease(dir, { plan, scope, repo, commits }) {
  const types = new Set([...plan.commits.map((c) => c.type), ...commits.map((c) => String(c.subject).split('(')[0].split(':')[0])]);
  const breaking = plan.commits.some((c) => /!/.test(c.message ?? '') || /BREAKING CHANGE/.test(c.message ?? ''));
  const files = scope.publishable.map((e) => e.path);
  const apiTouched = files.some((f) => /(^|\/)(api|public|sdk|contracts?|schema)\//i.test(f))
    || files.some((f) => /\.(d\.ts|graphql|proto|openapi\.ya?ml)$/i.test(f));
  const migration = files.some((f) => /(^|\/)(migrations?|alembic|db\/migrate)\//i.test(f));
  const changelog = files.find((f) => /^(CHANGELOG|CHANGES|HISTORY)\.md$/i.test(f)) ?? null;
  const hint = breaking ? 'MAJOR' : types.has('feat') || apiTouched || migration ? 'MINOR' : 'PATCH';
  const risks = [];
  const nextActions = [];
  if (migration) { risks.push('Database migration in the change set: verify forward and rollback paths before releasing.'); }
  if (!changelog && hint !== 'PATCH') nextActions.push('No CHANGELOG entry in the change set — add one if the project keeps a changelog.');
  nextActions.push(`Suggested increment: ${hint}. Version bump, tag, package publish and GitHub release are NOT performed by this skill.`);
  if (breaking) risks.push('A breaking change is claimed (BREAKING CHANGE / !): confirm the major bump is intended and documented.');
  return { hint, breaking, apiTouched, migration, changelogTouched: changelog, risks, nextActions, commitTypes: [...types] };
}

// ---------------------------------------------------------------------- commands

function cmdReview(argv, modeOverride = 'review') {
  const args = parseArgs(argv);
  const mode = modeOverride;
  if (mode === 'commit' || mode === 'push') requireInvocation(args.flags, mode);
  const dir = projectPath(args.flags);
  const record = runPipeline(dir, mode, args.flags);
  return finish(record, dir, args.flags);
}

function finish(record, dir, flags) {
  if (record.skipped) {
    const msg = `skipped: ${record.reason}`;
    if (flags.json) process.stdout.write(`${JSON.stringify({ result: 'SKIPPED', reason: record.reason }, null, 2)}\n`);
    else process.stdout.write(`${msg}\n`);
    return 4;
  }
  const md = renderMarkdown(record);
  const target = H.saveRun(dir, record, md);
  record.reportPath = join(target, 'report.md');
  if (flags.out) {
    const outDir = resolve(flags.out);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, `publication-${record.runId}.md`), md, 'utf8');
    writeFileSync(join(outDir, `publication-${record.runId}.json`), JSON.stringify(record, null, 2), 'utf8');
  }
  if (flags.json) {
    process.stdout.write(`${JSON.stringify({
      runId: record.runId, mode: record.mode, result: record.result,
      branch: record.repo.branch, target: record.target,
      commits: record.commits.map((c) => ({ short: c.short, subject: c.subject })),
      pushed: Boolean(record.push?.ok), verified: Boolean(record.push?.verify?.verified),
      blockers: record.blockers, unverified: record.unverified,
      plan: record.plan.commits.map((c) => ({ type: c.type, scope: c.scope, files: c.files.length, message: c.message })),
      report: record.reportPath,
    }, null, 2)}\n`);
  } else if (!flags.quiet) {
    process.stdout.write(`\n  result: ${record.result}\n`);
    if (record.commits.length) process.stdout.write(`  commits: ${record.commits.map((c) => c.short).join(', ')}\n`);
    if (record.push) process.stdout.write(`  push: ${record.push.ok ? 'accepted' : 'rejected'} · remote verified: ${record.push.verify?.verified ? 'yes' : 'no'}\n`);
    if (record.blockers.length) process.stdout.write(`  blockers:\n${record.blockers.map((b) => `    - ${b}`).join('\n')}\n`);
    process.stdout.write(`  report: ${record.reportPath}\n`);
  }
  if (record.result === 'PUSHED' || record.result === 'COMMITTED' || record.result === 'REVIEWED') return 0;
  if (record.result === 'PARTIALLY PUSHED') return 5;
  if (record.result === 'BLOCKED') return 1;
  return 1;
}

function cmdSecurity(argv) {
  const args = parseArgs(argv);
  const dir = projectPath(args.flags);
  const record = runPipeline(dir, 'security', args.flags);
  return finish(record, dir, args.flags);
}

function cmdPlan(argv) {
  const args = parseArgs(argv);
  const dir = projectPath(args.flags);
  const record = runPipeline(dir, 'review', { ...args.flags, quiet: true });
  const planFile = resolve(args.flags.out ?? join(H.repoDir(dir), `plan-${record.runId}.json`));
  writeJson(planFile, {
    runId: record.runId,
    repo: record.repo.name,
    branch: record.repo.branch,
    instructions: 'Refine `message` per commit (Conventional Commits, specific summary), keep `files` unchanged, then apply with --plan.',
    commits: record.plan.commits,
  });
  process.stdout.write(`${planFile}\n`);
  return 0;
}

function cmdVerify(argv) {
  const args = parseArgs(argv);
  const dir = projectPath(args.flags);
  const repo = discover(dir);
  const target = pickTarget(repo, args.flags);
  if (!target.remote) {
    process.stderr.write('no remote configured — nothing to verify\n');
    return 1;
  }
  const remote = remoteHead(dir, target.remote, target.branch);
  const same = remote.verified && remote.sha === repo.head;
  const out = {
    repo: repo.name, branch: target.branch, remote: target.remote,
    localHead: repo.head, remoteSha: remote.sha ?? null,
    verified: remote.verified, published: Boolean(same),
    reason: remote.verified ? (same ? '' : 'local HEAD is not on the remote') : remote.reason,
  };
  if (args.flags.json) process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
  else process.stdout.write(`${out.published ? 'published' : 'not published'}: ${out.reason || 'remote holds the local HEAD'}\n`);
  return out.published ? 0 : 1;
}

function cmdHistory(argv) {
  const args = parseArgs(argv);
  const dir = projectPath(args.flags);
  const rows = H.history(dir, 20);
  if (args.flags.json) { process.stdout.write(`${JSON.stringify(rows, null, 2)}\n`); return 0; }
  if (!rows.length) { process.stdout.write('no publication runs recorded for this repository yet\n'); return 0; }
  process.stdout.write('runId           mode     result           branch                 commits pushed verified\n');
  for (const r of rows) {
    process.stdout.write(`${r.runId.padEnd(15)} ${String(r.mode).padEnd(8)} ${String(r.result).padEnd(16)} ${String(r.branch ?? '').padEnd(22)} ${String(r.commits).padEnd(7)} ${String(r.pushed).padEnd(6)} ${r.verified}\n`);
  }
  return 0;
}

function registry() {
  const reg = readJson(join(AGENTS_HOME, 'projects.json'), null);
  return (reg?.projects ?? []).filter((p) => p.enabled !== false);
}

function cmdAllProjects(argv) {
  const args = parseArgs(argv);
  const sub = args._[1] ?? 'review';
  if (['commit', 'push'].includes(sub)) requireInvocation(args.flags, `all-projects ${sub}`);
  const projects = registry();
  if (!projects.length) throw new GpcError('project registry is empty — add entries with engineering-health-audit `projects add`', 2);
  const centralHome = resolve(AGENTS_HOME, '..', '.agents');
  const seen = new Set();
  const runs = [];
  for (const p of projects) {
    const path = resolve(p.path);
    const root = repoRoot(path);
    if (!root) { runs.push({ project: p.name, result: 'SKIPPED', blockers: ['not a git repository'] }); continue; }
    if (seen.has(root.toLowerCase())) continue;
    seen.add(root.toLowerCase());
    if (root.toLowerCase() === centralHome.toLowerCase()) {
      runs.push({ project: p.name, result: 'SKIPPED', blockers: ['central agent configuration is never published by this skill'] });
      continue;
    }
    const repo = discover(root);
    if (!repo.remotes.length) {
      runs.push({ project: p.name, repo: { name: repo.name, branch: repo.branch }, result: 'SKIPPED', blockers: ['local-only repository (no remote)'] });
      continue;
    }
    if (repo.worktrees.length > 1 && repo.worktrees.filter((w) => resolve(w.path) === root).length === 0) {
      runs.push({ project: p.name, repo: { name: repo.name, branch: repo.branch }, result: 'SKIPPED', blockers: ['path is a linked worktree, not the primary checkout'] });
      continue;
    }
    log(`\n=== ${p.name} (${root})`, args.flags.quiet);
    try {
      const record = runPipeline(root, sub === 'push' ? 'push' : sub === 'commit' ? 'commit' : 'review', { ...args.flags, quiet: true });
      if (record.skipped) { runs.push({ project: p.name, repo: { name: repo.name, branch: repo.branch }, result: 'SKIPPED', blockers: [record.reason] }); continue; }
      const md = renderMarkdown(record);
      H.saveRun(root, record, md);
      runs.push(record);
      log(`  ${record.result}${record.commits.length ? ` · ${record.commits.length} commit(s)` : ''}${record.blockers.length ? ` · ${record.blockers[0]}` : ''}`, args.flags.quiet);
    } catch (error) {
      runs.push({ project: p.name, repo: { name: repo.name, branch: repo.branch }, result: 'FAILED', blockers: [String(error.message ?? error)], error: String(error.message ?? error) });
      log(`  failed: ${error.message}`, args.flags.quiet);
    }
  }
  const portfolio = renderPortfolio(runs);
  const dir = join(AGENTS_HOME, 'publications', '_portfolio');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `portfolio-${nowId()}.md`);
  writeFileSync(file, portfolio, 'utf8');
  writeFileSync(file.replace(/\.md$/, '.json'), JSON.stringify(runs.map((r) => ({
    project: r.repo?.name ?? r.project, branch: r.repo?.branch, result: r.result,
    commits: r.commits?.length ?? 0, pushed: Boolean(r.push?.ok), blockers: r.blockers ?? [],
  })), null, 2), 'utf8');
  if (args.flags.json) process.stdout.write(`${JSON.stringify({ portfolio: file, runs: runs.map((r) => ({ project: r.repo?.name ?? r.project, result: r.result })) }, null, 2)}\n`);
  else process.stdout.write(`\nportfolio report: ${file}\n`);
  const failed = runs.filter((r) => r.result === 'BLOCKED' || r.result === 'FAILED');
  return failed.length ? 1 : 0;
}

function cmdDoctor() {
  process.stdout.write('git-publish-council — integrations\n\n');
  for (const [name, id] of [['git', 'git'], ['gitleaks', 'gitleaks'], ['trufflehog', 'trufflehog (optional)']]) {
    const p = findTool(name);
    process.stdout.write(`${p ? 'ok      ' : 'missing '} ${id}${p ? `  ${p}` : ''}\n`);
  }
  const eha = join(AGENTS_HOME, 'skills', 'engineering-health-audit', 'scripts', 'eha.mjs');
  process.stdout.write(`${require_exists(eha) ? 'ok      ' : 'missing '} engineering-health-audit engine (quality + secret gates)\n`);
  const skill = join(AGENTS_HOME, 'skills', 'git-publish-council', 'SKILL.md');
  process.stdout.write(`${require_exists(skill) ? 'ok      ' : 'missing '} canonical skill\n`);
  const reg = registry();
  process.stdout.write(`registry: ${reg.length} project(s) — ${join(AGENTS_HOME, 'projects.json')}\n`);
  process.stdout.write(`history:  ${join(AGENTS_HOME, 'publications')}\n`);
  return 0;
}

function require_exists(p) { try { readFileSync(p); return true; } catch { return false; } }

function cmdGuard() {
  process.stdout.write('git-publish-council — invocation policy\n\n');
  process.stdout.write('  activation: manual only. Never on session start, after ordinary edits,\n');
  process.stdout.write('              from background sync, or by delegation from another skill.\n');
  process.stdout.write('  enforced:   commit, push, all-projects commit|push, release-check need --invoked\n');
  process.stdout.write('              (or GPC_INVOKED=1). review / security / plan / verify / history are read-only.\n');
  process.stdout.write(`  token in this shell: ${process.env.GPC_INVOKED === '1' ? 'yes' : 'no'}\n`);
  process.stdout.write('  never:      force-push, history rewrite, tag/release creation, remote addition,\n');
  process.stdout.write('              visibility change, hook bypass, protected-branch override.\n');
  return 0;
}

async function main() {
  const argv = process.argv.slice(2);
  const first = argv[0];
  const cmd = first && !first.startsWith('--') ? first : 'push';
  const rest = first && !first.startsWith('--') ? argv.slice(1) : argv;
  try {
    switch (cmd) {
      case 'review': return cmdReview(rest, 'review');
      case 'commit': return cmdReview(rest, 'commit');
      case 'push': return cmdReview(rest, 'push');
      case 'security': return cmdSecurity(rest);
      case 'plan': return cmdPlan(rest);
      case 'verify': return cmdVerify(rest);
      case 'history': return cmdHistory(rest);
      case 'release-check': return cmdReview(rest, 'release-check');
      case 'all-projects': return cmdAllProjects(['all-projects', ...rest]);
      case 'doctor': return cmdDoctor();
      case 'guard': return cmdGuard();
      case 'help': case '--help': case '-h': process.stdout.write(HELP); return 0;
      case 'version': process.stdout.write('git-publish-council 1.0.0\n'); return 0;
      default:
        if (MODES.includes(cmd)) return cmdReview(rest, cmd);
        process.stderr.write(`unknown mode: ${cmd}\n\n${HELP}`);
        return 2;
    }
  } catch (error) {
    const code = error instanceof GpcError ? error.code : 4;
    process.stderr.write(`git-publish-council: ${redact(error.message)}\n`);
    return code;
  }
}

main().then((code) => { process.exitCode = code; }).catch((error) => {
  process.stderr.write(`git-publish-council: fatal ${redact(String(error?.stack ?? error))}\n`);
  process.exitCode = 4;
});
