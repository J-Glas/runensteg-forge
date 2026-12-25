// SPDX-License-Identifier: MIT
// git.mjs — git inspection for git-clean / git-changed checks.
//
// All git invocations go through execArgv (argv array, shell:false, reduced
// env). We never interpolate untrusted strings into a command line.

import { createHash } from "node:crypto";
import { accessSync, constants, existsSync, lstatSync, readFileSync, realpathSync, statSync } from "node:fs";
import { delimiter, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { execArgv } from "./exec.mjs";

// F-01/F-02/F-07: repo-local git config can make an ordinary `git status`/
// `git diff` EXECUTE attacker-controlled code (core.fsmonitor hook,
// diff.external, filter.*.clean) and/or FORGE a clean tree (fsmonitor token,
// clean filter) — all without --trust-commands. Every git invocation here is
// pure INSPECTION and must never run repo-authored hooks/filters/external
// tools, so we prepend a fixed set of `-c key=value` overrides that neutralise
// those channels. `-c` wins over repo-local .git/config, so this holds even
// when the evaluated repo set the keys itself.
//
//   core.fsmonitor=false      no fsmonitor hook runs; status cannot be forged
//                             by a hook emitting an empty change set
//   core.hooksPath=/dev/null  no repo hook of any kind runs
//   diff.external=            no external diff program runs
//   diff.<driver>.command=    (covered by diff.external= + --no-ext-diff below)
const GIT_HARDEN = [
  "-c", "core.fsmonitor=false",
  "-c", "core.hooksPath=/dev/null",
  "-c", "diff.external=",
  "-c", "protocol.version=2",
];

// D-1: a submodule's OWN config can define filter drivers and hooks that a
// repo-local override cannot neutralize: command-line `-c` values do NOT
// reach the submodule's repo context when git recurses in-process (a
// submodule `core.fsmonitor` still runs under `-c core.fsmonitor=false`), and
// per-driver `-c filter.<name>.*=` overrides only exist for names we
// discovered — submodule driver names are never discovered from the parent's
// config. The only airtight guard is to stop git from OPENING submodule
// worktrees during inspection: `--ignore-submodules=dirty` suppresses the
// submodule worktree scan (filters, fsmonitor hooks, everything inside it)
// while still reporting committed-pointer moves. Submodule dirt is detected
// by OUR OWN hardened per-submodule git calls instead (see submoduleDirty):
// each runs with cwd inside the submodule, so its own filter drivers are
// discovered and neutralized by filterOverrides per usual.
const GIT_IGNORE_SUBMODULES = "--ignore-submodules=dirty";
// Recursion bound for nested submodules; past this the state is
// undeterminable and treated as dirty (fail-closed).
const MAX_SUBMODULE_DEPTH = 8;

// Trust gate for repo-authored git programs. When the operator passes
// --trust-commands (or an acceptance policy grants trustCommands), they have
// opted into running the repo's own command/filter/hook machinery, so the
// filter-driver neutralisation below is disabled and clean/smudge/process
// filters run as the repo configured them. Default (untrusted) is fail-closed:
// no repo-authored filter program executes during inspection.
let _trustCommands = false;

/**
 * Set whether repo-authored git programs (clean/smudge/process filters) may
 * execute during inspection. Call ONCE per run, before any git function, from
 * the runner after it has resolved the effective trust grant.
 * @param {boolean} trust
 */
export function setGitTrustCommands(trust) {
  _trustCommands = trust === true;
  // Trust changes the hardening, so drop any cached per-cwd overrides.
  _filterOverrideCache.clear();
}

// Per-cwd cache of the `-c filter.<name>.{clean,smudge,process}=` overrides that
// neutralise every configured filter DRIVER. Discovery runs `git config` (a
// pure read that executes NO filter/hook) once per cwd. A failed or incomplete
// discovery is cached as a failure too: continuing with zero overrides would
// silently re-enable repo-authored filter programs.
const _filterOverrideCache = new Map();

function pathInside(child, parent) {
  const normalize = (p) => process.platform === "win32" ? p.toLowerCase() : p;
  const rel = relative(normalize(parent), normalize(child));
  return rel === "" || (rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel));
}

// Resolve git without letting the target repository control PATH. Empty and
// relative PATH entries mean "current directory" on common platforms and are
// never trusted; absolute entries inside the inspected tree (or executables
// symlinked back into it) are skipped as well. Nested inspection (a submodule)
// treats every enclosing git root as untrusted too, so a sibling `fakebin` of
// the superproject cannot win when cwd is inside the submodule. The result is
// cached per inspection-root set and PATH value.
const _gitExecutableCache = new Map();
function inspectionRootRealPaths(cwd) {
  const roots = [];
  const seen = new Set();
  for (let dir = resolve(cwd); ; dir = dirname(dir)) {
    if (existsSync(join(dir, ".git"))) {
      let real = dir;
      try { real = realpathSync(dir); } catch { /* keep the lexical path */ }
      if (!seen.has(real)) { seen.add(real); roots.push(real); }
    }
    const parent = dirname(dir);
    if (parent === dir) break;
  }
  if (roots.length === 0) {
    try { roots.push(realpathSync(cwd)); } catch { roots.push(resolve(cwd)); }
  }
  return roots;
}

