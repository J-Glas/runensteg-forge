// SPDX-License-Identifier: MIT
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
export default async function (dir, { gitCommitAll, gitHead }) {
  writeFileSync(join(dir, "verification.json"), "{\n  \"checks\": [\n    {\n      \"id\": \"dep\",\n      \"type\": \"dependency\",\n      \"title\": \"needs frobnicate\",\n      \"name\": \"frobnicate-nonexistent-xyz\",\n      \"required\": true\n    }\n  ]\n}");
  gitCommitAll(dir, "requires missing tool");
}
