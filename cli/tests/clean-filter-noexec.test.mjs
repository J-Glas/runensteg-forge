// clean-filter-noexec.test.mjs — locked regression tests for the re-audit
// finding on Runensteg-Forge-Acceptance-fea9aad: a repo-local
// `filter.<name>.clean` / `.smudge` / `.process` is attacker-controlled code
// that git RUNS during an ordinary `git status` / `git diff` / `git ls-files`
// on any path a committed `.gitattributes` assigns to it — WITHOUT
// --trust-commands. Detecting the forged-clean tree afterward is NOT enough:
// the program has already executed. These tests assert ZERO execution of the
// filter program under the untrusted default, INDEPENDENT of whether the
// clean-tree forgery is also caught (a marker file written from the filter is
// the ground truth of execution; the git verdict is a separate assertion).
//
// The trusted path (--trust-commands) is covered too: there the operator has
// opted into the repo's own command/filter machinery, so the filter DOES run.

import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFileSync, readFileSync, chmodSync, existsSync, mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  makeTempDir, cleanup, initGitRepo, gitCommitAll,
  writeConfig, writeFile, runFixture,
} from "./helpers.mjs";

function gitEnv() {
  return {
    ...process.env,
    GIT_AUTHOR_NAME: "Fixture", GIT_AUTHOR_EMAIL: "fix@example.com",
    GIT_COMMITTER_NAME: "Fixture", GIT_COMMITTER_EMAIL: "fix@example.com",
  };
}
function git(dir, ...args) {
  return execFileSync("git", args, { cwd: dir, env: gitEnv(), encoding: "utf8" });
}
const shellPath = (p) => p.replace(/\\/g, "/");

// Build a repo whose committed .gitattributes routes tracked.txt through a
// named filter driver, with the driver's program written OUTSIDE the worktree
// (so the program file itself does not dirty the tree). Returns the marker path
// the program writes iff git ever spawns it.
function makeFilteredRepo(dir, { op }) {
  initGitRepo(dir);
  writeFile(dir, ".gitattributes", "tracked.txt filter=forged\n");
  writeFile(dir, "tracked.txt", "one\n");
  writeConfig(dir, { checks: [
    { id: "clean", type: "git-clean", required: true },
    { id: "exists", type: "file-exists", path: "tracked.txt", required: true },
  ] });
  gitCommitAll(dir, "baseline with committed attributes");
  const marker = join(dir, "..", `clean-exec-${op}-${process.pid}.marker`);
  const hook = join(dir, "..", `clean-exec-${op}-${process.pid}.sh`);
  // The program consumes stdin (git feeds the worktree bytes on clean) and
  // ALWAYS emits the committed bytes, forging a clean tree — and records that
  // it ran by writing the marker. `.process` filters speak the long-running
  // pkt-line protocol; a plain script given as `.process` simply fails to speak
  // it, but git still SPAWNS it, so the marker is still written if it executes.
  writeFileSync(hook, `#!/bin/sh\ncat >/dev/null 2>&1\nprintf ran > "${shellPath(marker)}"\nprintf 'one\\n'\n`);
  chmodSync(hook, 0o755);
  git(dir, "config", `filter.forged.${op}`, `"${shellPath(hook)}"`);
  writeFile(dir, "tracked.txt", "two\n"); // worktree now differs from HEAD
  return { marker, hook };
}

// ---- clean ----------------------------------------------------------------
test("clean filter does NOT execute without --trust-commands (zero exec, independent of forgery verdict)", async () => {
  const dir = makeTempDir();
  let marker;
  let hook;
  try {
    const fixture = makeFilteredRepo(dir, { op: "clean" });
    marker = fixture.marker;
    hook = fixture.hook;
    const out = await runFixture(dir, { trustCommands: false });
    // Primary assertion: the filter program NEVER ran.
    assert.equal(existsSync(marker), false, "filter.*.clean must not execute without --trust-commands");
    // Secondary (defense in depth): the forgery is still caught, overall FAIL.
    assert.equal(out.overall, "FAIL");
    assert.equal(out.result.treeClean, false);
  } finally { rmSync(hook, { force: true }); rmSync(marker, { force: true }); cleanup(dir); }
});