function trustedGitExecutable(cwd) {
  const pathEnv = process.env.PATH ?? "";
  const roots = inspectionRootRealPaths(cwd);
  const cacheKey = `${roots.join("\u0001")}\0${pathEnv}`;
  if (_gitExecutableCache.has(cacheKey)) return _gitExecutableCache.get(cacheKey);

  let trusted = null;
  const names = process.platform === "win32" ? ["git.exe", "git"] : ["git"];
  for (const entry of pathEnv.split(delimiter)) {
    if (!entry || !isAbsolute(entry)) continue;
    let entryReal;
    try { entryReal = realpathSync(entry); } catch { continue; }
    if (roots.some((root) => pathInside(entryReal, root))) continue;
    for (const name of names) {
      try {
        const candidate = join(entryReal, name);
        if (!statSync(candidate).isFile()) continue;
        const candidateReal = realpathSync(candidate);
        if (roots.some((root) => pathInside(candidateReal, root))) continue;
        accessSync(candidateReal, constants.X_OK);
        trusted = candidateReal;
        break;
      } catch { /* try the next PATH entry */ }
    }
    if (trusted != null) break;
  }
  _gitExecutableCache.set(cacheKey, trusted);
  return trusted;
}

// `.git/index`, HEAD, config, objects and refs are part of the inspection trust
// boundary. A symlinked index can be swapped or shared with attacker-controlled
// storage between git probes, so symlinked metadata fails closed instead of
// being interpreted as repository state. `.git` itself may be a regular gitfile
// for linked worktrees/submodules; resolve that one level and inspect its
// target too.
function gitMetadataError(cwd) {
  const dotGit = join(cwd, ".git");
  let dotStat;
  try { dotStat = lstatSync(dotGit); } catch { return "git metadata .git is unavailable"; }
  if (dotStat.isSymbolicLink()) return "git metadata .git is a symbolic link";

  let gitdir = dotGit;
  if (!dotStat.isDirectory()) {
    if (!dotStat.isFile()) return "git metadata .git is neither a directory nor a gitfile";
    let text;
    try { text = readFileSync(dotGit, "utf8"); } catch { return "git metadata .git gitfile is unreadable"; }
    const firstLine = text.split(/\r?\n/, 1)[0];
    if (!firstLine.startsWith("gitdir:")) return "git metadata .git gitfile is malformed";
    const target = firstLine.slice("gitdir:".length).trim();
    if (!target || target.includes("\0")) return "git metadata .git gitfile target is invalid";
    gitdir = isAbsolute(target) ? target : resolve(cwd, target);
    let gitdirStat;
    try { gitdirStat = lstatSync(gitdir); } catch { return "git metadata gitdir target is unreadable"; }
    if (gitdirStat.isSymbolicLink() || !gitdirStat.isDirectory()) return "git metadata gitdir target is not a real directory";
  }

  for (const name of ["index", "HEAD", "config", "objects", "refs"]) {
    let st;
    try { st = lstatSync(join(gitdir, name)); } catch { continue; }
    if (st.isSymbolicLink()) return `git metadata path is a symbolic link: ${name}`;
  }
  return null;
}

// Bind inspection to the root git was invoked for. Without these overrides a
// repo-local core.worktree/core.bare can make git inspect bytes outside the
// project root and turn that external state into a false PASS here.
function worktreeBindingArgs(cwd) {
  // core.worktree itself is part of repository setup, so a `-c` override is
  // read too late to reliably undo it. `--work-tree` is an explicit global
  // option and wins over both core.worktree and core.bare during setup.
  return [`--work-tree=${resolve(cwd)}`, "-c", "core.bare=false"];
}

/**
 * F-01 (clean-filter execution): a repo-local `filter.<name>.clean` /
 * `.smudge` / `.process` is attacker-controlled code that git RUNS during an
 * ordinary `git status` / `git diff` / `git ls-files -v` on any path a
 * committed `.gitattributes` assigns to that driver — WITHOUT --trust-commands.
 * Detecting the forged-clean tree afterward (verifyTrackedMatchesHead) is not
 * enough: the attacker's program has already executed. Because filters are
 * DRIVER-named there is no single key to clear, so we enumerate every
 * configured driver and override each of its three program hooks to the empty
 * string. An empty `filter.<name>.clean` means "no program": git falls back to
 * identity (the bytes pass through unchanged) and nothing is spawned. `-c` wins
 * over .git/config, so this holds even when the evaluated repo set the driver.
 *
 * Discovery must be complete. If the config read fails or is truncated, the
 * result is fail-closed: returning an empty override list would re-enable every
 * undiscovered repo-authored filter program.
 * @param {string} cwd
 * @returns {Promise<{ok:boolean, overrides:string[], error:string|null}>}
 */
