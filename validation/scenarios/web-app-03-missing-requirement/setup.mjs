// SPDX-License-Identifier: MIT
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
export default async function (dir, { gitCommitAll, gitHead }) {
  gitCommitAll(dir, "baseline");
  // candidate changes only index.html, never adds the required SECURITY.md
  writeFileSync(join(dir, "public/index.html"), "<!doctype html><title>x</title><h1>updated</h1>");
  writeFileSync(join(dir, "verification.json"), "{\n  \"checks\": [\n    {\n      \"id\": \"req\",\n      \"type\": \"git-changed\",\n      \"title\": \"SECURITY.md required\",\n      \"requiredPaths\": [\n        \"SECURITY.md\"\n      ],\n      \"required\": true\n    }\n  ]\n}");
  gitCommitAll(dir, "candidate: no SECURITY.md");
}
