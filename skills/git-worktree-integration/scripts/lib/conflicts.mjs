// Conflict detection: what git reports, plus the collisions git cannot see.
//
// Textual detection uses `git merge-tree --write-tree --name-only`, the real merge
// machinery: it writes only unreferenced tree objects, never a ref, an index or a file.
// The semantic detectors are deliberately conservative — every finding is `suspected`
// unless the collision is definitional (two identical route paths, two migration numbers,
// two versions of one dependency).
import { git, mergeBase } from './git.mjs';

const MAX_SCAN_BYTES = 512 * 1024;
const MAX_FILES = 400;

// ---------------------------------------------------------------- textual merge

/**
 * Would `a` and `b` merge without git-level conflicts?
 * Returns { clean, conflicted: [paths], detail }.
 */
export function textualMerge(root, a, b) {
  const r = git(['merge-tree', '--write-tree', '--name-only', a, b], { cwd: root, timeoutMs: 120_000 });
  if (!r.ok && r.status !== 1) {
    return { clean: null, conflicted: [], detail: `merge-tree failed: ${(r.stderr || r.error || '').trim().slice(0, 200)}` };
  }
  const lines = r.stdout.split(/\r?\n/);
  const tree = (lines.shift() ?? '').trim();
  if (r.status === 0) return { clean: true, conflicted: [], tree, detail: 'merges cleanly' };
  const conflicted = [];
  for (const line of lines) {
    const t = line.trim();
    if (!t) break; // blank line separates the path list from the messages
    conflicted.push(t);
  }
  const messages = lines.filter((l) => /^CONFLICT|^Auto-merging/.test(l)).slice(0, 20);
  return { clean: false, conflicted: [...new Set(conflicted)], tree, messages, detail: 'textual conflict' };
}

/** Every pair of branches that would conflict, from the target's point of view. */
export function textualMatrix(root, target, branches) {
  const rows = [];
  for (let i = 0; i < branches.length; i += 1) {
    for (let j = i + 1; j < branches.length; j += 1) {
      const a = branches[i];
      const b = branches[j];
      const result = textualMerge(root, a, b);
      rows.push({
        a,
        b,
        clean: result.clean,
        conflicted: result.conflicted,
        messages: result.messages ?? [],
        detail: result.detail,
      });
    }
  }
  return rows;
}

// ---------------------------------------------------------------- diff helpers

function changedFiles(root, from, to) {
  const r = git(['diff', '--name-status', '-z', '--find-renames', `${from}..${to}`], { cwd: root });
  if (!r.ok) return [];
  const parts = r.stdout.split('\0').filter((p) => p !== '');
  const out = [];
  for (let i = 0; i < parts.length; i += 1) {
    const status = parts[i];
    if (/^[RC]/.test(status)) {
      out.push({ status: status[0], from: parts[i + 1], path: parts[i + 2] });
      i += 2;
    } else {
      out.push({ status: status[0], path: parts[i + 1] });
      i += 1;
    }
  }
  return out.filter((f) => f.path);
}

/** Added/removed lines per file for one side of the merge. */
function sideDiff(root, base, branch, limitFiles = MAX_FILES) {
  const files = changedFiles(root, base, branch).slice(0, limitFiles);
  const out = [];
  for (const file of files) {
    const diff = git(['diff', '-U0', '--no-color', `${base}..${branch}`, '--', file.path], { cwd: root }).stdout;
    if (diff.length > MAX_SCAN_BYTES) continue;
    const added = [];
    const removed = [];
    let newLine = 0;
    for (const line of diff.split(/\r?\n/)) {
      const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)/.exec(line);
      if (hunk) { newLine = Number(hunk[1]); continue; }
      if (line.startsWith('+++') || line.startsWith('---')) continue;
      if (line.startsWith('+')) { added.push({ text: line.slice(1), line: newLine }); newLine += 1; }
      else if (line.startsWith('-')) { removed.push({ text: line.slice(1) }); }
    }
    out.push({ ...file, added, removed });
  }
  return out;
}

const isCode = (p) => /\.(ts|tsx|js|jsx|mjs|cjs|py|go|rs|java|kt|cs|rb|php)$/i.test(p);
const isManifest = (p) => /(^|\/)(package\.json|pyproject\.toml|Cargo\.toml|go\.mod|composer\.json|Gemfile)$/.test(p);
const isLock = (p) => /(^|\/)(pnpm-lock\.yaml|package-lock\.json|yarn\.lock|Cargo\.lock|poetry\.lock|go\.sum|composer\.lock)$/.test(p);

