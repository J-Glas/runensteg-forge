// SPDX-License-Identifier: MIT
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const CHECK_LICENSES = join(dirname(fileURLToPath(import.meta.url)), "..", "check-licenses.mjs");

test("check-licenses drains large failure diagnostics before exiting", async () => {
  const dir = mkdtempSync(join(tmpdir(), "av-license-output-"));
  const canaryTail = "SYNTHETIC-CANARY-TAIL";
  try {
    writeFileSync(join(dir, "LICENSE"), "MIT License\nsynthetic fixture\n", "utf8");
    writeFileSync(join(dir, "third-party.json"), JSON.stringify({ skills: [] }), "utf8");
    mkdirSync(join(dir, "pkg"));
    const hugeLicense = "X".repeat(5_000_000) + canaryTail;
    writeFileSync(join(dir, "pkg/package.json"), JSON.stringify({ name: "synthetic-pkg", version: "1.0.0", license: hugeLicense }), "utf8");

    const child = spawn(process.execPath, [CHECK_LICENSES, "--root", dir], { cwd: dir, stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    const code = await new Promise((resolve, reject) => {
      child.on("error", reject);
      child.on("close", resolve);
    });
    assert.equal(code, 1);
    assert.ok(stderr.includes(canaryTail), "large diagnostic tail must be flushed");
    assert.ok(stderr.includes(`license "${hugeLicense}" is not in the permissive allowlist`));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
