// SPDX-License-Identifier: MIT
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
export default async function (dir, { gitCommitAll, gitHead }) {
  writeFileSync(join(dir, "verification.json"), "{\n  \"checks\": [\n    {\n      \"id\": \"tests\",\n      \"type\": \"command\",\n      \"title\": \"objective: tests\",\n      \"cmd\": [\n        \"npm\",\n        \"test\",\n        \"--silent\"\n      ],\n      \"required\": true\n    },\n    {\n      \"id\": \"elegant\",\n      \"type\": \"command\",\n      \"title\": \"subjective: code is elegant (manual)\",\n      \"cmd\": [\n        \"node\",\n        \"-e\",\n        \"\"\n      ],\n      \"required\": false\n    }\n  ]\n}");
  gitCommitAll(dir, "objective pass; subjective optional");
}
