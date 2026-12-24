// overnight-e-fixes.test.mjs — regression tests for the overnight-test-e
// adversarial campaign blockers:
//   B0: allowOutsideRoot in an UNTRUSTED config was an arbitrary-file oracle
//       (existence, exact size, substring/regex predicates, and the real
//       sha256 of any host path). It is now honored only under command trust.
//   B1: --config/--policy pointed at a non-JSON file leaked the file's opening
//       bytes via the V8 JSON.parse error snippet into the verbatim fatal
//       channel (evidence/problem/report). The parse error is now generic.
//   M1: a failed `git worktree add` leaked its agent-verify-wt-* temp dir.

import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { readdirSync, readFileSync, writeFileSync, existsSync, symlinkSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  makeTempDir, cleanup, initGitRepo, writeFile, writeConfig, runFixture, NODE,
} from "./helpers.mjs";
import { runChecks } from "../src/checks.mjs";
import { addDetachedWorktree, removeWorktree } from "../src/git.mjs";
import { main } from "../src/cli.mjs";

// A canary whose bytes must never reach any output channel. Not a real token —
// the leak being tested is arbitrary FILE CONTENT, independent of secret shape.
const CANARY = "ZXQ9canary-hunter2leak";

// ---- B0: allowOutsideRoot is trust-gated -----------------------------------

test("B0: untrusted config using allowOutsideRoot is rejected (exit 2, zero oracle)", async () => {
  const dir = makeTempDir();
  const outside = makeTempDir();
  try {
    const secretPath = writeFile(outside, "outside.txt", `${CANARY}\n`);
    const secretSha = createHash("sha256").update(readFileSync(secretPath)).digest("hex");
    writeConfig(dir, {
      checks: [
        { id: "o1", type: "file-exists", path: secretPath, allowOutsideRoot: true },
        { id: "o2", type: "file-absent", path: secretPath, allowOutsideRoot: true },
        { id: "o3", type: "artifact", path: secretPath, contains: CANARY, allowOutsideRoot: true },
        { id: "o4", type: "artifact", path: secretPath, sha256: "0".repeat(64), allowOutsideRoot: true },
      ],
    });
    const out = await runFixture(dir); // no trust granted
    assert.equal(out.overall, "ERROR");
    assert.equal(out.exitCode, 2);
    assert.match(out.fatal, /allowOutsideRoot/);
    // Fail-closed BEFORE any check ran: the config check is the only row.
    assert.equal(out.result.checks.length, 1);
    assert.equal(out.result.checks[0].id, "__config__");
    const blob = JSON.stringify(out.json);
    // No existence, size, substring, regex, or sha256 disclosure of the file.
    assert.ok(!blob.includes(secretSha), "outside-root sha256 leaked into JSON");
    assert.ok(!blob.includes(CANARY), "outside-root file content leaked into JSON");
  } finally { cleanup(dir); cleanup(outside); }
});

test("B0: exec layer ignores allowOutsideRoot without trust even when called directly", async () => {
  const dir = makeTempDir();
  const outside = makeTempDir();
  try {
    const secretPath = writeFile(outside, "outside.txt", "x".repeat(64));
    const res = await runChecks(
      { checks: [{ id: "o", type: "file-exists", path: secretPath, allowOutsideRoot: true }] },
      { root: dir, baseline: null, trustCommands: false },
    );
    assert.equal(res[0].status, "ERROR");
    assert.equal(res[0].detail.reason, "ESCAPES_ROOT");
    assert.ok(!res[0].evidence.includes("64 bytes"), "existence/size oracle leaked: " + res[0].evidence);
  } finally { cleanup(dir); cleanup(outside); }
});

test("B0: untrusted allowOutsideRoot through a symlinked ancestor cannot probe outside either", async () => {
  const dir = makeTempDir();
  const outside = makeTempDir();
  try {
    const secretPath = writeFile(outside, "real/secret.txt", `${CANARY}\n`);
    // dir/link -> outside/real: the leaf resolves inside the root lexically,
    // but its real ancestor chain escapes (AV-07 shape).
    symlinkSync(path.join(outside, "real"), path.join(dir, "link"));
    const res = await runChecks(
      { checks: [{ id: "o", type: "artifact", path: "link/secret.txt", sha256: "0".repeat(64), allowOutsideRoot: true }] },
      { root: dir, baseline: null, trustCommands: false },
    );
    assert.equal(res[0].status, "ERROR");
    assert.equal(res[0].detail.reason, "SYMLINK_ESCAPES_ROOT");
    const blob = JSON.stringify(res);
    assert.ok(!blob.includes(CANARY));
    assert.ok(!blob.includes(createHash("sha256").update(readFileSync(secretPath)).digest("hex")));
    assert.ok(existsSync(secretPath)); // sanity: the probe target does exist
  } finally { cleanup(dir); cleanup(outside); }
});

