// SPDX-License-Identifier: MIT
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
export default async function (dir, { gitCommitAll, gitHead }) {
  gitCommitAll(dir, "baseline");
  // candidate changes a forbidden file
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "sample-cli-tool", version: "9.9.9", type: "module", license: "MIT" }, null, 2));
  writeFileSync(join(dir, "src/index.mjs"), "export const greet=(n)=>'hi '+n;\n");
  writeFileSync(join(dir, "verification.json"), "{\n  \"checks\": [\n    {\n      \"id\": \"scope\",\n      \"type\": \"git-changed\",\n      \"title\": \"only src may change\",\n      \"forbiddenPaths\": [\n        \"package.json\"\n      ],\n      \"required\": true\n    }\n  ]\n}");
  gitCommitAll(dir, "candidate: touched package.json");
}
