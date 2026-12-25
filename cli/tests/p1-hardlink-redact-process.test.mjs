// p1-hardlink-redact-process.test.mjs — regression tests for three P1 security
// fixes: hardlink root-confinement bypass, quadratic redaction scanning, and
// detached-grandchild stdio keeping an exec promise open after timeout.

import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { existsSync, linkSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";
import { makeTempDir, cleanup, writeFile, NODE } from "./helpers.mjs";
import { runChecks } from "../src/checks.mjs";
import { redact } from "../src/redact.mjs";
import { execArgv } from "../src/exec.mjs";

test("P1-1: an untrusted artifact hardlinked to outside-root bytes is rejected; ordinary files still pass", async () => {
  const dir = makeTempDir();
  const outside = makeTempDir();
  try {
    const canary = "hardlink-canary-outside-root";
    const outsidePath = writeFile(outside, "outside.txt", canary);
    linkSync(outsidePath, path.join(dir, "linked-artifact.txt"));
    writeFile(dir, "ordinary.txt", canary);
    const sha = createHash("sha256").update(canary).digest("hex");
    const res = await runChecks(
      {
        checks: [
          { id: "hardlink", type: "artifact", path: "linked-artifact.txt", sha256: sha, contains: canary },
          { id: "ordinary", type: "artifact", path: "ordinary.txt", sha256: sha, contains: canary },
        ],
      },
      { root: dir, baseline: null, trustCommands: false },
    );
    assert.equal(res[0].status, "ERROR");
    assert.match(res[0].evidence, /hardlink/i);
    assert.equal(res[0].detail.reason, "HARDLINK_UNVERIFIABLE");
    assert.equal(res[0].detail.sha256, undefined, "outside-root digest must not be disclosed");
    assert.equal(res[1].status, "PASS", "ordinary nlink=1 artifact files must keep passing");
  } finally { cleanup(dir); cleanup(outside); }
});

test("P1-2: redact stays linear for a 1 MiB repeated TOKEN input", () => {
  const input = "TOKEN".repeat(210_000); // 1,050,000 chars
  const start = performance.now();
  const out = redact(input);
  const durationMs = performance.now() - start;
  assert.equal(out, input);
  assert.ok(durationMs < 50, `redact took ${durationMs.toFixed(1)}ms for ~1 MiB`);
});

test("P1-3: a detached grandchild holding inherited stdio cannot block timeout completion", async (t) => {
  if (process.platform === "win32") {
    t.skip("POSIX detached process-group regression");
    return;
  }
  const dir = makeTempDir();
  const pidFile = path.join(dir, "grandchild.pid");
  try {
    const childScript = `
      const { spawn } = require("node:child_process");
      const fs = require("node:fs");
      const grandchild = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], {
        detached: true,
        stdio: "inherit",
      });
      fs.writeFileSync(${JSON.stringify(pidFile)}, String(grandchild.pid));
      grandchild.unref();
      setInterval(() => {}, 1000);
    `;
    const started = performance.now();
    const res = await execArgv([NODE, "-e", childScript], { timeoutMs: 100 });
    const durationMs = performance.now() - started;
    assert.equal(res.timedOut, true);
    assert.ok(durationMs < 1000, `execArgv took ${durationMs.toFixed(1)}ms to settle`);
  } finally {
    if (existsSync(pidFile)) {
      try { process.kill(Number(readFileSync(pidFile, "utf8")), "SIGKILL"); } catch { /* already gone */ }
    }
    cleanup(dir);
  }
});
