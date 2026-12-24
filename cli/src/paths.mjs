// SPDX-License-Identifier: MIT
// paths.mjs — path validation and safe resolution relative to the project root.
//
// verification.json and repo content are UNTRUSTED. A check may name a path
// that escapes the project root (`..`, an absolute path elsewhere) or a symlink
// that points outside the root. We refuse those unless the check explicitly
// opts in via `allowOutsideRoot: true`.

import { realpathSync, lstatSync, existsSync } from "node:fs";
import path from "node:path";

export class PathError extends Error {
  constructor(message, code) {
    super(message);
    this.name = "PathError";
    this.code = code; // machine-readable reason
  }
}

/**
 * Resolve a config-supplied path against the project root and verify it does
 * not escape the root. Does NOT require the path to exist.
 *
 * @param {string} root        absolute project root
 * @param {string} rel         path from config (relative or absolute)
 * @param {{allowOutsideRoot?:boolean}} [opts]
 * @returns {string} absolute, normalised path
 * @throws {PathError} when the path escapes root and escape is not allowed
 */
export function resolveInRoot(root, rel, opts = {}) {
  if (typeof rel !== "string" || rel.length === 0) {
    throw new PathError("path must be a non-empty string", "EMPTY_PATH");
  }
  if (rel.includes("\0")) {
    throw new PathError("path contains NUL byte", "NUL_BYTE");
  }
  const absRoot = path.resolve(root);
  const abs = path.resolve(absRoot, rel);
  if (!opts.allowOutsideRoot && !isInside(absRoot, abs)) {
    throw new PathError(
      `path escapes project root: ${rel}`,
      "ESCAPES_ROOT"
    );
  }
  return abs;
}

/**
 * After resolving, follow symlinks (realpath) and confirm the real target still
 * sits inside the project root. Must be called only on an existing path.
 *
 * @param {string} root absolute project root
 * @param {string} abs  absolute path that exists
 * @param {{allowOutsideRoot?:boolean}} [opts]
 * @returns {string} the realpath
 * @throws {PathError} when the symlink target escapes root
 */
export function assertRealInsideRoot(root, abs, opts = {}) {
  const absRoot = realpathSync(path.resolve(root));
  // lstat first so a dangling symlink is reported clearly rather than throwing
  // an opaque ENOENT from realpath.
  let real;
  try {
    real = realpathSync(abs);
  } catch (err) {
    throw new PathError(
      `cannot resolve real path (broken symlink?): ${err.message}`,
      "BROKEN_SYMLINK"
    );
  }
  if (!opts.allowOutsideRoot && !isInside(absRoot, real) && real !== absRoot) {
    throw new PathError(
      `symlink target escapes project root: ${abs} -> ${real}`,
      "SYMLINK_ESCAPES_ROOT"
    );
  }
  return real;
}

/**
 * Confine a (possibly ABSENT) config path to the project root by resolving the
 * real path of its NEAREST EXISTING ANCESTOR. This closes AV-07: a symlinked
 * parent directory can point outside the root even when the leaf does not
 * exist, so checks on absent paths (file-absent, a required-but-missing file)
 * must still verify the real ancestor chain stays inside the root. Lexical
 * resolveInRoot alone is not enough because it never follows directory links.
 *
 * @param {string} root absolute project root
 * @param {string} rel  config-supplied path
 * @param {{allowOutsideRoot?:boolean}} [opts]
 * @returns {string} the lexically-resolved absolute path (unchanged on success)
 * @throws {PathError} ESCAPES_ROOT / SYMLINK_ESCAPES_ROOT
 */
export function confinedResolve(root, rel, opts = {}) {
  const abs = resolveInRoot(root, rel, opts); // lexical ../ and absolute check
  if (opts.allowOutsideRoot) return abs;
  const absRoot = realpathSync(path.resolve(root));
  // Walk up to the nearest existing ancestor and realpath IT, so a symlinked
  // directory anywhere on the path is resolved to its true location.
  let probe = abs;
  let existingAncestor = null;
  while (true) {
    if (existsSync(probe) || isSymlinkLstat(probe)) { existingAncestor = probe; break; }
    const parent = path.dirname(probe);
    if (parent === probe) break; // reached filesystem root
    probe = parent;
  }
  if (existingAncestor == null) {
    throw new PathError(`cannot confine path (no existing ancestor): ${rel}`, "NO_ANCESTOR");
  }
  let realAncestor;
  try { realAncestor = realpathSync(existingAncestor); }
  catch (err) { throw new PathError(`cannot resolve real ancestor: ${err.message}`, "BROKEN_SYMLINK"); }
  if (!isInside(absRoot, realAncestor) && realAncestor !== absRoot) {
    throw new PathError(
      `path escapes project root through a linked ancestor: ${rel} (ancestor ${existingAncestor} -> ${realAncestor})`,
      "SYMLINK_ESCAPES_ROOT"
    );
  }
  return abs;
}

function isSymlinkLstat(abs) {
  try { return lstatSync(abs).isSymbolicLink(); } catch { return false; }
}

/**
 * True when child is the same as parent or nested inside it.
 * @param {string} parent absolute
 * @param {string} child  absolute
 */
export function isInside(parent, child) {
  const p = path.resolve(parent);
  const c = path.resolve(child);
  if (c === p) return true;
  const rel = path.relative(p, c);
  if (rel.length === 0 || path.isAbsolute(rel)) return false;
  // AV-23: test for a `..` path SEGMENT, not a string prefix — a legitimate
  // filename may begin with dots (e.g. `..foo`, `...bar`). Only an actual
  // parent-traversal segment escapes.
  const segs = rel.split(/[\\/]/);
  return !segs.includes("..");
}

/**
 * Whether a path is a symlink (false if it does not exist).
 * @param {string} abs
 */
export function isSymlink(abs) {
  if (!existsSync(abs) && !isDanglingSymlink(abs)) return false;
  try {
    return lstatSync(abs).isSymbolicLink();
  } catch {
    return false;
  }
}

function isDanglingSymlink(abs) {
  try {
    return lstatSync(abs).isSymbolicLink();
  } catch {
    return false;
  }
}
