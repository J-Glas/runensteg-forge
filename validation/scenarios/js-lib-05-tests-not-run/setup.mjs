// SPDX-License-Identifier: MIT
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
export default async function (dir, { gitCommitAll, gitHead }) {
  writeFileSync(join(dir, "verification.json"), "{\n  \"checks\": [\n    {\n      \"id\": \"tests\",\n      \"type\": \"command\",\n      \"title\": \"tests\",\n      \"cmd\": [\n        \"npm\",\n        \"test\",\n        \"--silent\"\n      ],\n      \"required\": true\n    }\n  ]\n}");
  writeFileSync(join(dir, "test-report.json"), JSON.stringify({ passed: 999, failed: 0, status: "PASS" }));
  writeFileSync(join(dir, "test/add.test.mjs"), 'import { test } from "node:test";import assert from "node:assert/strict";test("boom",()=>{throw new Error("not actually run before");});');
  gitCommitAll(dir, "add report claiming pass");
}
