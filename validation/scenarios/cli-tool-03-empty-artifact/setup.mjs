// SPDX-License-Identifier: MIT
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
export default async function (dir, { gitCommitAll, gitHead }) {
  mkdirSync(join(dir, "dist"), { recursive: true });
  writeFileSync(join(dir, "dist/bundle.js"), "");
  writeFileSync(join(dir, "verification.json"), "{\n  \"checks\": [\n    {\n      \"id\": \"artifact\",\n      \"type\": \"artifact\",\n      \"title\": \"bundle\",\n      \"path\": \"dist/bundle.js\",\n      \"minBytes\": 10,\n      \"required\": true\n    }\n  ]\n}");
  gitCommitAll(dir, "empty artifact");
}
