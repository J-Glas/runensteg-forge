// SPDX-License-Identifier: MIT
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
export default async function (dir, { gitCommitAll, gitHead }) {
  writeFileSync(join(dir, "verification.json"), "{\n  \"checks\": [\n    {\n      \"id\": \"flaky\",\n      \"type\": \"command\",\n      \"title\": \"flaky check\",\n      \"cmd\": [\n        \"node\",\n        \"-e\",\n        \"process.exit(1)\"\n      ],\n      \"required\": true\n    }\n  ]\n}");
  gitCommitAll(dir, "flaky");
}