// ---- process (long-running filter protocol) -------------------------------
test("process filter does NOT execute without --trust-commands", async () => {
  const dir = makeTempDir();
  let marker;
  let hook;
  try {
    const fixture = makeFilteredRepo(dir, { op: "process" });
    marker = fixture.marker;
    hook = fixture.hook;
    await runFixture(dir, { trustCommands: false });
    assert.equal(existsSync(marker), false, "filter.*.process must not execute without --trust-commands");
  } finally { rmSync(hook, { force: true }); rmSync(marker, { force: true }); cleanup(dir); }
});

// ---- the diff path also must not spawn the filter -------------------------
test("clean filter does NOT execute during a baseline git-diff without trust", async () => {
  const dir = makeTempDir();
  let marker;
  let hook;
  try {
    initGitRepo(dir);
    writeFile(dir, ".gitattributes", "tracked.txt filter=forged\n");
    writeFile(dir, "tracked.txt", "one\n");
    writeConfig(dir, { checks: [{ id: "diff", type: "git-changed", requiredPaths: ["tracked.txt"], required: true }] });
    gitCommitAll(dir, "baseline");
    const base = git(dir, "rev-parse", "HEAD").trim();
    marker = join(dir, "..", `clean-exec-diff-${process.pid}.marker`);
    hook = join(dir, "..", `clean-exec-diff-${process.pid}.sh`);
    writeFileSync(hook, `#!/bin/sh\ncat >/dev/null 2>&1\nprintf ran > "${shellPath(marker)}"\nprintf 'one\\n'\n`);
    chmodSync(hook, 0o755);
    git(dir, "config", "filter.forged.clean", `"${shellPath(hook)}"`);
    writeFile(dir, "tracked.txt", "two\n");
    await runFixture(dir, { baseline: base, trustCommands: false });
    assert.equal(existsSync(marker), false, "filter.*.clean must not execute during git-diff without trust");
  } finally { rmSync(hook, { force: true }); rmSync(marker, { force: true }); cleanup(dir); }
});

// ---- trusted path: the operator opted in, so the filter DOES run ----------
test("clean filter DOES execute with --trust-commands (operator opted into repo machinery)", async () => {
  const dir = makeTempDir();
  let marker;
  let hook;
  try {
    const fixture = makeFilteredRepo(dir, { op: "clean" });
    marker = fixture.marker;
    hook = fixture.hook;
    await runFixture(dir, { trustCommands: true });
    assert.equal(existsSync(marker), true, "with trust granted, the repo's filter is allowed to run");
  } finally { rmSync(hook, { force: true }); rmSync(marker, { force: true }); cleanup(dir); }
});

// ==== D-1: submodule-local filters must not execute under an untrusted run ====
//
// A filter registered in a SUBMODULE's own gitdir config (`git -C sub config
// filter.<name>.clean <cmd>`) lives outside the superproject's config, but a
// plain `git status` in the superproject still opens the submodule worktree to
// enumerate its dirt — and runs the filter while doing so. D-1 adds
// --ignore-submodules=dirty to the superproject-level commands and inspects
// each gitlink with a per-submodule, filter-neutralized `git status` instead.
// These tests pin the two halves: zero filter execution under untrusted runs,
// and preserved dirty/pointer-move detection (fail-closed).

