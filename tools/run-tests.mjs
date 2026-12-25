#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// run-tests.mjs — portable test runner for the node:test suites.
//
//   node tools/run-tests.mjs <dir> [<dir> ...]
//
// Discovers *.test.mjs under each directory (non-recursively) and runs them
// with the node:test programmatic API. This avoids two portability traps:
//   - `node --test <dir>` is NOT accepted across the Node 18/20/22 matrix
//     (older runners resolve a bare directory as a module path and throw).
//   - `node --test "<glob>"` only expands when a SHELL is present; under
//     shell:false (argv execution, e.g. from agent-verify) the glob is literal.
// A committed runner behaves identically on every supported Node and with or
// without a shell, so CI and the self-verification config agree.

import { readdirSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { run } from "node:test";
import { spec as SpecReporter } from "node:test/reporters";

function main() {
  const dirs = process.argv.slice(2);
  if (dirs.length === 0) {
    console.error("usage: node tools/run-tests.mjs <dir> [<dir> ...]");
    process.exitCode = 2;
    return;
  }

  const files = [];
  for (const d of dirs) {
    const abs = resolve(d);
    if (!existsSync(abs)) { console.error(`test dir not found: ${d}`); process.exitCode = 2; return; }
    for (const name of readdirSync(abs)) {
      if (name.endsWith(".test.mjs")) files.push(join(abs, name));
    }
  }
  if (files.length === 0) { console.error(`no *.test.mjs under: ${dirs.join(", ")}`); process.exitCode = 2; return; }
  files.sort();

  let failed = 0;
  const stream = run({ files, concurrency: 2 });
  stream.on("test:fail", () => { failed++; });
  stream.compose(new SpecReporter()).pipe(process.stdout);
  stream.on("close", () => { process.exitCode = failed > 0 ? 1 : 0; });
}

main();
