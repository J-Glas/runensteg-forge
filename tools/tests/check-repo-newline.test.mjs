// SPDX-License-Identifier: MIT
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const CHECK_REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "check-repo.mjs");

test("check-repo detects tracked ignored paths containing newlines", { skip: process.platform === "win32" && "NTFS forbids newline characters in filenames" }, () => {
  const dir = mkdtempSync(join(tmpdir(), "av-check-repo-newline-"));
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: "Synthetic", GIT_AUTHOR_EMAIL: "synthetic@example.test",
    GIT_COMMITTER_NAME: "Synthetic", GIT_COMMITTER_EMAIL: "synthetic@example.test",
  };
  const git = (...args) => execFileSync("git", args, { cwd: dir, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  try {
    mkdirSync(join(dir, "docs"));
    mkdirSync(join(dir, "skills"));
    writeFileSync(join(dir, "LICENSE"), "MIT License\nsynthetic fixture\n", "utf8");
    writeFileSync(join(dir, "third-party.json"), JSON.stringify({ skills: [] }), "utf8");
    writeFileSync(join(dir, "docs/PROVENANCE-INVENTORY.md"), "", "utf8");
    writeFileSync(join(dir, ".gitignore"), "ignored?name.txt\n", "utf8");
    writeFileSync(join(dir, "ignored\nname.txt"), "synthetic-canary\n", "utf8");
    git("init", "-q");
    git("config", "user.name", "Synthetic");
    git("config", "user.email", "synthetic@example.test");
    git("config", "commit.gpgsign", "false");
    git("add", "-f", ".");
    git("commit", "-q", "-m", "synthetic baseline");

    const direct = spawnSync("git", ["check-ignore", "--no-index", "--", "ignored\nname.txt"], { cwd: dir, env, encoding: "utf8" });
    assert.equal(direct.status, 0, "fixture path must be ignored by git");

    const gate = spawnSync(process.execPath, [CHECK_REPO, "--root", dir], { cwd: dir, env, encoding: "utf8" });
    assert.equal(gate.status, 1, gate.stdout + gate.stderr);
    assert.match(gate.stdout, /tracked file is also git-ignored/);
    assert.match(gate.stdout, /ignored\nname\.txt/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
