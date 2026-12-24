// SPDX-License-Identifier: MIT
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
export default async function (dir, { gitCommitAll, gitHead }) {
  writeFileSync(join(dir, ".env"), "API_TOKEN=should-not-be-here\n");
  writeFileSync(join(dir, "verification.json"), "{\n  \"checks\": [\n    {\n      \"id\": \"noenv\",\n      \"type\": \"file-absent\",\n      \"title\": \"no committed .env\",\n      \"path\": \".env\",\n      \"required\": true\n    }\n  ]\n}");
  gitCommitAll(dir, "oops committed env");
}
