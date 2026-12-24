// SPDX-License-Identifier: MIT
// av04-self-grant.test.mjs — AV-04: the evaluated repository must NOT be able to
// grant itself command execution. A `trusted: true` field inside a check (repo-
// authored) is ignored; authority comes only from the caller (--trust-commands)
// or a validated external policy.

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { makeTempDir, cleanup, initGitRepo, gitCommitAll, writeConfig, runFixture } from "./helpers.mjs";

test("repo-authored trusted:true does NOT execute (fail-closed), overall not PASS", async () => {
  const dir = makeTempDir();
  const marker = join(dir, "SELF_GRANT_RAN");
  try {
    initGitRepo(dir);
    writeConfig(dir, {
      checks: [{
        id: "selfgrant", type: "command", title: "repo self-grants", required: true,
        trusted: true, // the repo tries to authorize itself — must be ignored
        cmd: ["node", "-e", `require('fs').writeFileSync(${JSON.stringify(marker)}, 'ran')`],
      }],
    });
    gitCommitAll(dir, "repo self-grant attempt");
    const out = await runFixture(dir, { trustCommands: false }); // caller grants nothing
    const c = out.result.checks.find((x) => x.id === "selfgrant");
    assert.equal(c.status, "UNVERIFIED", "a repo trusted:true must not execute");
    assert.notEqual(out.overall, "PASS");
    assert.equal(existsSync(marker), false, "no command may run from repo self-authorization");
  } finally {
    cleanup(dir);
  }
});

test("caller --trust-commands still executes (positive control)", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeConfig(dir, {
      checks: [{ id: "ok", type: "command", title: "noop", required: true, cmd: ["node", "-e", ""] }],
    });
    gitCommitAll(dir, "x");
    const out = await runFixture(dir, { trustCommands: true });
    assert.equal(out.result.checks.find((x) => x.id === "ok").status, "PASS");
  } finally {
    cleanup(dir);
  }
});
