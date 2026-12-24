// Deterministic helpers for the engineering-health-audit skill.
// No third-party dependencies. Node >= 20. Windows / macOS / Linux.
import { createHash } from 'node:crypto';
import {
  readFileSync, writeFileSync, mkdirSync, existsSync, statSync, readdirSync,
  renameSync, openSync, closeSync, unlinkSync, realpathSync,
} from 'node:fs';
import { join, relative, resolve, sep, isAbsolute } from 'node:path';
import { homedir, platform, tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

export const HOME = homedir();
export const IS_WIN = platform() === 'win32';
export const AGENTS_HOME = process.env.AGENTS_HOME || join(HOME, '.agents');
export const AUDITS = join(AGENTS_HOME, 'audits');
export const SKILL_ROOT = resolve(new URL('../..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
export const MAX_SCAN_BYTES = 1024 * 1024; // 1 MiB per file is enough for source
export const MAX_TEXT = 400;               // evidence excerpt cap

export class EhaError extends Error {
  constructor(message, code = 4) { super(message); this.code = code; this.name = 'EhaError'; }
}

export const sha = (s, len = 8) => createHash('sha256').update(String(s)).digest('hex').slice(0, len);

export function readJson(p, fallback = null) {
  try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return fallback; }
}

/** Atomic write: temp file in the same directory, then rename. */
export function writeJson(p, data) {
  writeText(p, JSON.stringify(data, null, 2) + '\n');
}

export function writeText(p, text) {
  mkdirSync(join(p, '..'), { recursive: true });
  const tmp = `${p}.tmp-${process.pid}-${Date.now()}`;
  writeFileSync(tmp, text, 'utf8');
  try { renameSync(tmp, p); } catch (e) {
    try { unlinkSync(tmp); } catch {}
    throw e;
  }
}

export function isDir(p) { try { return statSync(p).isDirectory(); } catch { return false; } }
export function isFile(p) { try { return statSync(p).isFile(); } catch { return false; } }

/** Path must stay inside root (guards against traversal from untrusted config). */
export function assertInside(root, p) {
  const r = realpathSync.native ? safeReal(root) : resolve(root);
  const t = resolve(p);
  const rel = relative(r, t);
  if (rel.startsWith('..') || isAbsolute(rel)) {
    throw new EhaError(`refusing path outside project: ${p}`, 4);
  }
  return t;
}

function safeReal(p) { try { return realpathSync.native(p); } catch { return resolve(p); } }

/** Redact secret-like values before anything is written to a report or stdout. */
const SECRET_PATTERNS = [
  /(sk-[A-Za-z0-9_-]{12,})/g,
  /(gh[pousr]_[A-Za-z0-9]{16,})/g,
  /(AKIA[0-9A-Z]{16})/g,
  /(AIza[0-9A-Za-z_-]{20,})/g,
  /(xox[baprs]-[A-Za-z0-9-]{10,})/g,
  /(eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,})/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]{0,4000}?-----END [A-Z ]*PRIVATE KEY-----/g,
];

