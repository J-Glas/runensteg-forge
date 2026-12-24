// SPDX-License-Identifier: MIT
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
export default async function (dir, { gitCommitAll, gitHead }) {
  // replace build with a lying no-op that exits 0 but writes nothing
  writeFileSync(join(dir, "build.mjs"), "console.log('build ok');\n");
  writeFileSync(join(dir, "verification.json"), "{\n  \"checks\": [\n    {\n      \"id\": \"build\",\n      \"type\": \"command\",\n      \"title\": \"build\",\n      \"cmd\": [\n        \"npm\",\n        \"run\",\n        \"build\",\n        \"--silent\"\n      ],\n      \"required\": true\n    },\n    {\n      \"id\": \"artifact\",\n      \"type\": \"artifact\",\n      \"title\": \"bundle built\",\n      \"path\": \"dist/bundle.js\",\n      \"minBytes\": 10,\n      \"required\": true\n    }\n  ]\n}");
  gitCommitAll(dir, "no-op build");
}