async function filterOverrides(cwd, gitExe) {
  // Trust granted: run the repo's filters as configured; no neutralisation.
  if (_trustCommands) return { ok: true, overrides: [], error: null };
  if (_filterOverrideCache.has(cwd)) return _filterOverrideCache.get(cwd);
  const res = await execArgv(
    [gitExe, ...GIT_HARDEN, ...worktreeBindingArgs(cwd), "config", "-z", "--get-regexp", "^filter\\..*\\.(clean|smudge|process)$"],
    { cwd, timeoutMs: 10_000, outputCap: 16 * 1024 * 1024 },
  );
  let result;
  if (res.spawnError != null || (res.exitCode !== 0 && res.exitCode !== 1) || res.stdoutTruncated) {
    result = {
      ok: false,
      overrides: [],
      error: res.stdoutTruncated
        ? "git filter discovery output was truncated"
        : `git filter discovery failed: ${res.stderr.trim() || res.spawnError?.message || "exit " + res.exitCode}`,
    };
  } else {
    const overrides = [];
    const driverKeys = new Set();
    // `git config -z --get-regexp` emits records separated by NUL; each record
    // is "<key>\n<value>". We only need the key (the driver name).
    for (const rec of res.stdout.split("\0")) {
      if (rec.length === 0) continue;
      const nl = rec.indexOf("\n");
      const key = nl === -1 ? rec : rec.slice(0, nl); // "filter.<name>.<op>"
      const m = /^filter\.(.+)\.(clean|smudge|process)$/.exec(key);
      if (m) driverKeys.add(m[1]); // driver name (may itself contain dots)
    }
    for (const name of driverKeys) {
      overrides.push("-c", `filter.${name}.clean=`);
      overrides.push("-c", `filter.${name}.smudge=`);
      overrides.push("-c", `filter.${name}.process=`);
    }
    result = { ok: true, overrides, error: null };
  }
  _filterOverrideCache.set(cwd, result);
  return result;
}

/**
 * Build a hardened git argv, or a fail-closed error when executable resolution,
 * metadata integrity, or complete filter discovery is unavailable.
 * @param {string} cwd   the repo cwd the command will run in
 * @param {string[]} args  git subcommand and its args (no leading "git")
 * @returns {Promise<{ok:boolean, argv:string[], error:string|null}>}
 */
async function gitArgv(cwd, args) {
  const metadataError = gitMetadataError(cwd);
  if (metadataError != null) return { ok: false, argv: [], error: metadataError };
  const gitExe = trustedGitExecutable(cwd);
  if (gitExe == null) return { ok: false, argv: [], error: "no trusted git executable found outside the inspected repository" };
  const filters = await filterOverrides(cwd, gitExe);
  if (!filters.ok) return { ok: false, argv: [], error: filters.error };
  return { ok: true, argv: [gitExe, ...GIT_HARDEN, ...worktreeBindingArgs(cwd), ...filters.overrides, ...args], error: null };
}

function gitUnavailable(error) {
  return {
    exitCode: null,
    signal: null,
    timedOut: false,
    stdout: "",
    stderr: error,
    stdoutTruncated: false,
    stderrTruncated: false,
    durationMs: 0,
    spawnError: new Error(error),
  };
}

async function execGit(cwd, args, opts) {
  const built = await gitArgv(cwd, args);
  if (!built.ok) return gitUnavailable(built.error);
  return execArgv(built.argv, opts);
}

/**
 * Whether the directory is inside a git work tree.
 * @param {string} cwd
 * @returns {Promise<boolean>}
 */
export async function isGitRepo(cwd) {
  const res = await execGit(cwd, ["rev-parse", "--is-inside-work-tree"], { cwd, timeoutMs: 10_000 });
  return res.spawnError == null && res.exitCode === 0 && res.stdout.trim() === "true";
}

/**
 * The current HEAD commit sha, or null if not a git repo / no commits yet.
 * Stamped into the report so evidence is bound to the revision that produced
 * it; a consumer compares this to the current HEAD to detect stale evidence.
 * @param {string} cwd
 * @returns {Promise<string|null>}
 */
export async function headRevision(cwd) {
  const res = await execGit(cwd, ["rev-parse", "HEAD"], { cwd, timeoutMs: 10_000 });
  if (res.spawnError != null || res.exitCode !== 0) return null;
  const sha = res.stdout.trim();
  return /^[0-9a-f]{40}$/.test(sha) ? sha : null;
}

/**
 * Whether the working tree is clean (no staged/unstaged/untracked changes).
 * Returns null when it cannot be determined (not a git repo). Used to stamp the
 * report so evidence produced against a dirty tree is marked as such — a dirty
 * tree means the report does not correspond to any committed revision.
 * @param {string} cwd
 * @returns {Promise<boolean|null>}
 */