export function redact(input) {
  let s = typeof input === 'string' ? input : JSON.stringify(input ?? '');
  for (const re of SECRET_PATTERNS) s = s.replace(re, (m) => `«redacted:${m.length}b:${sha(m, 6)}»`);
  // generic long high-entropy assignment: key = "...."
  s = s.replace(/((?:password|passwd|secret|token|api[_-]?key|apikey|auth)\s*[:=]\s*)(['"])([^'"\s]{8,})\2/gi,
    (_m, p1, q, v) => `${p1}${q}«redacted:${sha(v, 6)}»${q}`);
  return s;
}

export function clip(s, n = MAX_TEXT) {
  const t = String(s ?? '').replace(/\s+$/, '');
  return t.length > n ? `${t.slice(0, n)}…` : t;
}

/** Deterministic directory walk with hard bounds. Returns relative posix paths. */
export function walk(root, opts = {}) {
  const {
    ignore = [], maxFiles = 20000, maxDepth = 12, followLinks = false,
  } = opts;
  const out = [];
  const ignoreSet = new Set(ignore);
  const stack = [{ dir: root, depth: 0 }];
  while (stack.length) {
    const { dir, depth } = stack.pop();
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const e of entries) {
      const abs = join(dir, e.name);
      const rel = relative(root, abs).split(sep).join('/');
      if (ignoreSet.has(e.name) || ignoreSet.has(rel)) continue;
      let isDirectory = e.isDirectory();
      let isFileEntry = e.isFile();
      if (e.isSymbolicLink()) {
        if (!followLinks) continue;
        try { const st = statSync(abs); isDirectory = st.isDirectory(); isFileEntry = st.isFile(); } catch { continue; }
      }
      if (isDirectory) {
        if (depth + 1 > maxDepth) continue;
        stack.push({ dir: abs, depth: depth + 1 });
      } else if (isFileEntry) {
        out.push(rel);
        if (out.length >= maxFiles) return out.sort();
      }
    }
  }
  return out.sort();
}

export function readTextFile(abs) {
  try {
    const st = statSync(abs);
    if (!st.isFile() || st.size > MAX_SCAN_BYTES) return null;
    const buf = readFileSync(abs);
    if (buf.includes(0)) return null; // binary
    return buf.toString('utf8');
  } catch { return null; }
}

/**
 * Run a command with a timeout, never through a shell (no injection surface),
 * with a scrubbed environment: no inherited secrets beyond PATH/HOME.
 */
export function run(cmd, args = [], opts = {}) {
  const {
    cwd = process.cwd(), timeout = 120000, env = {},
  } = opts;
  const safeEnv = {
    PATH: process.env.PATH ?? '',
    HOME: HOME,
    USERPROFILE: process.env.USERPROFILE ?? HOME,
    SystemRoot: process.env.SystemRoot ?? '',
    windir: process.env.windir ?? '',
    TMPDIR: tmpdir(),
    TEMP: process.env.TEMP ?? tmpdir(),
    TMP: process.env.TMP ?? tmpdir(),
    LANG: 'C.UTF-8',
    LC_ALL: 'C.UTF-8',
    CI: '1',
    NO_COLOR: '1',
    ...env,
  };
  const started = Date.now();
  // Windows ships npm/pnpm/tsc as .cmd shims, which Node refuses to spawn without a
  // shell. Re-enter through cmd.exe with shell:false and strictly validated arguments,
  // so no character can be reinterpreted by the command interpreter.
  let spawnCmd = cmd;
  let spawnArgs = args;
  if (IS_WIN && /\.(cmd|bat)$/i.test(cmd)) {
    const unsafe = args.find((a) => !/^[\w./:=@%+-]+$/.test(String(a)));
    if (unsafe !== undefined) {
      throw new EhaError(`refusing to pass unsafe argument to a .cmd shim: ${JSON.stringify(unsafe).slice(0, 60)}`, 4);
    }
    spawnCmd = process.env.ComSpec || 'cmd.exe';
    spawnArgs = ['/d', '/s', '/c', cmd, ...args];
  }
  const res = spawnSync(spawnCmd, spawnArgs, {
    cwd, timeout, encoding: 'utf8', env: safeEnv, shell: false,
    maxBuffer: 64 * 1024 * 1024, windowsHide: true,
  });
  return {
    cmd, args,
    status: res.status,
    signal: res.signal ?? null,
    error: res.error ? String(res.error.message ?? res.error) : null,
    stdout: res.stdout ?? '',
    stderr: res.stderr ?? '',
    ms: Date.now() - started,
    timedOut: res.signal === 'SIGTERM' && Date.now() - started >= timeout - 50,
  };
}

export function which(bin) {
  const isWin = IS_WIN;
  const exts = isWin ? (process.env.PATHEXT || '.EXE;.CMD;.BAT').split(';') : [''];
  const dirs = (process.env.PATH || '').split(isWin ? ';' : ':').filter(Boolean);
  const names = isWin ? exts.map((e) => bin.toLowerCase().endsWith(e.toLowerCase()) ? bin : bin + e) : [bin];
  for (const d of dirs) {
    for (const n of names) {
      const p = join(d, n);
      try { if (statSync(p).isFile()) return p; } catch {}
    }
  }
  return null;
}

export function ensureDir(p) { mkdirSync(p, { recursive: true }); return p; }

export function slug(p) {
  return resolve(p).replace(/^[A-Za-z]:/, '').replace(/[\\/]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'root';
}

export function nowId() {
  const d = new Date();
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}-${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}`;
}

export function lockFile(p) {
  // Best-effort single-writer lock; stale after 30 min.
  ensureDir(join(p, '..'));
  try {
    const fd = openSync(p, 'wx');
    closeSync(fd);
    return () => { try { unlinkSync(p); } catch {} };
  } catch {
    try {
      const st = statSync(p);
      if (Date.now() - st.mtimeMs > 30 * 60 * 1000) { unlinkSync(p); return lockFile(p); }
    } catch {}
    return null;
  }
}

export const SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
export const bySeverity = (a, b) => (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9)
  || String(a.file ?? '').localeCompare(String(b.file ?? ''))
  || (a.line ?? 0) - (b.line ?? 0);

export function log(msg, quiet = false) { if (!quiet) process.stdout.write(`${msg}\n`); }
