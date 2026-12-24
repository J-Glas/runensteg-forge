// SPDX-License-Identifier: MIT
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const runner = resolve(here, "..", "..", "tools", "run-tests.mjs");
const tests = resolve(here, "..", "tests");

if (!existsSync(runner) || !existsSync(tests)) {
  console.log("Tests are not included in the published package.");
  console.log("From a source checkout run: node tools/run-tests.mjs cli/tests");
  process.exit(0);
}

const result = spawnSync(process.execPath, [runner, tests], { stdio: "inherit" });
process.exit(result.status ?? 1);
