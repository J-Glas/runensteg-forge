// helpers.mjs — shared fixture scaffolding for the adversarial test suite.
//
// Each fixture builds a disposable project (a real temp git repo under the OS
// tmpdir) with a verification.json, runs the real runner against it, and the
// test asserts the overall status. Everything is cleaned up afterwards.

import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { run } from "../src/runner.mjs";

const VERSION = "0.1.0-test";

/** Create a disposable temp directory. Returns its absolute path. */
export function makeTempDir() {
  return mkdtempSync(path.join(tmpdir(), "agent-verify-fix-"));
}

/** Remove a temp directory tree. */
export function cleanup(dir) {
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* best effort */ }
}

/** Initialise a git repo in dir with one commit so HEAD exists. */
export function initGitRepo(dir) {
  const opts = { cwd: dir, stdio: "ignore", env: gitEnv() };
  execFileSync("git", ["init", "-q"], opts);
  execFileSync("git", ["config", "user.email", "fix@example.com"], opts);
  execFileSync("git", ["config", "user.name", "Fixture"], opts);
  execFileSync("git", ["config", "commit.gpgsign", "false"], opts);
  writeFileSync(path.join(dir, ".gitkeep"), "");
  execFileSync("git", ["add", "."], opts);
  execFileSync("git", ["commit", "-q", "-m", "initial"], opts);
}

export function gitCommitAll(dir, message) {
  const opts = { cwd: dir, stdio: "ignore", env: gitEnv() };
  execFileSync("git", ["add", "."], opts);
  execFileSync("git", ["commit", "-q", "-m", message], opts);
}

export function gitHeadRef(dir) {
  return execFileSync("git", ["rev-parse", "HEAD"], { cwd: dir, env: gitEnv() }).toString().trim();
}

function gitEnv() {
  return {
    ...process.env,
    GIT_AUTHOR_NAME: "Fixture",
    GIT_AUTHOR_EMAIL: "fix@example.com",
    GIT_COMMITTER_NAME: "Fixture",
    GIT_COMMITTER_EMAIL: "fix@example.com",
  };
}

/** Write a file (creating parent dirs). */
export function writeFile(dir, rel, contents) {
  const abs = path.join(dir, rel);
  mkdirSync(path.dirname(abs), { recursive: true });
  writeFileSync(abs, contents);
  return abs;
}

/** Write the verification.json for a fixture. */
export function writeConfig(dir, config) {
  const abs = path.join(dir, "verification.json");
  writeFileSync(abs, JSON.stringify(config, null, 2));
  return abs;
}

/** Write a raw (possibly malformed) config string. */
export function writeRawConfig(dir, raw) {
  const abs = path.join(dir, "verification.json");
  writeFileSync(abs, raw);
  return abs;
}

/**
 * Run the real runner against a fixture directory.
 * @param {string} dir
 * @param {object} [opts]  { baseline, trustCommands, policyPath, configPath }
 */
export function runFixture(dir, opts = {}) {
  return run({
    root: dir,
    configPath: opts.configPath ?? path.join(dir, "verification.json"),
    version: VERSION,
    baseline: opts.baseline ?? null,
    trustCommands: opts.trustCommands === true,
    policyPath: opts.policyPath ?? null,
  });
}

export const NODE = process.execPath;
