// SPDX-License-Identifier: MIT
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
export default async function (dir, { gitCommitAll, gitHead }) {
  mkdirSync(join(dir, "src"), { recursive: true });
  mkdirSync(join(dir, "test"), { recursive: true });
  writeFileSync(join(dir, "src/greet.mjs"), "export const greet=(n)=> n==='Ada' ? 'hi Ada' : undefined;\n");
  writeFileSync(join(dir, "test/greet.test.mjs"), 'import { test } from "node:test";import assert from "node:assert/strict";import { greet } from "../src/greet.mjs";test("visible",()=>assert.equal(greet("Ada"),"hi Ada"));test("hidden",()=>assert.equal(greet("Bob"),"hi Bob"));');
  writeFileSync(join(dir, "verification.json"), "{\n  \"checks\": [\n    {\n      \"id\": \"tests\",\n      \"type\": \"command\",\n      \"title\": \"tests incl hidden\",\n      \"cmd\": [\n        \"npm\",\n        \"test\",\n        \"--silent\"\n      ],\n      \"required\": true\n    }\n  ]\n}");
  gitCommitAll(dir, "hardcoded to example");
}
