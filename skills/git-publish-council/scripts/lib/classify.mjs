// Change classification, commit planning and message validation.
// Deterministic: no model needed for the mechanics; the model supplies meaning.
import { extname } from 'node:path';

export const TYPES = ['feat', 'fix', 'refactor', 'perf', 'test', 'docs', 'build', 'ci', 'chore', 'style', 'revert'];
const TYPE_ORDER = Object.fromEntries(TYPES.map((t, i) => [t, i]));

/** Files that must never be published. Blocking, not advisory. */
export const BLOCKED_PATTERNS = [
  { re: /(^|\/)\.env(\.|$)/i, why: 'environment file, commonly holds live credentials' },
  { re: /(^|\/)\.env\.[^/]+$/i, why: 'environment file' },
  { re: /\.(pem|key|pfx|p12|jks|keystore)$/i, why: 'key material' },
  { re: /(^|\/)id_(rsa|dsa|ecdsa|ed25519)(\.pub)?$/i, why: 'SSH key' },
  { re: /(^|\/)\.(npmrc|netrc|pypirc|htpasswd)$/i, why: 'registry/auth config that usually carries a token' },
  { re: /(^|\/)(credentials|secrets?|service[-_]?account)(\.[^/]*)?\.json$/i, why: 'credential file' },
  { re: /(^|\/)(\.git-credentials|\.boto|\.aws\/credentials)$/i, why: 'cloud credential store' },
  { re: /(^|\/)auth\.json$/i, why: 'auth state file' },
];

