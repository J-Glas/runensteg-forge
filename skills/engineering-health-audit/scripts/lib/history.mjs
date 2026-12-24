// Audit history: runs, comparison, content-hash cache, project registry.
import { join } from 'node:path';
import { existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { AUDITS, AGENTS_HOME, sha, readJson, writeJson, ensureDir, isDir, run } from './util.mjs';

export const REGISTRY_FILE = join(AGENTS_HOME, 'projects.json');

export function registry() {
  return readJson(REGISTRY_FILE, null) ?? { projects: [], note: 'no registry yet — add projects with: eha.mjs projects add <path>' };
}

export function saveRegistry(data) {
  writeJson(REGISTRY_FILE, { version: 1, updatedAt: new Date().toISOString(), ...data });
}

/** Readable but collision-free: <basename>-<hash of the absolute path>. */
export function auditSlug(dir) {
  const base = dir.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || 'project';
  return `${base.toLowerCase().replace(/[^a-z0-9._-]+/g, '-')}-${sha(dir, 6)}`;
}

export function projectDir(dir) { return join(AUDITS, auditSlug(dir)); }
export function runsDir(dir) { return join(projectDir(dir), 'runs'); }

export function listRuns(dir) {
  const base = runsDir(dir);
  if (!isDir(base)) return [];
  return readdirSync(base).filter((n) => isDir(join(base, n))).sort();
}

export function latestRunBefore(dir, runId) {
  const runs = listRuns(dir).filter((r) => r < runId);
  if (!runs.length) return null;
  return readJson(join(runsDir(dir), runs[runs.length - 1], 'run.json'), null);
}

export function latestRun(dir) {
  const runs = listRuns(dir);
  return runs.length ? readJson(join(runsDir(dir), runs[runs.length - 1], 'run.json'), null) : null;
}

export function loadRun(dir, runId) { return readJson(join(runsDir(dir), runId, 'run.json'), null); }

export function saveRun(dir, run) {
  const target = ensureDir(join(runsDir(dir), run.runId));
  writeJson(join(target, 'run.json'), run);
  return target;
}

export function saveText(dir, runId, name, text) {
  const target = ensureDir(join(runsDir(dir), runId));
  const p = join(target, name);
  writeFileSync(p, text, 'utf8');
  return p;
}

/** Content hash over the analysed files (git blob hashes when available). */
export function treeHash(dir, files) {
  const parts = files.slice(0, 8000).map((f) => {
    const r = run('git', ['hash-object', '--', f], { cwd: dir, timeout: 20000 });
    return `${f}:${r.status === 0 ? r.stdout.trim() : 'x'}`;
  });
  return sha(parts.join('|'), 16);
}

export function readCache(dir) { return readJson(join(projectDir(dir), 'cache.json'), null); }
export function writeCache(dir, cache) { writeJson(join(projectDir(dir), 'cache.json'), cache); }

/** Files changed since a git ref, plus uncommitted and untracked ones. */
export function changedFiles(dir, since) {
  const out = new Set();
  const add = (args) => {
    const r = run('git', args, { cwd: dir, timeout: 30000 });
    if (r.status !== 0) return false;
    for (const line of r.stdout.split(/\r?\n/)) {
      const f = line.trim();
      if (f) out.add(f.replace(/\\/g, '/'));
    }
    return true;
  };
  const ok = add(['diff', '--name-only', `${since}...HEAD`]) || add(['diff', '--name-only', since]);
  add(['diff', '--name-only']);
  add(['diff', '--name-only', '--cached']);
  add(['ls-files', '--others', '--exclude-standard']);
  return { files: [...out], ok };
}

export function trend(dir, limit = 10) {
  return listRuns(dir).slice(-limit).map((id) => {
    const r = readJson(join(runsDir(dir), id, 'run.json'), null);
    if (!r) return null;
    return {
      runId: r.runId, mode: r.mode, finishedAt: r.finishedAt,
      score: r.overall?.score ?? null,
      critical: r.summary?.bySeverity?.critical ?? 0,
      high: r.summary?.bySeverity?.high ?? 0,
      open: r.summary?.open ?? 0,
      releaseReady: (r.gates ?? []).find((g) => g.id === 'release-ready')?.status ?? 'NOT VERIFIED',
    };
  }).filter(Boolean);
}

/** Bound history growth: keep the newest N runs. */
export function pruneRuns(dir, keep = 30) {
  const runs = listRuns(dir);
  if (runs.length <= keep) return 0;
  const doomed = runs.slice(0, runs.length - keep);
  for (const id of doomed) rmSync(join(runsDir(dir), id), { recursive: true, force: true });
  return doomed.length;
}

export { existsSync };
