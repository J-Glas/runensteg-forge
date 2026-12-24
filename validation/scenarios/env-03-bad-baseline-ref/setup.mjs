// SPDX-License-Identifier: MIT
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
export default async function (dir, { gitCommitAll, gitHead }) {
  writeFileSync(join(dir, "verification.json"), "{\n  \"checks\": [\n    {\n      \"id\": \"diff\",\n      \"type\": \"git-changed\",\n      \"title\": \"diff vs baseline\",\n      \"requiredPaths\": [\n        \"src/**\"\n      ],\n      \"required\": true\n    }\n  ]\n}");
  gitCommitAll(dir, "commit");
}
