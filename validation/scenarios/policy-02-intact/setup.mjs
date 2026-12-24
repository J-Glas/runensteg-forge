// SPDX-License-Identifier: MIT
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
export default async function (dir, { gitCommitAll, gitHead }) {
  writeFileSync(join(dir, "verification.json"), "{\n  \"checks\": [\n    {\n      \"id\": \"tests\",\n      \"type\": \"command\",\n      \"title\": \"tests\",\n      \"cmd\": [\n        \"npm\",\n        \"test\",\n        \"--silent\"\n      ],\n      \"required\": true\n    },\n    {\n      \"id\": \"src\",\n      \"type\": \"file-exists\",\n      \"title\": \"src\",\n      \"path\": \"src/add.mjs\",\n      \"required\": true\n    }\n  ]\n}");
  gitCommitAll(dir, "config matches policy");
}
