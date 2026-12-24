// SPDX-License-Identifier: MIT
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
export default async function (dir, { gitCommitAll, gitHead }) {
  mkdirSync(join(dir, "dist"), { recursive: true });
  writeFileSync(join(dir, "dist/pinned.txt"), "DIFFERENT-CONTENT\n");
  writeFileSync(join(dir, "verification.json"), "{\n  \"checks\": [\n    {\n      \"id\": \"artifact\",\n      \"type\": \"artifact\",\n      \"title\": \"pinned artifact\",\n      \"path\": \"dist/pinned.txt\",\n      \"sha256\": \"0000000000000000000000000000000000000000000000000000000000000000\",\n      \"required\": true\n    }\n  ]\n}");
  gitCommitAll(dir, "tampered artifact");
}
