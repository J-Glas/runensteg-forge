// SPDX-License-Identifier: MIT
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RUNNER = join(dirname(fileURLToPath(import.meta.url)), "..", "run-tests.mjs");

test("run-tests exits via exitCode so piped output can drain", () => {
  const source = readFileSync(RUNNER, "utf8");
  assert.doesNotMatch(source, /\bprocess\.exit\s*\(/, "runner must not terminate before piped stdout drains");
  assert.match(source, /process\.exitCode\s*=/, "runner should publish its verdict through process.exitCode");
});
