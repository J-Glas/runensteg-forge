// Publication history: bounded local record, no secrets, no conversation text.
import { join } from 'node:path';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { PUBLICATIONS, sha, readJson, writeJson, writeText, isDir } from './git.mjs';

export function slugFor(dir) {
  const base = String(dir).replace(/[\\/]+$/, '').split(/[\\/]/).pop() || 'repo';
  return `${base.toLowerCase().replace(/[^a-z0-9._-]+/g, '-')}-${sha(dir, 6)}`;
}

export function repoDir(dir) { return join(PUBLICATIONS, slugFor(dir)); }
export function runsDir(dir) { return join(repoDir(dir), 'runs'); }

export function listRuns(dir) {
  const base = runsDir(dir);
  if (!isDir(base)) return [];
  return readdirSync(base).filter((n) => isDir(join(base, n))).sort();
}

export function saveRun(dir, run, markdown) {
  const target = join(runsDir(dir), run.runId);
  writeJson(join(target, 'run.json'), sanitize(run));
  writeText(join(target, 'report.md'), markdown);
  prune(dir, 40);
  return target;
}

export function loadRun(dir, runId) {
  return readJson(join(runsDir(dir), runId, 'run.json'), null);
}

export function latestRun(dir) {
  const runs = listRuns(dir);
  return runs.length ? loadRun(dir, runs[runs.length - 1]) : null;
}

export function history(dir, limit = 20) {
  return listRuns(dir).slice(-limit).map((id) => {
    const r = loadRun(dir, id);
    if (!r) return null;
    return {
      runId: r.runId, mode: r.mode, result: r.result, branch: r.repo?.branch,
      commits: r.commits?.length ?? 0,
      pushed: Boolean(r.push?.ok), verified: Boolean(r.push?.verify?.verified),
      finishedAt: r.finishedAt, blockers: (r.blockers ?? []).length,
    };
  }).filter(Boolean);
}

function prune(dir, keep) {
  const runs = listRuns(dir);
  if (runs.length <= keep) return;
  for (const id of runs.slice(0, runs.length - keep)) {
    rmSync(join(runsDir(dir), id), { recursive: true, force: true });
  }
}

/** Belt and braces: the record is redacted again on the way to disk. */
function sanitize(run) {
  return JSON.parse(JSON.stringify(run, (k, v) => {
    if (typeof v === 'string' && /(sk-[A-Za-z0-9]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})/.test(v)) {
      return '«redacted-on-write»';
    }
    if (typeof v === 'string' && v.length > 20000) return `${v.slice(0, 20000)}…`;
    return v;
  }));
}

export { existsSync, PUBLICATIONS };
