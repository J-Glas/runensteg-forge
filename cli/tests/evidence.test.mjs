// evidence.test.mjs — revision binding, clean-tree stamp, remediation packet.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  makeTempDir, cleanup, initGitRepo, gitCommitAll, gitHeadRef,
  writeFile, writeConfig, runFixture,
} from "./helpers.mjs";

test("report binds to HEAD revision and a clean-tree stamp", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "README.md", "hi");
    writeConfig(dir, { checks: [{ id: "r", type: "file-exists", title: "r", path: "README.md", required: true }] });
    gitCommitAll(dir, "add readme + config");
    const head = gitHeadRef(dir);
    const out = await runFixture(dir);
    assert.equal(out.json.revision, head, "revision must equal HEAD sha");
    assert.equal(out.json.treeClean, true, "committed tree must be reported clean");
  } finally {
    cleanup(dir);
  }
});

test("a dirty working tree is stamped treeClean=false (stale-evidence signal)", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "README.md", "hi");
    writeConfig(dir, { checks: [{ id: "r", type: "file-exists", title: "r", path: "README.md", required: true }] });
    gitCommitAll(dir, "commit");
    writeFile(dir, "README.md", "changed but not committed"); // dirty the tree
    const out = await runFixture(dir);
    assert.equal(out.json.treeClean, false, "an uncommitted change must mark the tree dirty");
  } finally {
    cleanup(dir);
  }
});

test("remediation packet lists non-PASS checks, required first, with a suggestion", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeConfig(dir, {
      checks: [
        { id: "ok", type: "file-exists", title: "present", path: "verification.json", required: true },
        { id: "missing", type: "file-exists", title: "absent", path: "nope.txt", required: true },
        { id: "opt", type: "file-exists", title: "opt absent", path: "also-nope.txt", required: false },
      ],
    });
    const out = await runFixture(dir);
    const rem = out.json.remediation;
    // the passing check is not in the packet
    assert.ok(!rem.some((r) => r.id === "ok"));
    // both failing ones are, required before optional
    assert.equal(rem[0].id, "missing");
    assert.equal(rem[0].required, true);
    assert.ok(rem[0].suggestion.length > 0);
    assert.ok(rem.some((r) => r.id === "opt" && r.required === false));
  } finally {
    cleanup(dir);
  }
});

test("a valid config produces an empty remediation packet (positive control)", async () => {
  const dir = makeTempDir();
  try {
    initGitRepo(dir);
    writeFile(dir, "ok.txt", "x");
    writeConfig(dir, { checks: [{ id: "ok", type: "file-exists", title: "ok", path: "ok.txt", required: true }] });
    const out = await runFixture(dir);
    assert.equal(out.json.overall, "PASS");
    assert.equal(out.json.remediation.length, 0);
  } finally {
    cleanup(dir);
  }
});
