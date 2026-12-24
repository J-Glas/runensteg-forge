// SPDX-License-Identifier: MIT
// av07-path-confinement.test.mjs — AV-07 (linked-parent escape, incl. absent
// paths) and AV-23 (valid dot-prefixed filename must not be rejected).

import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, mkdirSync, symlinkSync } from "node:fs";
import path from "node:path";
import { makeTempDir, cleanup, initGitRepo, gitCommitAll, writeConfig, runFixture } from "./helpers.mjs";

test("AV-07: file under a symlinked PARENT dir (outside root) is rejected", async () => {
  const dir = makeTempDir();
  const outside = makeTempDir();
  try {
    initGitRepo(dir);
    // outside/real/secret.txt ; inside root, 'linkdir' -> outside/real
    const realdir = path.join(outside, "real");
    mkdirSync(realdir, { recursive: true });
    writeFileSync(path.join(realdir, "secret.txt"), "external");
    symlinkSync(realdir, path.join(dir, "linkdir"));
    writeConfig(dir, { checks: [{ id: "esc", type: "file-exists", title: "via linked parent", path: "linkdir/secret.txt", required: true }] });
    gitCommitAll(dir, "x");
    const out = await runFixture(dir);
    assert.equal(out.result.checks[0].status, "ERROR", "a linked-parent escape must be ERROR, not PASS");
    assert.notEqual(out.overall, "PASS");
  } finally { cleanup(dir); cleanup(outside); }
});

test("AV-07: file-absent below a linked parent (outside root) is rejected, not a free PASS", async () => {
  const dir = makeTempDir();
  const outside = makeTempDir();
  try {
    initGitRepo(dir);
    mkdirSync(path.join(outside, "real"), { recursive: true });
    symlinkSync(path.join(outside, "real"), path.join(dir, "linkdir"));
    // absent file under the linked parent: must not silently pass as "absent"
    writeConfig(dir, { checks: [{ id: "abs", type: "file-absent", title: "absent via link", path: "linkdir/nope.txt", required: true }] });
    gitCommitAll(dir, "x");
    const out = await runFixture(dir);
    assert.equal(out.result.checks[0].status, "ERROR", "absent-path check must also confine through linked ancestors");
    assert.notEqual(out.overall, "PASS");
  } finally { cleanup(dir); cleanup(outside); }
});

test("AV-23: a valid in-root filename starting with dots is accepted", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFileSync(path.join(dir, "..foo"), "ok");
    writeConfig(dir, { checks: [{ id: "d", type: "file-exists", title: "dotdot name", path: "..foo", required: true }] });
    gitCommitAll(dir, "x");
    const out = await runFixture(dir);
    assert.equal(out.result.checks[0].status, "PASS", "a legitimate ..-prefixed filename is not a traversal");
    assert.equal(out.overall, "PASS");
  } finally { cleanup(dir); }
});