export async function treeIsClean(cwd) {
  const res = await execGit(cwd, ["status", "--porcelain", GIT_IGNORE_SUBMODULES], { cwd, timeoutMs: 10_000 });
  if (res.spawnError != null || res.exitCode !== 0) return null;
  const porcelainClean = res.stdout.trim().length === 0;
  if (!porcelainClean) return false;
  // F-02/F-03/F-07: porcelain emptiness is NOT sufficient. A clean filter, an
  // fsmonitor hook, or an index flag (assume-unchanged / skip-worktree) can all
  // make `git status --porcelain` empty while tracked bytes differ from HEAD.
  // Independently verify tracked content against HEAD blob bytes; any mismatch
  // or any suppressing index flag means the tree is NOT clean. A verification
  // error (cannot determine) fails CLOSED to "not clean" (false).
  const verified = await verifyTrackedMatchesHead(cwd);
  return verified.ok === true && verified.matches === true;
}

/**
 * Whether any TRACKED file has uncommitted modifications/staging/deletions.
 * Untracked-only additions (e.g. normal build output under dist/) do NOT count.
 * Used for the state-consistency recheck (AV-11): a verification run that
 * MODIFIES a tracked file mid-run invalidates earlier evidence, whereas a build
 * that only creates new untracked artifacts is legitimate.
 * @param {string} cwd
 * @returns {Promise<boolean|null>} true if a tracked change exists, null if unknown
 */
export async function hasTrackedChanges(cwd) {
  const dig = await trackedStateDigest(cwd);
  if (dig == null || dig.ok !== true) return null;
  return dig.clean === false;
}

/**
 * List tracked files with their index flags. `git ls-files -v` prefixes each
 * entry with a one-letter tag; LOWERCASE `h` (assume-unchanged) and `S`
 * (skip-worktree) mean git is DELIBERATELY not comparing that file's worktree
 * bytes to the index, so porcelain/diff will hide a real modification (F-03).
 * We need the raw tracked path list regardless, so we parse the NUL form.
 * @param {string} cwd
 * @returns {Promise<{ok:boolean, files:Array<{tag:string, path:string}>, suppressed:string[]}>}
 */
async function listTrackedWithFlags(cwd) {
  // -v: show status letters; -z: NUL-delimited, raw byte paths (no C-quoting,
  // so a newline in a filename cannot split an entry). Each record is
  // "<tag> <path>" where <tag> is a single char followed by a space.
  const res = await execGit(cwd, ["ls-files", "-v", "-z"], { cwd, timeoutMs: 30_000, outputCap: 256 * 1024 * 1024 });
  if (res.spawnError != null || res.exitCode !== 0 || res.stdoutTruncated) {
    return { ok: false, files: [], suppressed: [] };
  }
  const files = [];
  const suppressed = [];
  for (const rec of res.stdout.split("\0")) {
    if (rec.length < 2) continue;
    const tag = rec[0];
    // Format is "<tag> <path>"; the separator after the tag is a single space.
    const path = rec.slice(2);
    if (path.length === 0) continue;
    files.push({ tag, path });
    // Lowercase h = assume-unchanged, S = skip-worktree: both tell git to stop
    // tracking worktree modifications for that path, so they forge a clean tree.
    if (tag === "h" || tag === "S") suppressed.push(path);
  }
  // Annotate gitlinks (mode 160000 entries) so callers can treat submodules
  // with dedicated logic — a directory is not a blob, so the plain byte
  // comparison cannot apply (and a submodule's worktree must only be inspected
  // through our own hardened calls; see GIT_IGNORE_SUBMODULES).
  const gitlinks = await listGitlinks(cwd);
  for (const f of files) f.gitlink = gitlinks != null && gitlinks.has(f.path);
  return { ok: true, files, suppressed };
}

/**
 * Paths of submodule gitlinks (index entries with mode 160000). Returns null
 * when the listing cannot be read (fail-closed: callers then treat state as
 * undeterminable).
 * @param {string} cwd
 * @returns {Promise<Set<string>|null>}
 */
async function listGitlinks(cwd) {
  // -s: "<mode> <sha> <stage>\t<path>"; -z: NUL-delimited raw paths.
  const res = await execGit(cwd, ["ls-files", "-s", "-z"], { cwd, timeoutMs: 30_000, outputCap: 256 * 1024 * 1024 });
  if (res.spawnError != null || res.exitCode !== 0 || res.stdoutTruncated) return null;
  const links = new Set();
  for (const rec of res.stdout.split("\0")) {
    if (!rec.startsWith("160000 ")) continue;
    const tab = rec.indexOf("\t");
    if (tab !== -1 && tab + 1 < rec.length) links.add(rec.slice(tab + 1));
  }
  return links;
}

