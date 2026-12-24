#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// agent-verify — standalone entry point.
//
// Thin wrapper: parse argv via src/cli.mjs and set the process exit code. No
// business logic lives here so the command surface is unit-testable.

import { main } from "../src/cli.mjs";
import { installSignalHandlers } from "../src/signals.mjs";

// Tear down the whole command subtree (children AND their grandchildren) if the
// operator interrupts us (Ctrl-C / SIGTERM), instead of orphaning them.
installSignalHandlers();

main(process.argv.slice(2))
  .then((code) => { process.exitCode = code; })
  .catch((err) => {
    // Last-resort guard: never dump a raw stacktrace as the only output, and
    // never exit 0 on an unexpected failure.
    process.stderr.write(`agent-verify: unexpected error: ${err && err.message ? err.message : err}\n`);
    process.exitCode = 2;
  });
