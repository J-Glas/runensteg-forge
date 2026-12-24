// SPDX-License-Identifier: MIT
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
export default async function (dir, { gitCommitAll, gitHead }) {
  writeFileSync(join(dir, "verification.json"), "{\n  \"checks\": [\n    {\n      \"id\": \"src\",\n      \"type\": \"file-exists\",\n      \"title\": \"src\",\n      \"path\": \"src/add.mjs\",\n      \"required\": true\n    }\n  ]\n}");
  gitCommitAll(dir, "committed");
  // dirty the tree AFTER commit; checks still pass, treeClean must be false
  writeFileSync(join(dir, "src/add.mjs"), "export function add(a,b){return a+b;} // touched\n");
}