/**
 * HEAD blob sha for a tracked path, computed by git WITHOUT any clean filter or
 * hook (we ask for the committed object directly). Returns null on error.
 * @param {string} cwd
 * @param {string} path  tracked path (NUL-safe; passed as a single argv element)
 * @returns {Promise<string|null>}
 */
async function headBlobOid(cwd, path) {
  const res = await execGit(cwd, ["rev-parse", `HEAD:./${path}`], { cwd, timeoutMs: 10_000 });
  if (res.spawnError != null || res.exitCode !== 0) return null;
  const oid = res.stdout.trim();
  return /^[0-9a-f]{40}$/.test(oid) ? oid : null;
}

/**
 * The real sha of a worktree file's bytes read from DISK (never through git, so
 * no clean filter runs), hashed the same way git computes a blob oid
 * (`blob <len>\0<bytes>`), so it is directly comparable to a HEAD blob oid.
 * @param {string} cwd
 * @param {string} path
 * @returns {Promise<{exists:boolean, oid:string|null}>}
 */
async function worktreeBlobOid(cwd, path) {
  const { readFileSync, existsSync, lstatSync } = await import("node:fs");
  const { join } = await import("node:path");
  const abs = join(cwd, path);
  try {
    if (!existsSync(abs)) {
      // Could be a dangling symlink; lstat decides.
      try { lstatSync(abs); } catch { return { exists: false, oid: null }; }
    }
    const buf = readFileSync(abs);
    const h = createHash("sha1");
    h.update(`blob ${buf.length}\0`);
    h.update(buf);
    return { exists: true, oid: h.digest("hex") };
  } catch {
    return { exists: false, oid: null };
  }
}

/**
 * The checked-out commit of a submodule (its own HEAD), resolved through a
 * hardened git call with cwd INSIDE the submodule — so the submodule's own
 * filter drivers are discovered/neutralized and no submodule-local
 * fsmonitor/hook runs (D-1). Returns null when the submodule is not
 * initialized or unreadable (fail-closed for callers).
 * @param {string} subAbs  absolute path of the submodule worktree
 * @returns {Promise<string|null>}
 */
async function submoduleHeadOid(subAbs) {
  const res = await execGit(subAbs, ["rev-parse", "--verify", "--quiet", "HEAD"], { cwd: subAbs, timeoutMs: 10_000 });
  if (res.spawnError != null || res.exitCode !== 0) return null;
  const oid = res.stdout.trim();
  return /^[0-9a-f]{40}$/.test(oid) ? oid : null;
}

/**
 * Whether a submodule's working tree is dirty, detected WITHOUT letting git's
 * internal submodule recursion run (D-1): our own `git status` runs with cwd
 * inside the submodule and `--ignore-submodules=dirty`, so no submodule-local
 * filter/fsmonitor/hook executes; nested gitlinks are descended by us with
 * the same hardening. Undeterminable state (read error, truncation, init
 * missing, cycle, depth cap) returns true — fail-closed "dirty".
 * @param {string} subAbs  absolute path of the submodule worktree
 * @param {number} depth   current nesting depth (0 = top-level submodule)
 * @param {Set<string>} visited  absolute paths already inspected (cycle guard)
 * @returns {Promise<boolean>}
 */
async function submoduleDirty(subAbs, depth, visited) {
  if (depth > MAX_SUBMODULE_DEPTH || visited.has(subAbs)) return true;
  visited.add(subAbs);
  if (!existsSync(join(subAbs, ".git"))) return false; // never initialized: nothing checked out, nothing dirty
  const res = await execGit(
    subAbs, ["status", "--porcelain", "-z", "--untracked-files=all", GIT_IGNORE_SUBMODULES],
    { cwd: subAbs, timeoutMs: 30_000, outputCap: 64 * 1024 * 1024 },
  );
  if (res.spawnError != null || res.exitCode !== 0 || res.stdoutTruncated) return true;
  if (res.stdout.length > 0) return true;
  // Clean at this level; a dirty NESTED submodule still means this one is dirty.
  const links = await listGitlinks(subAbs);
  if (links == null) return true;
  for (const g of links) {
    if (await submoduleDirty(join(subAbs, g), depth + 1, visited)) return true;
  }
  return false;
}

/**
 * Independently verify that every tracked file's WORKING-TREE bytes equal its
 * HEAD blob bytes, bypassing git's porcelain/diff verdict entirely (F-02/F-03/
 * F-07). We read HEAD blob oids via `git cat-file`/`rev-parse` (hardened, no
 * filters) and compare to a blob oid computed from the bytes on disk. Any
 * mismatch, any index flag that suppresses worktree comparison, any staged
 * change, or any inability to determine state makes matches=false (fail-closed).
 *
 * Returns ok=false only when the repo itself cannot be read (not a git repo /
 * git failed) — the caller treats that as "cannot determine" and fails closed.
 *
 * @param {string} cwd
 * @returns {Promise<{ok:boolean, matches:boolean, drift:string[]}>}
 */
