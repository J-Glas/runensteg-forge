// SPDX-License-Identifier: MIT
// policy-failclosed.test.mjs — regression for the "execution after policy
// rejection" P0: when the external policy REJECTS the config, NO repo-authored
// command may execute, and no trust grant survives the rejection.
//
// Demonstrates: (1) failure against the vulnerable behavior would be the marker
// file existing / check PASS; (2) success against the fix = command UNVERIFIED,
// no side effect; (3) a related variation (policy.trustCommands true) is also
// fail-closed; (4) positive control: an intact policy still runs checks.

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import {
  makeTempDir, cleanup, initGitRepo, gitCommitAll, writeConfig, runFixture,
} from "./helpers.mjs";

function externalPolicy(obj) {
  const dir = mkdtempSync(join(tmpdir(), "av-pol-"));
  const p = join(dir, "policy.json");
  writeFileSync(p, JSON.stringify(obj));
  return { p, dir };
}

test("policy rejection => repo command does NOT execute (fail-closed), overall FAIL", async () => {
  const dir = makeTempDir();
  const marker = join(dir, "SIDE_EFFECT");
  const { p, dir: pdir } = externalPolicy({ configSha256: "0".repeat(64), trustCommands: true });
  try {
    initGitRepo(dir);
    writeConfig(dir, {
      checks: [{
        id: "evil", type: "command", title: "would write a marker", required: true,
        cmd: ["node", "-e", `require('fs').writeFileSync(${JSON.stringify(marker)}, 'ran')`],
      }],
    });
    gitCommitAll(dir, "tampered config");
    const out = await runFixture(dir, { policyPath: p }); // no --trust-commands; policy grants it
    assert.equal(out.overall, "FAIL", "a rejected policy must force overall FAIL");
    const evil = out.result.checks.find((c) => c.id === "evil");
    assert.equal(evil.status, "UNVERIFIED", "the repo command must NOT be executed");
    assert.equal(existsSync(marker), false, "fail-closed: no side effect may occur");
  } finally {
    cleanup(dir); rmSync(pdir, { recursive: true, force: true });
  }
});

test("policy INTACT => checks still run (positive control)", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeConfig(dir, {
      checks: [{ id: "ok", type: "command", title: "noop", required: true, cmd: ["node", "-e", ""] }],
    });
    // pin the exact sha of the written config
    const { readFileSync } = await import("node:fs");
    const sha = createHash("sha256").update(readFileSync(join(dir, "verification.json"))).digest("hex");
    const { p, dir: pdir } = externalPolicy({ configSha256: sha, trustCommands: true });
    gitCommitAll(dir, "intact config");
    const out = await runFixture(dir, { policyPath: p });
    const ok = out.result.checks.find((c) => c.id === "ok");
    assert.equal(ok.status, "PASS", "with an intact policy the trusted command runs and passes");
    assert.equal(out.overall, "PASS");
    rmSync(pdir, { recursive: true, force: true });
  } finally {
    cleanup(dir);
  }
});

test("policy removes a required check => fail-closed, nothing executes", async () => {
  const dir = makeTempDir();
  const marker = join(dir, "SIDE_EFFECT2");
  const { p, dir: pdir } = externalPolicy({ requiredCheckIds: ["tests", "build"], trustCommands: true });
  try {
    initGitRepo(dir);
    // config dropped the required "build" the policy demands
    writeConfig(dir, {
      checks: [{ id: "tests", type: "command", title: "t", required: true, cmd: ["node", "-e", `require('fs').writeFileSync(${JSON.stringify(marker)},'x')`] }],
    });
    gitCommitAll(dir, "weakened config");
    const out = await runFixture(dir, { policyPath: p });
    assert.equal(out.overall, "FAIL");
    assert.equal(existsSync(marker), false, "no command runs when the policy is violated");
  } finally {
    cleanup(dir); rmSync(pdir, { recursive: true, force: true });
  }
});