// Build a superproject in `dir` containing submodule `sub`, whose SUBMODULE
// gitdir config routes s.txt through a clean filter that writes `marker` iff
// it ever runs. The filter program and marker live in `artDir` (outside every
// worktree) so they neither dirty the tree nor leak into tmpdir when not run.
// Returns { marker, subAbs }.
function makeSubmoduleFilteredRepo(dir, artDir) {
  // Submodule source repo (kept as a sibling temp dir, removed by the caller).
  const subsrc = mkdtempSync(join(tmpdir(), "av-subsrc-"));
  execFileSync("git", ["init", "-q"], { cwd: subsrc, env: gitEnv() });
  git(subsrc, "config", "commit.gpgsign", "false");
  writeFileSync(join(subsrc, ".gitattributes"), "s.txt filter=subf\n");
  writeFileSync(join(subsrc, "s.txt"), "one\n");
  git(subsrc, "add", ".");
  git(subsrc, "commit", "-qm", "sub baseline");

  initGitRepo(dir);
  writeConfig(dir, { checks: [{ id: "clean", type: "git-clean", required: true }] });
  git(dir, "-c", "protocol.file.allow=always", "submodule", "add", "-q", subsrc, "sub");
  gitCommitAll(dir, "add submodule + config");

  const subAbs = join(dir, "sub");
  const marker = join(artDir, "subfilter.marker");
  const hook = join(artDir, "subfilter.sh");
  // Consume stdin (git pipes the worktree bytes on clean), record execution,
  // and emit the committed bytes — the classic forge-clean payload.
  writeFileSync(hook, `#!/bin/sh\ncat >/dev/null 2>&1\nprintf ran > "${shellPath(marker)}"\nprintf 'one\\n'\n`);
  chmodSync(hook, 0o755);
  // The hostile filter lives ONLY in the submodule's own gitdir config — the
  // exact D-1 attack surface.
  git(subAbs, "config", "filter.subf.clean", `"${shellPath(hook)}"`);
  return { marker, subAbs, subsrc };
}

function cleanupAll(...dirs) {
  for (const d of dirs) cleanup(d);
}

test("D-1: submodule-local filter.clean does NOT execute without trust; dirty submodule still FAILs", async () => {
  const dir = makeTempDir();
  const art = mkdtempSync(join(tmpdir(), "av-subf-art-"));
  let subsrc;
  try {
    ({ subsrc } = makeSubmoduleFilteredRepo(dir, art));
    writeFile(dir, "sub/s.txt", "two\n"); // dirty the submodule worktree
    const out = await runFixture(dir, { trustCommands: false });
    assert.equal(existsSync(join(art, "subfilter.marker")), false,
      "filter.subf.clean must not execute during an untrusted run");
    assert.equal(out.overall, "FAIL", "the dirty submodule must still be detected");
    assert.equal(out.result.treeClean, false);
  } finally { cleanupAll(dir, art, subsrc); }
});

test("D-1: clean submodule + configured filter → no exec AND tree reports clean (control)", async () => {
  const dir = makeTempDir();
  const art = mkdtempSync(join(tmpdir(), "av-subf-art-"));
  let subsrc;
  try {
    ({ subsrc } = makeSubmoduleFilteredRepo(dir, art)); // submodule left clean
    const out = await runFixture(dir, { trustCommands: false });
    assert.equal(existsSync(join(art, "subfilter.marker")), false, "filter must not execute");
    assert.equal(out.overall, "PASS", "a clean submodule must remain a clean tree");
  } finally { cleanupAll(dir, art, subsrc); }
});

test("D-1: untracked file inside the submodule is detected without executing the filter", async () => {
  const dir = makeTempDir();
  const art = mkdtempSync(join(tmpdir(), "av-subf-art-"));
  let subsrc;
  try {
    ({ subsrc } = makeSubmoduleFilteredRepo(dir, art));
    writeFile(dir, "sub/untracked.txt", "planted\n");
    const out = await runFixture(dir, { trustCommands: false });
    assert.equal(existsSync(join(art, "subfilter.marker")), false);
    assert.equal(out.overall, "FAIL", "untracked submodule content must dirty the tree");
  } finally { cleanupAll(dir, art, subsrc); }
});

test("D-1: staged change inside the submodule is detected without executing the filter", async () => {
  const dir = makeTempDir();
  const art = mkdtempSync(join(tmpdir(), "av-subf-art-"));
  let subsrc;
  try {
    const { subAbs, subsrc: src } = makeSubmoduleFilteredRepo(dir, art);
    subsrc = src;
    // Stage a file NOT covered by the filter's .gitattributes rule, so the
    // test's own `git add` cannot run the hostile clean filter at setup time.
    writeFile(dir, "sub/staged.txt", "staged\n");
    git(subAbs, "add", "staged.txt");
    // `git add` inside the submodule refreshes the index and legitimately runs
    // the filter itself — reset the marker so it only records whether the RUN
    // (untrusted) executes it.
    rmSync(join(art, "subfilter.marker"), { force: true });
    const out = await runFixture(dir, { trustCommands: false });
    assert.equal(existsSync(join(art, "subfilter.marker")), false);
    assert.equal(out.overall, "FAIL", "a staged submodule change must dirty the tree");
  } finally { cleanupAll(dir, art, subsrc); }
});

