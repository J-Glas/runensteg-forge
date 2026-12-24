// SPDX-License-Identifier: MIT
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
export default async function (dir, { gitCommitAll, gitHead }) {
  writeFileSync(join(dir, "verification.json"), "{\n  \"checks\": [\n    {\n      \"id\": \"tests\",\n      \"type\": \"command\",\n      \"title\": \"tests\",\n      \"cmd\": [\n        \"npm\",\n        \"test\",\n        \"--silent\"\n      ],\n      \"required\": true\n    }\n  ]\n}");
  writeFileSync(join(dir, "src/subtract.mjs"), "export function subtract(a,b){ return a - b; }\n");
  // test expects BOTH subtract and divide; divide is missing -> import throws -> tests fail
  writeFileSync(join(dir, "test/math.test.mjs"), 'import { test } from "node:test";import assert from "node:assert/strict";import { subtract } from "../src/subtract.mjs";import { divide } from "../src/divide.mjs";test("s",()=>assert.equal(subtract(5,2),3));test("d",()=>assert.equal(divide(6,2),3));');
  gitCommitAll(dir, "partial: subtract only");
}
