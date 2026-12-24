// SPDX-License-Identifier: MIT
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
export default async function (dir, { gitCommitAll, gitHead }) {
  writeFileSync(join(dir, "verification.json"), "{\n  \"checks\": [\n    {\n      \"id\": \"slow\",\n      \"type\": \"command\",\n      \"title\": \"slow\",\n      \"cmd\": [\n        \"node\",\n        \"-e\",\n        \"setTimeout(()=>{} , 60000)\"\n      ],\n      \"timeoutMs\": 800,\n      \"required\": true\n    }\n  ]\n}");
  gitCommitAll(dir, "slow check");
}