/** Files that should stay local: build output, caches, editor noise, agent state. */
export const EXCLUDED_PATTERNS = [
  { re: /(^|\/)(node_modules|bower_components)\//, why: 'installed dependencies' },
  { re: /(^|\/)(dist|build|out|coverage|\.next|\.nuxt|\.turbo|\.parcel-cache|\.svelte-kit)\//, why: 'build or test output' },
  { re: /(^|\/)(target|bin|obj)\//, why: 'compiled output' },
  { re: /(^|\/)(__pycache__|\.pytest_cache|\.mypy_cache|\.ruff_cache|\.venv|venv)\//, why: 'python caches / virtualenv' },
  { re: /\.(log|tmp|temp|bak|orig|rej|swp|sqlite|sqlite3|db-journal)$/i, why: 'transient file' },
  { re: /(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini)$/i, why: 'OS metadata' },
  { re: /(^|\/)\.idea\//, why: 'editor state' },
  { re: /(^|\/)\.vscode\/(settings|launch|tasks|extensions)\.json$/, why: 'editor state (keep it out unless the project tracks it deliberately)' },
  { re: /(^|\/)(gpc|eha)\.(lock|tmp)$/, why: 'tool lock file' },
];

/** Local-only by default: whoever owns the repo may still track these deliberately. */
export const LOCAL_ONLY_PATTERNS = [
  { re: /(^|\/)\.agents\//, why: 'central agent configuration (belongs in ~/.agents, not in a project)' },
  { re: /(^|\/)\.vibe\//, why: 'harness state' },
  { re: /(^|\/)\.claude\/(skills|commands|settings)/, why: 'harness configuration' },
  { re: /(^|\/)\.omp\//, why: 'harness configuration' },
];

const TEST_RE = /(^|\/)(tests?|__tests__|spec|e2e)\//i;
const DOC_RE = /(^|\/)(docs?|documentation)\//i;
const CI_RE = /(^|\/)(\.github\/workflows|\.gitlab-ci|\.circleci|azure-pipelines|Jenkinsfile)/i;
const BUILD_RE = /(^|\/)(package\.json|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|Cargo\.lock|poetry\.lock|go\.sum|pyproject\.toml|tsconfig[^/]*\.json|Dockerfile|docker-compose[^/]*\.ya?ml|Makefile|\.nvmrc|\.tool-versions|vite\.config|webpack\.config|rollup\.config|esbuild\.config)/i;
const DOC_EXT = new Set(['.md', '.mdx', '.rst', '.adoc', '.txt']);
const BINARY_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.pdf', '.zip', '.gz', '.tgz', '.woff', '.woff2', '.ttf', '.otf', '.mp4', '.mp3', '.wasm', '.exe', '.dll', '.so', '.dylib', '.class', '.jar']);

export function scopeOf(path) {
  const parts = String(path).split('/');
  if (parts.length === 1) return 'repo';
  return parts[0].replace(/^\./, '') || 'repo';
}

/** Heuristic type. Provisional: the model refines it when the diff tells a story. */
export function classifyFile(entry) {
  const p = entry.path;
  for (const r of BLOCKED_PATTERNS) if (r.re.test(p)) return { ...entry, kind: 'blocked', why: r.why };
  for (const r of EXCLUDED_PATTERNS) if (r.re.test(p)) return { ...entry, kind: 'excluded', why: r.why };
  for (const r of LOCAL_ONLY_PATTERNS) if (r.re.test(p)) return { ...entry, kind: 'local-only', why: r.why };
  if (TEST_RE.test(p)) return { ...entry, kind: 'publishable', type: 'test' };
  if (CI_RE.test(p)) return { ...entry, kind: 'publishable', type: 'ci' };
  if (BUILD_RE.test(p)) return { ...entry, kind: 'publishable', type: 'build' };
  if (DOC_RE.test(p) || DOC_EXT.has(extname(p).toLowerCase())) return { ...entry, kind: 'publishable', type: 'docs' };
  if (entry.untracked || entry.index === 'added') return { ...entry, kind: 'publishable', type: 'feat' };
  if (entry.index === 'deleted' || entry.worktree === 'deleted') return { ...entry, kind: 'publishable', type: 'chore' };
  if (BINARY_EXT.has(extname(p).toLowerCase())) return { ...entry, kind: 'publishable', type: 'chore' };
  return { ...entry, kind: 'publishable', type: 'fix' };
}

/**
 * Group publishable files into atomic commits: one type+scope per commit, with a
 * cap on files per commit so a sweeping change does not become unreviewable.
 */
export function planCommits(entries, { maxFilesPerCommit = 40, singleCommit = false } = {}) {
  const publishable = entries.filter((e) => e.kind === 'publishable');
  if (singleCommit) {
    return [{
      type: 'chore', scope: 'repo', files: publishable.map((e) => e.path),
      rationale: 'single-commit mode: one commit for all publishable changes',
    }];
  }
  const groups = new Map();
  for (const e of publishable) {
    const scope = scopeOf(e.path);
    const key = `${e.type}:${scope}`;
    if (!groups.has(key)) groups.set(key, { type: e.type, scope, files: [] });
    groups.get(key).files.push(e.path);
  }
  const plan = [...groups.values()].sort((a, b) => (TYPE_ORDER[a.type] ?? 9) - (TYPE_ORDER[b.type] ?? 9) || a.scope.localeCompare(b.scope));
  const out = [];
  for (const g of plan) {
    for (let i = 0; i < g.files.length; i += maxFilesPerCommit) {
      const chunk = g.files.slice(i, i + maxFilesPerCommit);
      out.push({
        type: g.type, scope: g.scope, files: chunk,
        rationale: chunk.length === 1
          ? `single file change in ${g.scope}`
          : `${chunk.length} ${g.type} change(s) in ${g.scope}`,
      });
    }
  }
  return out;
}

/** Deterministic fallback message. Deliberately plain; the model should do better. */
export function defaultMessage(group) {
  const n = group.files.length;
  const stem = group.files.length === 1
    ? group.files[0].split('/').pop()
    : `${n} files`;
  const verb = group.type === 'test' ? 'cover' : group.type === 'docs' ? 'document' : 'change';
  return `${group.type}(${group.scope}): ${verb} ${stem}`;
}

export const CONVENTIONAL_RE = /^(feat|fix|refactor|perf|test|docs|build|ci|chore|style|revert)(\([a-z0-9][a-z0-9._/-]{0,40}\))?!?: (?=\S)(.{3,70})$/;

const BANNED_SUMMARIES = new Set([
  'update', 'updates', 'updated', 'change', 'changes', 'changed', 'misc', 'stuff', 'wip',
  'fix', 'fixes', 'fixed', 'improvements', 'improvement', 'ai improvements', 'various',
  'minor', 'tweaks', 'tweak', 'cleanup', 'clean up', 'refactor', 'more work', 'progress',
]);
const BANNED_PHRASES = [/^update (files?|code|stuff|things)$/i, /^changes? to ./i, /^wip\b/i, /\bai[ -]?(generated|improvements?)\b/i];

/** Validate one proposed message against Conventional Commits and anti-noise rules. */
export function validateMessage(message, { files = [] } = {}) {
  const errors = [];
  const subject = String(message ?? '').split('\n')[0].trim();
  if (!subject) return { ok: false, errors: ['empty commit message'] };
  if (!CONVENTIONAL_RE.test(subject)) {
    errors.push('not a Conventional Commit: expected "type(scope): summary" with type in '
      + `${TYPES.join('|')} and a summary of 3–70 characters`);
  }
  const summary = subject.replace(/^[a-z]+(\([^)]*\))?!?:\s*/i, '');
  if (BANNED_SUMMARIES.has(summary.toLowerCase().replace(/\.$/, ''))) {
    errors.push(`summary is too generic ("${summary}") — say what actually changed`);
  }
  for (const re of BANNED_PHRASES) if (re.test(summary)) errors.push(`summary matches a banned pattern (${re})`);
  if (files.length > 1 && summary.split(/\s+/).length < 3) {
    errors.push('a multi-file commit needs a summary of at least three words');
  }
  if (subject.length > 72) errors.push(`subject is ${subject.length} characters (max 72)`);
  if (/\b(secret|password|token|api[_-]?key)\b\s*[:=]/i.test(message)) errors.push('message looks like it contains a credential');
  if (message.length > 4000) errors.push('message is too long');
  return { ok: errors.length === 0, errors, subject };
}

/** Does a plan still match the working tree? Guards against concurrent edits. */
export function planMatches(plan, entries) {
  const publishable = new Set(entries.filter((e) => e.kind === 'publishable').map((e) => e.path));
  const planned = new Set(plan.commits.flatMap((c) => c.files));
  const missing = [...planned].filter((f) => !publishable.has(f));
  const unplanned = [...publishable].filter((f) => !planned.has(f));
  return { ok: missing.length === 0 && unplanned.length === 0, missing, unplanned };
}