test("B0: allowOutsideRoot is still honored under --trust-commands", async () => {
  const dir = makeTempDir();
  const outside = makeTempDir();
  try {
    const secretPath = writeFile(outside, "outside.txt", `${CANARY}\n`);
    const secretSha = createHash("sha256").update(readFileSync(secretPath)).digest("hex");
    writeConfig(dir, {
      checks: [
        { id: "present", type: "file-exists", path: secretPath, allowOutsideRoot: true },
        { id: "hash", type: "artifact", path: secretPath, sha256: secretSha, allowOutsideRoot: true, required: false },
        { id: "substr", type: "artifact", path: secretPath, contains: CANARY, allowOutsideRoot: true, required: false },
      ],
    });
    const out = await runFixture(dir, { trustCommands: true });
    for (const id of ["present", "hash", "substr"]) {
      const check = out.result.checks.find((c) => c.id === id);
      assert.equal(check.status, "PASS", `${id}: ${check.evidence}`);
    }
    assert.equal(out.overall, "PASS");
  } finally { cleanup(dir); cleanup(outside); }
});

test("B0: allowOutsideRoot is honored under policy.trustCommands (sha-pinned config)", async () => {
  const dir = makeTempDir();
  const outside = makeTempDir();
  const polDir = makeTempDir();
  try {
    const secretPath = writeFile(outside, "outside.txt", `${CANARY}\n`);
    const cfgPath = writeConfig(dir, {
      checks: [{ id: "o", type: "file-exists", required: true, path: secretPath, allowOutsideRoot: true }],
    });
    const cfgSha = createHash("sha256").update(readFileSync(cfgPath)).digest("hex");
    const policyPath = path.join(polDir, "policy.json");
    writeFileSync(policyPath, JSON.stringify({ configSha256: cfgSha, trustCommands: true }));
    const out = await runFixture(dir, { policyPath });
    assert.equal(out.overall, "PASS");
    assert.equal(out.result.checks.find((c) => c.id === "o").status, "PASS");
  } finally { cleanup(dir); cleanup(outside); cleanup(polDir); }
});

test("B0: a tampered config cannot self-grant outside-root reads (policy rejects first)", async () => {
  const dir = makeTempDir();
  const outside = makeTempDir();
  const polDir = makeTempDir();
  try {
    const secretPath = writeFile(outside, "outside.txt", `${CANARY}\n`);
    // Pin a DIFFERENT sha than the actual config: the policy must reject, and
    // the rejection path must run before any outside-root read is attempted.
    writeConfig(dir, {
      checks: [{ id: "o", type: "file-exists", path: secretPath, allowOutsideRoot: true }],
    });
    const policyPath = path.join(polDir, "policy.json");
    writeFileSync(policyPath, JSON.stringify({ configSha256: "0".repeat(64), trustCommands: true }));
    const out = await runFixture(dir, { policyPath });
    assert.equal(out.overall, "FAIL"); // policy violation -> FAIL, not error
    const blob = JSON.stringify(out.json);
    assert.ok(!blob.includes(CANARY));
    const check = out.result.checks.find((c) => c.id === "o");
    assert.equal(check.status, "UNVERIFIED"); // never executed
  } finally { cleanup(dir); cleanup(outside); cleanup(polDir); }
});

// ---- B1: JSON.parse file-content leak --------------------------------------

test("B1: --config at a non-JSON file leaks zero file bytes into stdout/stderr/JSON", async () => {
  const dir = makeTempDir();
  try {
    const secretPath = path.join(dir, "notjson.txt");
    writeFileSync(secretPath, `${CANARY}=AKIAIOSFODNN7EXAMPLE\nrest\n`);
    let stdout = "", stderr = "";
    const code = await main(["run", "--json", "--config", secretPath], {
      cwd: dir,
      stdout: (s) => { stdout += s; },
      stderr: (s) => { stderr += s; },
    });
    assert.equal(code, 2);
    const json = JSON.parse(stdout);
    assert.equal(json.overall, "ERROR");
    for (const channel of [stdout, stderr]) {
      assert.ok(!channel.includes(CANARY), `file bytes leaked: ${channel.slice(0, 300)}`);
      assert.ok(!channel.includes("AKIAIOSFODNN7EXAMPLE"), `file bytes leaked: ${channel.slice(0, 300)}`);
      assert.match(channel, /config is not valid JSON/);
    }
    // The V8 snippet ("Unexpected token 'Z', "ZXQ9canary"...") must be gone.
    assert.ok(!stdout.includes("Unexpected token"), stdout.slice(0, 300));
  } finally { cleanup(dir); }
});