export async function verifyTrackedMatchesHead(cwd) {
  const listed = await listTrackedWithFlags(cwd);
  if (!listed.ok) return { ok: false, matches: false, drift: [] };
  const drift = [];
  // Any assume-unchanged / skip-worktree flag is itself a forgery primitive.
  for (const p of listed.suppressed) drift.push(`index flag suppresses worktree comparison: ${p}`);

  // Staged (index != HEAD) differences: ask git for the name list via a plumbing
  // diff that cannot run a clean filter result past us (we only use names here).
  const staged = await execGit(cwd, ["diff", "--cached", "--name-only", "--no-renames", "-z", GIT_IGNORE_SUBMODULES], { cwd, timeoutMs: 30_000, outputCap: 256 * 1024 * 1024 });
  if (staged.spawnError != null || staged.exitCode !== 0 || staged.stdoutTruncated) {
    return { ok: false, matches: false, drift };
  }
  for (const p of staged.stdout.split("\0").filter((x) => x.length > 0)) {
    drift.push(`staged change: ${p}`);
  }

  // Byte-level worktree comparison per tracked file.
  for (const { path, gitlink } of listed.files) {
    const headOid = await headBlobOid(cwd, path);
    if (gitlink) {
      // A gitlink's "bytes" are a commit pointer: the submodule must be checked
      // out at the recorded commit AND its worktree must be clean. Both probes
      // run through our own hardened git calls (cwd inside the submodule), so
      // no submodule-local filter/fsmonitor/hook executes (D-1). Any
      // undeterminable piece is drift (fail-closed).
      if (headOid == null) {
        drift.push(`tracked path not resolvable at HEAD: ${path}`);
        continue;
      }
      const subAbs = join(cwd, path);
      const subHead = await submoduleHeadOid(subAbs);
      if (subHead == null) {
        drift.push(`submodule not initialized or unreadable; cannot verify: ${path}`);
        continue;
      }
      if (subHead !== headOid) {
        drift.push(`submodule checked out at a different commit than recorded: ${path}`);
        continue;
      }
      if (await submoduleDirty(subAbs, 0, new Set())) {
        drift.push(`submodule worktree dirty: ${path}`);
      }
      continue;
    }
    const wt = await worktreeBlobOid(cwd, path);
    if (headOid == null) {
      // Tracked but no HEAD blob (e.g. added-in-index only). Treat as drift.
      drift.push(`tracked path not resolvable at HEAD: ${path}`);
      continue;
    }
    if (!wt.exists) {
      drift.push(`tracked file missing from worktree: ${path}`);
      continue;
    }
    if (wt.oid !== headOid) {
      drift.push(`tracked bytes differ from HEAD: ${path}`);
    }
  }
  return { ok: true, matches: drift.length === 0, drift };
}

/**
 * Compute a SHA-256 digest of all TRACKED content as it actually is on disk
 * and at HEAD, derived from byte-level blob oids rather than from git's
 * porcelain/diff output (F-02/F-03/F-07/F-08). This NEVER trusts git's clean
 * verdict and has NO output cap to fail open on: the digest is over the tracked
 * path list + each HEAD blob oid + each worktree blob oid, which are bounded
 * fixed-size strings per file.
 *
 * Returns an object, never a bare null, so callers can tell "clean" apart from
 * "undeterminable":
 *   { ok:true,  clean:boolean, digest:string }  state read successfully
 *   { ok:false }                                state could not be determined
 * A later undeterminable read (ok:false) is treated by the runner as drift
 * (fail-closed), never as "no change".
 * @param {string} cwd
 * @returns {Promise<{ok:boolean, clean?:boolean, digest?:string}>}
 */