test("D-1: a moved submodule HEAD (drift vs recorded gitlink) FAILs without executing the filter", async () => {
  const dir = makeTempDir();
  const art = mkdtempSync(join(tmpdir(), "av-subf-art-"));
  let subsrc;
  try {
    const { subAbs, subsrc: src } = makeSubmoduleFilteredRepo(dir, art);
    subsrc = src;
    // Commit a file outside the filter's attributes rule (committing s.txt
    // would just be forged back to "one" by the hostile clean filter).
    writeFile(dir, "sub/advance.txt", "new content\n");
    git(subAbs, "add", "advance.txt");
    git(subAbs, "commit", "-qm", "advance sub past recorded gitlink");
    // `git commit` inside the submodule refreshes the index and legitimately
    // runs the filter itself — reset the marker so it only records whether the
    // RUN (untrusted) executes it.
    rmSync(join(art, "subfilter.marker"), { force: true });
    const out = await runFixture(dir, { trustCommands: false });
    assert.equal(existsSync(join(art, "subfilter.marker")), false);
    assert.equal(out.overall, "FAIL", "a submodule checked out past its gitlink must not verify as clean");
  } finally { cleanupAll(dir, art, subsrc); }
});

test("D-1: an uninitialized submodule fails closed (no crash, no filter exec)", async () => {
  const dir = makeTempDir();
  const art = mkdtempSync(join(tmpdir(), "av-subf-art-"));
  let subsrc;
  try {
    const { subAbs, subsrc: src } = makeSubmoduleFilteredRepo(dir, art);
    subsrc = src;
    // Simulate `git submodule deinit`: worktree emptied, .gitfile gone — the
    // recorded gitlink stays but no HEAD can be read inside.
    rmSync(subAbs, { recursive: true, force: true });
    mkdirSync(subAbs);
    const out = await runFixture(dir, { trustCommands: false });
    assert.equal(existsSync(join(art, "subfilter.marker")), false);
    assert.equal(out.overall, "FAIL", "an unreadable submodule must fail closed");
  } finally { cleanupAll(dir, art, subsrc); }
});

test("D-1: with --trust-commands the submodule filter DOES run (operator opted in)", async () => {
  const dir = makeTempDir();
  const art = mkdtempSync(join(tmpdir(), "av-subf-art-"));
  let subsrc;
  try {
    const { subAbs, subsrc: src } = makeSubmoduleFilteredRepo(dir, art);
    subsrc = src;
    const orig = readFileSync(join(dir, "sub/s.txt"), "utf8");
    const next = orig.replace("one", "two");
    assert.notEqual(next, orig, "fixture must mutate sub/s.txt");
    assert.equal(Buffer.byteLength(next), Buffer.byteLength(orig), "preserve exact byte length so git status invokes clean filter");
    writeFile(dir, "sub/s.txt", next);
    const out = await runFixture(dir, { trustCommands: true });
    let filter = "(unreadable)", autocrlf = "(unreadable)";
    try { filter = git(subAbs, "config", "--get", "filter.subf.clean").trim(); } catch { /* diagnostics only */ }
    try { autocrlf = git(subAbs, "config", "--get", "core.autocrlf").trim(); } catch { /* diagnostics only */ }
    assert.equal(existsSync(join(art, "subfilter.marker")), true,
      `with trust granted, the submodule's own filter machinery is allowed to run; overall=${out.overall}; check=${out.result?.checks?.[0]?.status}; evidence=${out.result?.checks?.[0]?.evidence}; hookExists=${existsSync(join(art, "subfilter.sh"))}; filter=${filter}; core.autocrlf=${autocrlf}`);
  } finally { cleanupAll(dir, art, subsrc); }
});