test("B1: --policy at a non-JSON file leaks zero file bytes into stdout/stderr/JSON", async () => {
  const dir = makeTempDir();
  try {
    writeConfig(dir, { checks: [{ id: "a", type: "file-absent", path: "zzz.bin" }] });
    const secretPath = path.join(dir, "notjson.txt");
    writeFileSync(secretPath, `${CANARY}=AKIAIOSFODNN7EXAMPLE\nrest\n`);
    let stdout = "", stderr = "";
    const code = await main(["run", "--json", "--policy", secretPath], {
      cwd: dir,
      stdout: (s) => { stdout += s; },
      stderr: (s) => { stderr += s; },
    });
    assert.equal(code, 2);
    const json = JSON.parse(stdout);
    assert.equal(json.overall, "ERROR");
    for (const channel of [stdout, stderr]) {
      assert.ok(!channel.includes(CANARY), `file bytes leaked: ${channel.slice(0, 300)}`);
      assert.ok(!channel.includes("AKIAIOSFODNN7EXAMPLE"), `file bytes leaked: ${channel.slice(0, 300)}`);
      assert.match(channel, /policy file is not valid JSON/);
    }
    assert.ok(!stdout.includes("Unexpected token"), stdout.slice(0, 300));
  } finally { cleanup(dir); }
});

test("B1: runner-level config/policy parse errors are generic (defense in depth)", async () => {
  const dir = makeTempDir();
  const polDir = makeTempDir();
  try {
    const badCfg = path.join(dir, "bad.txt");
    writeFileSync(badCfg, `${CANARY}\n`);
    const out1 = await runFixture(dir, { configPath: badCfg });
    assert.equal(out1.overall, "ERROR");
    assert.equal(out1.fatal, "config error: config is not valid JSON");
    assert.ok(!JSON.stringify(out1.json).includes(CANARY));

    writeConfig(dir, { checks: [{ id: "a", type: "file-absent", path: "zzz.bin" }] });
    const badPol = path.join(polDir, "bad-policy.txt");
    writeFileSync(badPol, `${CANARY}\n`);
    const out2 = await runFixture(dir, { policyPath: badPol });
    assert.equal(out2.overall, "ERROR");
    assert.equal(out2.fatal, "policy error: policy file is not valid JSON");
    assert.ok(!JSON.stringify(out2.json).includes(CANARY));
  } finally { cleanup(dir); cleanup(polDir); }
});

// ---- M1: worktree temp-dir leak --------------------------------------------

// addDetachedWorktree uses os.tmpdir(), so pointing TMPDIR/TEMP/TMP at a
// dedicated private dir makes the leak assertion exact and immune to other
// suites' worktrees in the shared OS tmpdir.
function withPrivateTmp(fn) {
  return async () => {
    const privateTmp = makeTempDir();
    const keys = ["TMPDIR", "TEMP", "TMP"];
    const saved = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
    for (const k of keys) process.env[k] = privateTmp;
    try {
      await fn(privateTmp);
    } finally {
      for (const k of keys) {
        if (saved[k] === undefined) delete process.env[k];
        else process.env[k] = saved[k];
      }
      cleanup(privateTmp);
    }
  };
}

const wtDirs = (dir) => readdirSync(dir).filter((n) => n.startsWith("agent-verify-wt-"));

test("M1: a failed `git worktree add` removes its agent-verify-wt-* temp dir", withPrivateTmp(async (privateTmp) => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    const res = await addDetachedWorktree(dir, "no-such-ref-zzz");
    assert.equal(res.ok, false);
    assert.match(res.error, /./); // an error message exists
    assert.deepEqual(wtDirs(privateTmp), [], "leaked agent-verify-wt-* dir(s)");
  } finally { cleanup(dir); }
}));

test("M1 control: a successful worktree add returns the dir and removeWorktree cleans it", withPrivateTmp(async (privateTmp) => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    const res = await addDetachedWorktree(dir, "HEAD");
    assert.equal(res.ok, true, res.error);
    assert.ok(existsSync(res.path));
    await removeWorktree(dir, res.path);
    assert.ok(!existsSync(res.path));
    assert.deepEqual(wtDirs(privateTmp), []);
  } finally { cleanup(dir); }
}));
