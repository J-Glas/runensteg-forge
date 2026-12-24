// SPDX-License-Identifier: MIT
// glob.mjs — minimal, dependency-free glob matcher for path patterns.
//
// Supports: `*` (any run of non-slash chars), `**` (any run including slashes),
// `?` (one non-slash char). Matching is against POSIX-style forward-slash paths.
// This is used only to match git-changed file lists against forbidden/required
// path patterns, so the subset is intentionally small.

// F-15: match on a canonical form so a pattern and a path that are the same
// NAME but differ only in unicode normalization form (NFC vs NFD) or in case
// still match. git, the filesystem (default macOS APFS folds case and may
// store NFD) and the config author can each hold a different byte form of the
// same name, so a byte-exact forbiddenPaths match let a forbidden change slip
// through. We fold BOTH pattern and candidate to NFC + lowercase before
// matching; the `/` segment separators and glob metacharacters are ASCII and
// unaffected by either transform.
export function canonicalizePath(s) {
  if (typeof s !== "string") return "";
  try {
    return s.normalize("NFC").toLowerCase();
  } catch {
    return s.toLowerCase();
  }
}

/**
 * Compile a glob pattern to a RegExp. The pattern is canonicalized (NFC +
 * lowercase) so matching is normalization- and case-insensitive (F-15).
 * @param {string} pattern
 * @returns {RegExp}
 */
export function globToRegExp(pattern) {
  pattern = canonicalizePath(pattern);
  let re = "^";
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === "*") {
      if (pattern[i + 1] === "*") {
        // `**` — match across directory separators.
        i++;
        if (pattern[i + 1] === "/") {
          // `**/` matches zero or more leading directories, so `**/x` also
          // matches a top-level `x`. `[\s\S]` so a NEWLINE in a path segment
          // cannot defeat the match (AV-03).
          i++;
          re += "(?:[\\s\\S]*/)?";
        } else {
          // A bare or trailing `**` matches anything, including slashes,
          // newlines and the empty string, so `dir/**` matches every file
          // under `dir/`.
          re += "[\\s\\S]*";
        }
      } else {
        // single `*` — any run within one segment, including a newline byte,
        // but not a slash.
        re += "[^/]*";
      }
    } else if (ch === "?") {
      re += "[^/]";
    } else {
      re += escapeRegExp(ch);
    }
  }
  re += "$";
  return new RegExp(re);
}

function escapeRegExp(ch) {
  return ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Git paths from `-z` output are already POSIX (forward-slash) and a backslash
 * is a LEGITIMATE filename byte on POSIX, never a separator. So we do NOT
 * translate backslashes — doing that let a filename containing `\` be misread
 * as a path separator (AV-03). Patterns and paths are compared as-is.
 * @param {string} p
 */
export function toPosix(p) {
  return p;
}

/**
 * Whether any of the given paths matches the glob pattern.
 * @param {string} pattern
 * @param {string[]} paths
 * @returns {string[]} the subset of paths that matched
 */
export function matchGlob(pattern, paths) {
  const re = globToRegExp(pattern);
  // Match the CANONICAL form of each candidate (F-15) but return the ORIGINAL
  // path strings so evidence still shows the real filename.
  return paths.filter((p) => re.test(canonicalizePath(p)));
}