function signaturesAndUses(files, side) {
  const signatures = new Map(); // symbol -> { file, line, text }
  const uses = new Map(); // symbol -> [{ file, line, text }]
  for (const file of files) {
    if (!isCode(file.path)) continue;
    for (const change of (side === 'removed' ? file.removed : file.added)) {
      const text = change.text;
      const sig = /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function|class|const|interface|type|enum)\s+([A-Za-z_$][\w$]*)\s*(?:[(<:=])/.exec(text);
      if (sig) {
        const entry = { file: file.path, line: change.line ?? null, text: text.trim().slice(0, 160) };
        if (!signatures.has(sig[1])) signatures.set(sig[1], entry);
      }
      const use = /(?<![.\w$])([A-Za-z_$][\w$]*)\s*\(/.exec(text) ?? /(?<![.\w$])([A-Za-z_$][\w$]*)\./.exec(text);
      if (use) {
        const list = uses.get(use[1]) ?? [];
        list.push({ file: file.path, line: change.line ?? null, text: text.trim().slice(0, 160) });
        uses.set(use[1], list);
      }
    }
  }
  return { signatures, uses };
}

// ---------------------------------------------------------------- semantic detectors

const ROUTE = /(?:app|router|server)\.(get|post|put|patch|delete|head|options)\(\s*[`'"]([^`'"]+)[`'"]/;
const ENV_REF = /process\.env\.([A-Z][A-Z0-9_]{2,})|import\.meta\.env\.([A-Z][A-Z0-9_]{2,})/;
const CREATE_TABLE = /create\s+table\s+(?:if\s+not\s+exists\s+)?["'`]?([\w.]+)/i;
const MIGRATION_NAME = /(?:^|\/)(\d{3,})[-_][\w.-]+\.(?:sql|ts|js|py)$/i;
const DEP_LINE = /^\s*"([@\w./-]+)"\s*:\s*"([^"]+)"/;

function collect(root, base, branch) {
  const files = sideDiff(root, base, branch);
  const routes = new Map();
  const envKeys = new Map();
  const tables = new Map();
  const migrations = new Map();
  const deps = new Map();
  const removedFields = new Map();
  for (const file of files) {
    for (const add of file.added) {
      const r = ROUTE.exec(add.text);
      if (r) routes.set(`${r[1].toUpperCase()} ${r[2]}`, { file: file.path, line: add.line, text: add.text.trim().slice(0, 160) });
      const env = ENV_REF.exec(add.text);
      if (env) {
        const key = env[1] ?? env[2];
        if (!envKeys.has(key)) envKeys.set(key, { file: file.path, line: add.line, text: add.text.trim().slice(0, 160) });
      }
      const table = CREATE_TABLE.exec(add.text);
      if (table) tables.set(table[1].toLowerCase(), { file: file.path, line: add.line });
      const dep = DEP_LINE.exec(add.text);
      if (isManifest(file.path) && dep) deps.set(dep[1], { file: file.path, line: add.line, spec: dep[2] });
    }
    const mig = MIGRATION_NAME.exec(file.path);
    if (mig) migrations.set(mig[1], { file: file.path, status: file.status });
    for (const removed of file.removed) {
      const field = /^\s*(?:readonly\s+)?([A-Za-z_$][\w$]*)\??\s*:/.exec(removed.text);
      if (field && /\.(ts|tsx)$/.test(file.path)) removedFields.set(field[1], { file: file.path });
    }
  }
  return { files, routes, envKeys, tables, migrations, deps, removedFields };
}

function finding(kind, severity, confidence, payload) {
  return {
    kind,
    severity,
    confidence,
    branches: payload.branches,
    files: [...new Set(payload.files.filter(Boolean))],
    evidence: payload.evidence,
    remedy: payload.remedy,
  };
}

/**
 * Collisions that a textual merge accepts silently. Returns findings sorted by severity.
 */
export function semanticConflicts(root, target, branches) {
  const base = mergeBase(root, target, branches[0] ?? target) ?? target;
  const sides = branches.map((branch) => {
    const sideBase = mergeBase(root, branch, target) ?? base;
    return { branch, base: sideBase, ...collect(root, sideBase, branch) };
  });

  const findings = [];
  const pairs = [];
  for (let i = 0; i < sides.length; i += 1) {
    for (let j = i + 1; j < sides.length; j += 1) pairs.push([sides[i], sides[j]]);
  }

  for (const [a, b] of pairs) {
    const both = [a.branch, b.branch];
    const filesA = new Map(a.files.map((f) => [f.path, f]));
    const filesB = new Map(b.files.map((f) => [f.path, f]));

    // 1. Same file, changed lines close enough that the merge result is not obviously right.
    for (const [path, fa] of filesA) {
      const fb = filesB.get(path);
      if (!fb) continue;
      const linesA = fa.added.map((x) => x.line).filter((n) => n !== null && n !== undefined);
      const linesB = fb.added.map((x) => x.line).filter((n) => n !== null && n !== undefined);
      const close = linesA.some((la) => linesB.some((lb) => Math.abs(la - lb) <= 6));
      if (close) {
        findings.push(finding('co-edited-region', 'medium', 'suspected', {
          branches: both,
          files: [path],
          evidence: `${path}: both branches change lines within 6 lines of each other`,
          remedy: 'Read the merged file; the two edits may be semantically incompatible although git merges them.',
        }));
      }
    }

    // 2. One side renames/removes a symbol's signature, the other adds a call to it.
    const sigA = signaturesAndUses(a.files, 'removed');
    const sigB = signaturesAndUses(b.files, 'removed');
    const addA = signaturesAndUses(a.files, 'added');
    const addB = signaturesAndUses(b.files, 'added');
    for (const [left, right, leftName, rightName] of [
      [sigA, addB, a.branch, b.branch],
      [sigB, addA, b.branch, a.branch],
    ]) {
      for (const [symbol, signature] of left.signatures) {
        const uses = right.uses.get(symbol);
        if (!uses || uses.length === 0) continue;
        findings.push(finding('signature-vs-call', 'medium', 'suspected', {
          branches: [leftName, rightName],
          files: [signature.file, ...uses.map((u) => u.file)],
          evidence: `${leftName} changes the signature of ${symbol} (${signature.file}); ${rightName} adds ${uses.length} use(s) of it (${uses[0].file}${uses[0].line ? `:${uses[0].line}` : ''})`,
          remedy: 'Check the call sites against the new signature before integrating; a changed arity or return type is invisible to git.',
        }));
      }
    }

    // 3. Identical route added on both sides.
    for (const [route, where] of a.routes) {
      const other = b.routes.get(route);
      if (!other) continue;
      findings.push(finding('duplicate-route', 'high', 'confirmed', {
        branches: both,
        files: [where.file, other.file],
        evidence: `both branches register ${route} (${where.file}:${where.line ?? '?'} and ${other.file}:${other.line ?? '?'})`,
        remedy: 'Two handlers for one path cannot both apply; decide the owner before integrating.',
      }));
    }

    // 4. Same schema table created on both sides.
    for (const [table, where] of a.tables) {
      const other = b.tables.get(table);
      if (!other) continue;
      findings.push(finding('duplicate-table', 'high', 'confirmed', {
        branches: both,
        files: [where.file, other.file],
        evidence: `both branches create table ${table}`,
        remedy: 'Keep one definition; a duplicate CREATE TABLE fails at migration time or silently diverges.',
      }));
    }

    // 5. Same migration number, different file.
    for (const [num, where] of a.migrations) {
      const other = b.migrations.get(num);
      if (!other || other.file === where.file) continue;
      findings.push(finding('duplicate-migration-id', 'high', 'confirmed', {
        branches: both,
        files: [where.file, other.file],
        evidence: `migration number ${num} is used by two different files`,
        remedy: 'Renumber one migration; two migrations with one number apply in an undefined order.',
      }));
    }

    // 6. Same dependency at two different version specs.
    for (const [dep, where] of a.deps) {
      const other = b.deps.get(dep);
      if (!other || other.spec === where.spec) continue;
      findings.push(finding('dependency-version', 'high', 'confirmed', {
        branches: both,
        files: [where.file, other.file],
        evidence: `${dep} is ${where.spec} in ${a.branch} and ${other.spec} in ${b.branch}`,
        remedy: 'Pick one version before integrating; a textual merge of different lines leaves both requirements.',
      }));
    }

    // 7. Same environment key introduced on both sides.
    for (const [key, where] of a.envKeys) {
      const other = b.envKeys.get(key);
      if (!other) continue;
      findings.push(finding('duplicate-env-key', 'medium', 'suspected', {
        branches: both,
        files: [where.file, other.file],
        evidence: `${key} is read by both branches (${where.file} and ${other.file}); two meanings for one variable is a configuration trap`,
        remedy: 'Check whether both sides mean the same thing; rename one if not.',
      }));
    }

    // 8. One side removes a field the other starts using.
    for (const [field, where] of a.removedFields) {
      const usedByB = [...b.files].find(([, f]) => f.added.some((x) => new RegExp(`\\b${field}\\b`).test(x.text)));
      if (!usedByB) continue;
      findings.push(finding('schema-field-removed', 'high', 'suspected', {
        branches: both,
        files: [where.file, usedByB[0]],
        evidence: `${a.branch} removes field ${field} (${where.file}) while ${b.branch} adds uses of it (${usedByB[0]})`,
        remedy: 'The merged code will compile against a field that no longer exists, or read undefined at runtime.',
      }));
    }

    // 9. Manifest changed on one side, lockfile on the other: the merged tree is inconsistent.
    const manifestA = a.files.some((f) => isManifest(f.path));
    const lockA = a.files.some((f) => isLock(f.path));
    const manifestB = b.files.some((f) => isManifest(f.path));
    const lockB = b.files.some((f) => isLock(f.path));
    if ((manifestA && lockB && !lockA) || (manifestB && lockA && !lockB)) {
      const [manifestSide, lockSide] = manifestA && lockB && !lockA ? [a, b] : [b, a];
      findings.push(finding('manifest-lockfile-split', 'medium', 'confirmed', {
        branches: [manifestSide.branch, lockSide.branch],
        files: [manifestSide.files.find((f) => isManifest(f.path))?.path, lockSide.files.find((f) => isLock(f.path))?.path],
        evidence: `${manifestSide.branch} changes a manifest while ${lockSide.branch} changes only the lockfile`,
        remedy: 'Regenerate the lockfile after the merge; otherwise the installed tree matches neither branch.',
      }));
    }
  }

  // 10. Each branch against the target's own recent changes (the same detectors).
  for (const side of sides) {
    const targetSide = { branch: target, base: side.base, ...collect(root, side.base, target) };
    for (const [route, where] of side.routes) {
      const other = targetSide.routes.get(route);
      if (!other) continue;
      findings.push(finding('duplicate-route', 'high', 'confirmed', {
        branches: [side.branch, target],
        files: [where.file, other.file],
        evidence: `${route} is registered by ${side.branch} and by ${target}`,
        remedy: 'The route already exists on the target; the branch must extend it instead of declaring it again.',
      }));
    }
    for (const [num, where] of side.migrations) {
      const other = targetSide.migrations.get(num);
      if (!other || other.file === where.file) continue;
      findings.push(finding('duplicate-migration-id', 'high', 'confirmed', {
        branches: [side.branch, target],
        files: [where.file, other.file],
        evidence: `migration number ${num} already exists on ${target}`,
        remedy: 'Renumber the branch migration to follow the target.',
      }));
    }
  }

  const order = { high: 0, medium: 1, low: 2 };
  const deduped = [];
  const seen = new Set();
  for (const f of findings) {
    const key = `${f.kind}|${f.branches.slice().sort().join('+')}|${f.files.slice().sort().join('+')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(f);
  }
  return deduped.sort((x, y) => (order[x.severity] ?? 3) - (order[y.severity] ?? 3));
}

/** Files touched by two branches at all — the shortlist a human should read. */
export function overlapFiles(root, target, branches) {
  const map = new Map();
  for (const branch of branches) {
    const base = mergeBase(root, target, branch) ?? target;
    for (const file of changedFiles(root, base, branch)) {
      const list = map.get(file.path) ?? [];
      list.push(branch);
      map.set(file.path, list);
    }
  }
  return [...map.entries()]
    .filter(([, list]) => new Set(list).size > 1)
    .map(([path, list]) => ({ path, branches: [...new Set(list)] }))
    .sort((a, b) => a.path.localeCompare(b.path));
}

export { changedFiles, sideDiff };
