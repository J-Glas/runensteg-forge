// Persistent, secret-free run history under ~/.agents/worktree-integration/<repo>/runs/<id>.
// Nothing here touches the repository; it only remembers what already happened.
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { GWI_HOME, readJson, writeJson } from './git.mjs';

const safe = (value) => String(value ?? '').replace(/[^A-Za-z0-9._-]+/g, '-').slice(0, 80);

export function runsDir(repoName) {
  return join(GWI_HOME, safe(repoName), 'runs');
}

export function saveRun(repoName, run) {
  const dir = join(runsDir(repoName), safe(run.id));
  mkdirSync(dir, { recursive: true });
  const record = { ...run, recordedAt: new Date().toISOString() };
  writeJson(join(dir, 'run.json'), record);
  return { dir, record };
}

export function listRuns(repoName) {
  const dir = runsDir(repoName);
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => readJson(join(dir, e.name, 'run.json'), null))
    .filter(Boolean)
    .sort((a, b) => String(b.id).localeCompare(String(a.id)));
}

export function latestRun(repoName, { mode = null } = {}) {
  return listRuns(repoName).find((r) => (mode ? r.mode === mode : true)) ?? null;
}

/**
 * The most recent run whose gates passed and whose integration worktree was clean.
 * `promote` refuses to fast-forward the target without one of these.
 */
export function latestVerified(repoName, { target = null, branch = null } = {}) {
  return listRuns(repoName).find((run) => {
    if (run.result !== 'VERIFIED' && run.result !== 'INTEGRATED') return false;
    if (target && run.target !== target) return false;
    if (branch && run.integration?.branch !== branch) return false;
    return Boolean(run.integration?.branch);
  }) ?? null;
}

export function historySummary(repoName, limit = 10) {
  return listRuns(repoName).slice(0, limit).map((run) => ({
    id: run.id,
    mode: run.mode,
    result: run.result,
    target: run.target,
    integration: run.integration?.branch ?? null,
    merged: Array.isArray(run.merged) ? run.merged.length : 0,
    gateFailures: (run.gates ?? []).filter((g) => g.status === 'FAIL').length,
    recordedAt: run.recordedAt,
  }));
}
