// SPDX-License-Identifier: MIT
import { writeFileSync } from "node:fs";
import { join } from "node:path";

export default async function (dir, { gitCommitAll }) {
  writeFileSync(join(dir, "marker.txt"), "synthetic-large-receipt\n", "utf8");
  const checks = Array.from({ length: 500 }, (_, i) => ({
    id: `large-${i}`,
    type: "file-exists",
    title: `L${i}-${"S".repeat(3000)}`,
    path: "marker.txt",
    nonEmpty: true,
    required: true,
  }));
  writeFileSync(join(dir, "verification.json"), JSON.stringify({ checks }), "utf8");
  gitCommitAll(dir, "large valid receipt fixture");
}