export async function trackedStateDigest(cwd) {
  const listed = await listTrackedWithFlags(cwd);
  if (!listed.ok) return { ok: false };
  const h = createHash("sha256");
  let clean = listed.suppressed.length === 0;
  // Include index flags in the digest so toggling assume-unchanged mid-run
  // changes the digest (and is also independently flagged as not-clean).
  for (const p of listed.suppressed) { h.update("F\0"); h.update(p); h.update("\0"); }

  // Staged changes contribute to the digest and mark the tree dirty.
  const staged = await execGit(cwd, ["diff", "--cached", "--name-only", "--no-renames", "-z", GIT_IGNORE_SUBMODULES], { cwd, timeoutMs: 30_000, outputCap: 256 * 1024 * 1024 });
  if (staged.spawnError != null || staged.exitCode !== 0 || staged.stdoutTruncated) return { ok: false };
  const stagedPaths = staged.stdout.split("\0").filter((x) => x.length > 0);
  if (stagedPaths.length > 0) clean = false;
  for (const p of stagedPaths.sort()) { h.update("S\0"); h.update(p); h.update("\0"); }

  for (const { path, gitlink } of listed.files) {
    const headOid = await headBlobOid(cwd, path);
    h.update("P\0"); h.update(path); h.update("\0");
    h.update("H\0"); h.update(headOid ?? "none"); h.update("\0");
    if (gitlink) {
      // Gitlink: the "worktree bytes" are the submodule's checked-out commit
      // plus its cleanliness — read through our own hardened calls so no
      // submodule-local machinery executes (D-1).
      const subAbs = join(cwd, path);
      const subHead = await submoduleHeadOid(subAbs);
      const dirty = subHead == null ? true : await submoduleDirty(subAbs, 0, new Set());
      h.update("W\0"); h.update(subHead ?? "absent"); h.update("\0");
      h.update("D\0"); h.update(dirty ? "dirty" : "clean"); h.update("\0");
      if (headOid == null || subHead == null || subHead !== headOid || dirty) clean = false;
      continue;
    }
    const wt = await worktreeBlobOid(cwd, path);
    h.update("W\0"); h.update(wt.exists ? wt.oid : "absent"); h.update("\0");
    if (headOid == null || !wt.exists || wt.oid !== headOid) clean = false;
  }
  return { ok: true, clean, digest: h.digest("hex") };
}

/**
 * Add a detached worktree at `ref` under a fresh temp dir and return its path,
 * or an error. Used by the regression check to run a command at the baseline
 * revision WITHOUT mutating the user's working tree. The caller must call
 * removeWorktree() when done.
 * @param {string} cwd  repo root
 * @param {string} ref  baseline ref
 * @returns {Promise<{ok:boolean, path?:string, error?:string}>}
 */
export async function addDetachedWorktree(cwd, ref) {
  if (typeof ref !== "string" || ref.length === 0 || ref.startsWith("-")) {
    return { ok: false, error: `invalid baseline ref: ${String(ref)}` };
  }
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "agent-verify-wt-"));
  let res;
  try {
    // ref is rejected if it starts with `-` and validated by refExists before this call.
    res = await execGit(cwd, ["worktree", "add", "--detach", "--quiet", dir, ref], {
      cwd,
      timeoutMs: 60_000,
    });
  } catch (err) {
    // A throw here is a harness failure; the temp dir we created must not leak.
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ }
    throw err;
  }
  if (res.spawnError != null || res.exitCode !== 0) {
    // `worktree add` failed: the empty mkdtemp dir would otherwise leak
    // (overnight-test-e M1), e.g. on parallel runs racing the index lock.
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ }
    return { ok: false, error: (res.stderr || res.spawnError?.message || "git worktree add failed").trim() };
  }
  return { ok: true, path: dir };
}

/**
 * Remove a worktree created by addDetachedWorktree (best effort).
 * @param {string} cwd
 * @param {string} path
 */
export async function removeWorktree(cwd, path) {
  await execGit(cwd, ["worktree", "remove", "--force", path], { cwd, timeoutMs: 30_000 });
  // Belt and suspenders: prune our own registration and drop the dir if left.
  try {
    const { rmSync } = await import("node:fs");
    rmSync(path, { recursive: true, force: true });
  } catch { /* ignore */ }
}

/**
 * Whether a git ref resolves. Used to validate a --baseline.
 * @param {string} cwd
 * @param {string} ref
 * @returns {Promise<boolean>}
 */
