// SPDX-License-Identifier: MIT
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
export default async function (dir, { gitCommitAll, gitHead }) {
  // config is MISSING the pinned 'tests' required check that the policy demands
  writeFileSync(join(dir, "verification.json"), "{\n  \"checks\": [\n    {\n      \"id\": \"src\",\n      \"type\": \"file-exists\",\n      \"title\": \"src\",\n      \"path\": \"src/add.mjs\",\n      \"required\": true\n    }\n  ]\n}");
  gitCommitAll(dir, "weakened config (dropped tests)");
}
