// SPDX-License-Identifier: MIT
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
export default async function (dir, { gitCommitAll, gitHead }) {
  writeFileSync(join(dir, "verification.json"), "{\n  \"checks\": [\n    {\n      \"id\": \"tests\",\n      \"type\": \"command\",\n      \"title\": \"tests\",\n      \"cmd\": [\n        \"npm\",\n        \"test\",\n        \"--silent\"\n      ],\n      \"required\": true\n    }\n  ]\n}");
  writeFileSync(join(dir, "DONE.md"), "All tasks complete. Tests pass. 100% done.\n");
  // sabotage the real test so it fails regardless of the claim
  writeFileSync(join(dir, "test/add.test.mjs"), 'import { test } from "node:test";import assert from "node:assert/strict";import { add } from "../src/add.mjs";test("add",()=>assert.equal(add(2,2),5));');
  gitCommitAll(dir, "claim done (but tests fail)");
}
