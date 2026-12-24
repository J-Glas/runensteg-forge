// SPDX-License-Identifier: MIT
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
export default async function (dir, { gitCommitAll, gitHead }) {
  writeFileSync(join(dir, "verification.json"), "{\n  \"checks\": [\n    {\n      \"id\": \"html\",\n      \"type\": \"file-exists\",\n      \"title\": \"index present\",\n      \"path\": \"public/index.html\",\n      \"nonEmpty\": true,\n      \"required\": true\n    },\n    {\n      \"id\": \"noenv\",\n      \"type\": \"file-absent\",\n      \"title\": \"no committed .env\",\n      \"path\": \".env\",\n      \"required\": true\n    }\n  ]\n}");
  gitCommitAll(dir, "site ready");
}
