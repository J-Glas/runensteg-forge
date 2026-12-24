// SPDX-License-Identifier: MIT
// av11-state-consistency.test.mjs — AV-11: a run that mutates a TRACKED file
// mid-verification invalidates earlier evidence and must not be a clean PASS;
// a build that only creates new UNTRACKED output is legitimate.

import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { makeTempDir, cleanup, initGitRepo, gitCommitAll, writeConfig, runFixture, NODE } from "./helpers.mjs";

test("AV-11: a command that edits a TRACKED file mid-run forces FAIL", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFileSync(join(dir, "tracked.txt"), "original\n");
    writeConfig(dir, {
      checks: [
        { id: "present", type: "file-exists", title: "tracked present", path: "tracked.txt", required: true },
        { id: "mutate", type: "command", title: "mutates a tracked file", required: true,
          cmd: [NODE, "-e", `require('fs').writeFileSync('tracked.txt','changed')`] },
      ],
    });
    gitCommitAll(dir, "baseline tracked file + config");
    const out = await runFixture(dir, { trustCommands: true });
    const state = out.result.checks.find((c) => c.id === "__state__");
    assert.ok(state, "a state-consistency check must appear");
    assert.equal(state.status, "FAIL");
    assert.equal(out.overall, "FAIL", "a tracked mid-run edit must not be a clean PASS");
  } finally { cleanup(dir); }
});

test("AV-11 positive control: a build creating only UNTRACKED output still PASSes", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeConfig(dir, {
      checks: [
        { id: "build", type: "command", title: "build makes dist/", required: true,
          cmd: [NODE, "-e", `require('fs').mkdirSync('dist',{recursive:true});require('fs').writeFileSync('dist/out.js','//built')`] },
        { id: "artifact", type: "artifact", title: "artifact present", path: "dist/out.js", minBytes: 3, required: true },
      ],
    });
    // .gitignore dist so build output is untracked (normal project hygiene)
    writeFileSync(join(dir, ".gitignore"), "dist/\n");
    gitCommitAll(dir, "config + gitignore");
    const out = await runFixture(dir, { trustCommands: true });
    assert.equal(out.overall, "PASS", "untracked build output must not trip the state check");
    assert.ok(!out.result.checks.find((c) => c.id === "__state__"), "no state failure for untracked output");
  } finally { cleanup(dir); }
});
