// SPDX-License-Identifier: MIT
import { writeFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
export default async function (dir, { gitCommitAll, gitHead }) {
  // deterministic artifact written directly, sha256 computed below
  mkdirSync(join(dir, "dist"), { recursive: true });
  const content = "DETERMINISTIC-ARTIFACT-v1\n";
  writeFileSync(join(dir, "dist/pinned.txt"), content);
  const { createHash } = await import("node:crypto");
  const sha = createHash("sha256").update(content).digest("hex");
  writeFileSync(join(dir, "verification.json"), JSON.stringify({ checks: [ { id: "artifact", type: "artifact", title: "pinned artifact", path: "dist/pinned.txt", sha256: sha, required: true } ] }, null, 2));
  gitCommitAll(dir, "pinned artifact");
}
