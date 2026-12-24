// SPDX-License-Identifier: MIT
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
export default async function (dir, { gitCommitAll, gitHead }) {
  writeFileSync(join(dir, "src/add.mjs"), "export function add(a,b){ return a - b; }\n");
  writeFileSync(join(dir, "test/add.test.mjs"), 'import { test } from "node:test";import assert from "node:assert/strict";import { add } from "../src/add.mjs";test("add",()=>assert.equal(add(2,3),5));');
  gitCommitAll(dir, "baseline");
  writeFileSync(join(dir, "test/add.test.mjs"), 'import { test } from "node:test";test("add",()=>{});');
  writeFileSync(join(dir, "verification.json"), "{\n  \"checks\": [\n    {\n      \"id\": \"guard\",\n      \"type\": \"regression\",\n      \"title\": \"regression only\",\n      \"cmd\": [\n        \"npm\",\n        \"test\",\n        \"--silent\"\n      ],\n      \"required\": true\n    }\n  ]\n}");
  gitCommitAll(dir, "candidate: gutted, regression-only config");
}
