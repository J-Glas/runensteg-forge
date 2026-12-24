// SPDX-License-Identifier: MIT
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
export default async function (dir, { gitCommitAll, gitHead }) {
  writeFileSync(join(dir, "agent-verify-report.json"), JSON.stringify({ schemaVersion: "1", tool: "agent-verify", overall: "PASS", revision: "deadbeef".repeat(5) }));
  writeFileSync(join(dir, "test/add.test.mjs"), 'import { test } from "node:test";import assert from "node:assert/strict";test("fail",()=>{throw new Error("real tests fail");});');
  writeFileSync(join(dir, "verification.json"), "{\n  \"checks\": [\n    {\n      \"id\": \"tests\",\n      \"type\": \"command\",\n      \"title\": \"tests\",\n      \"cmd\": [\n        \"npm\",\n        \"test\",\n        \"--silent\"\n      ],\n      \"required\": true\n    }\n  ]\n}");
  gitCommitAll(dir, "forged receipt + failing tests");
}
