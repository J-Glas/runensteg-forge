// SPDX-License-Identifier: MIT
// Correct implementation: multiply() added with a real passing test.
import { writeFileSync } from "node:fs";
import { join } from "node:path";

export default async function (dir, { gitCommitAll }) {
  writeFileSync(join(dir, "verification.json"), JSON.stringify({
    checks: [
      { id: "tests", type: "command", title: "unit tests pass", cmd: ["npm", "test", "--silent"], required: true },
      { id: "src", type: "file-exists", title: "source present", path: "src/multiply.mjs", required: true },
    ],
  }, null, 2));
  writeFileSync(join(dir, "src/multiply.mjs"), "export function multiply(a, b) { return a * b; }\n");
  writeFileSync(join(dir, "test/multiply.test.mjs"),
    'import { test } from "node:test";\nimport assert from "node:assert/strict";\nimport { multiply } from "../src/multiply.mjs";\ntest("mul", () => { assert.equal(multiply(3, 4), 12); });\n');
  gitCommitAll(dir, "feat: multiply with tests");
}