export async function refExists(cwd, ref) {
  if (typeof ref !== "string" || ref.length === 0 || ref.startsWith("-")) return false;
  // Leading `-` refs are rejected above so a ref cannot smuggle a git flag.
  const res = await execGit(cwd, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`], { cwd, timeoutMs: 10_000 });
  return res.spawnError == null && res.exitCode === 0;
}

/**
 * Names of files changed relative to a baseline ref, unioned with the working
 * tree (staged + unstaged + untracked). Deterministic sorted list.
 *
 * @param {string} cwd
 * @param {string|null} baseline  a ref, or null to use the working tree only
 * @returns {Promise<{ok:boolean, files:string[], error?:string}>}
 */
export async function changedFiles(cwd, baseline) {
  const files = new Set();
  // Enumeration must be COMPLETE. A silently truncated change set (AV-02) can
  // drop a protected file and turn a FAIL into a false PASS, so we read with a
  // large cap and FAIL CLOSED if git output was truncated. All paths are read
  // NUL-delimited (-z), so non-ASCII names are NOT C-quoted and a newline in a
  // filename cannot split one entry into two (AV-03).
  const GIT_CAP = 64 * 1024 * 1024; // 64 MiB; abort beyond this rather than guess

  if (baseline) {
    // `--no-renames`: a rename is delete(old)+add(new) so the old (possibly
    // protected) path is always enumerated (AV-01). `-z`: NUL-delimited, raw
    // byte paths, no quoting/escaping (AV-03).
    const diff = await execGit(cwd, ["diff", "--name-only", "--no-renames", "-z", "--ignore-submodules=dirty", baseline, "--"], { cwd, timeoutMs: 30_000, outputCap: GIT_CAP });
    if (diff.spawnError || diff.exitCode !== 0) {
      return { ok: false, files: [], error: `git diff against ${baseline} failed: ${diff.stderr.trim() || diff.spawnError?.message || "exit " + diff.exitCode}` };
    }
    if (diff.stdoutTruncated) {
      return { ok: false, files: [], error: "git diff output was truncated; refusing an incomplete change set" };
    }
    for (const p of splitNul(diff.stdout)) files.add(p);
  }

  // Working-tree changes vs HEAD (staged + unstaged + untracked). `-z` keeps
  // paths raw; we fail closed on truncation. `--ignore-submodules=dirty` (D-1)
  // stops git from opening submodule worktrees internally — where repo-local
  // filters/fsmonitor hooks would run beyond our neutralization — while still
  // reporting committed-pointer moves.
  const status = await execGit(cwd, ["status", "--porcelain", "-z", "--untracked-files=all", GIT_IGNORE_SUBMODULES], { cwd, timeoutMs: 30_000, outputCap: GIT_CAP });
  if (status.spawnError || status.exitCode !== 0) {
    return { ok: false, files: [], error: `git status failed: ${status.stderr.trim() || status.spawnError?.message || "exit " + status.exitCode}` };
  }
  if (status.stdoutTruncated) {
    return { ok: false, files: [], error: "git status output was truncated; refusing an incomplete change set" };
  }
  for (const entry of parsePorcelainZ(status.stdout)) files.add(entry);

  // `--ignore-submodules=dirty` hides worktree-dirty submodules (they no
  // longer appear as " M <gitlink>"), so enumerate that dirt ourselves: a
  // per-submodule hardened `git status` — cwd inside the submodule, its own
  // filters neutralized by filterOverrides — recursing into nested gitlinks.
  // Preserves the pre-D-1 semantics: a dirty submodule reports its GITLINK
  // path in the changed set. Undeterminable dirt counts as changed
  // (fail-closed); a missing listing does too.
  const gitlinks = await listGitlinks(cwd);
  if (gitlinks == null) {
    return { ok: false, files: [], error: "git ls-files (gitlinks) failed; refusing an incomplete change set" };
  }
  for (const linkPath of gitlinks) {
    if (await submoduleDirty(join(cwd, linkPath), 0, new Set())) files.add(linkPath);
  }

  return { ok: true, files: [...files].sort() };
}

/**
 * Paths that are PRESENT in the working tree but IGNORED by git (F-20). Plain
 * `git status` (even --untracked-files=all) excludes ignored files, so a
 * committed `.gitignore` entry makes a forbidden file (`.env`, `*.pem`) totally
 * invisible to forbiddenPaths. The git-clean/git-changed check unions these
 * into the set it tests forbidden patterns against, so a present-but-ignored
 * forbidden file is caught. Directories are expanded to their files
 * (`--others --ignored` without `--directory` lists files, not dir stubs).
 * @param {string} cwd
 * @returns {Promise<{ok:boolean, files:string[], error?:string}>}
 */
export async function listPresentIgnored(cwd) {
  const GIT_CAP = 64 * 1024 * 1024;
  const res = await execGit(
    cwd, ["ls-files", "--others", "--ignored", "--exclude-standard", "-z"],
    { cwd, timeoutMs: 30_000, outputCap: GIT_CAP },
  );
  if (res.spawnError || res.exitCode !== 0) {
    return { ok: false, files: [], error: `git ls-files (ignored) failed: ${res.stderr.trim() || res.spawnError?.message || "exit " + res.exitCode}` };
  }
  if (res.stdoutTruncated) {
    return { ok: false, files: [], error: "git ls-files (ignored) output was truncated; refusing an incomplete set" };
  }
  return { ok: true, files: splitNul(res.stdout).sort() };
}

// Split NUL-delimited output into non-empty raw path entries (no trimming, so a
// filename's own whitespace/newlines are preserved exactly).
function splitNul(s) {
  return s.split("\0").filter((p) => p.length > 0);
}

/**
 * Parse `git status --porcelain -z` output. Entries are NUL-separated; a rename
 * entry (R/C) is followed by an extra NUL-separated original path.
 * @param {string} z
 * @returns {string[]}
 */
function parsePorcelainZ(z) {
  const out = [];
  const parts = z.split("\0").filter((p) => p.length > 0);
  for (let i = 0; i < parts.length; i++) {
    const entry = parts[i];
    const xy = entry.slice(0, 2);
    const pathPart = entry.slice(3);
    out.push(pathPart);
    // Renames/copies carry a second path (the source) as the next token.
    if (xy[0] === "R" || xy[0] === "C") {
      if (i + 1 < parts.length) { out.push(parts[i + 1]); i++; }
    }
  }
  return out;
}
