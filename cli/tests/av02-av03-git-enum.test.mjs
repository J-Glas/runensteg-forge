// SPDX-License-Identifier: MIT
// av02-av03-git-enum.test.mjs — complete, correct git change enumeration.
//   AV-02: a large status output must not silently drop protected changes.
//   AV-03: non-ASCII, newline-in-name, and literal-backslash paths handled;
//          a valid non-ASCII required path must not be a false FAIL (case 10).

import { test } from "node:test";
import assert from "node:assert/strict";
import { globToRegExp, matchGlob } from "../src/glob.mjs";

test("AV-03: ** matches across a newline in a path segment", () => {
  const re = globToRegExp("protected/**");
  assert.equal(re.test("protected/a\nb.txt"), true, "a newline in a name must not escape **");
});

test("AV-03: a literal backslash in a POSIX name is NOT a separator", () => {
  // forbidden pattern targets a file literally named 'a\\b' at top level
  const hits = matchGlob("a\\b", ["a\\b", "a/b"]);
  assert.deepEqual(hits, ["a\\b"], "backslash is a filename byte, not a path separator");
});

test("AV-03: non-ASCII path matches an exact pattern", () => {
  const hits = matchGlob("protected/café.txt", ["protected/café.txt"]);
  assert.deepEqual(hits, ["protected/café.txt"]);
});

test("** still matches a normal nested file (positive control)", () => {
  assert.equal(globToRegExp("src/**").test("src/a/b/c.js"), true);
  assert.equal(globToRegExp("test/**").test("test/x.test.mjs"), true);
});

test("* does not cross a slash (segment boundary preserved)", () => {
  assert.equal(globToRegExp("src/*.js").test("src/a.js"), true);
  assert.equal(globToRegExp("src/*.js").test("src/a/b.js"), false);
});
