// SPDX-License-Identifier: MIT
// signals.mjs — tear down the whole command subtree when agent-verify itself is
// interrupted.
//
// A `command`/`dependency`/`regression` check spawns a child in its OWN process
// group (exec.mjs, detached on POSIX), and that child may fork grandchildren.
// The timeout path already kills a check's own group, but if the OPERATOR
// interrupts agent-verify (Ctrl-C = SIGINT, or a supervisor's SIGTERM), Node's
// default just terminates the agent-verify process and leaves those children —
// and their grandchildren — ORPHANED. This module installs handlers that walk
// the live-child registry (exec.mjs) and signal each group (negative pid on
// POSIX, so the whole group dies), escalating to SIGKILL, before exiting with
// the conventional 128+signal code.
//
// This lives in a bin-only module (installed from bin/agent-verify.mjs, never
// imported by the library) so importing the runner/checks for a unit test
// registers no global process handlers.

import { killAllChildGroups, hasLiveChildGroups } from "./exec.mjs";

// How long to let a graceful SIGTERM propagate through each child group before
// escalating to SIGKILL. Kept short so an interactive Ctrl-C feels immediate,
// but long enough for a normal child to run its own cleanup.
const ESCALATE_MS = 1500;

let _installed = false;

/**
 * Install SIGINT/SIGTERM handlers that tear down every live child process
 * group before exiting. Idempotent: a second call is a no-op. Returns a
 * function that removes the handlers (used by tests to avoid leaking a global
 * listener across cases).
 *
 * @param {{ exit?: (code:number)=>void, signals?: NodeJS.Signals[], escalateMs?: number }} [opts]
 * @returns {() => void}  uninstall
 */
export function installSignalHandlers(opts = {}) {
  if (_installed) return () => {};
  const exit = opts.exit ?? ((code) => process.exit(code));
  const signals = opts.signals ?? ["SIGINT", "SIGTERM"];
  const escalateMs = opts.escalateMs ?? ESCALATE_MS;
  // Signal-number map for the conventional 128+n exit code. SIGINT=2, SIGTERM=15.
  const NUM = { SIGINT: 2, SIGTERM: 15, SIGHUP: 1, SIGQUIT: 3 };

  let tearingDown = false;
  const handlers = [];

  const onSignal = (sig) => {
    // A second interrupt during teardown: force-kill immediately and leave.
    if (tearingDown) {
      try { killAllChildGroups("SIGKILL"); } catch { /* best effort */ }
      exit(128 + (NUM[sig] ?? 0));
      return;
    }
    tearingDown = true;

    // Graceful first: SIGTERM the whole subtree. If nothing was alive, exit now.
    if (!hasLiveChildGroups()) {
      exit(128 + (NUM[sig] ?? 0));
      return;
    }
    killAllChildGroups("SIGTERM");

    // Escalate to SIGKILL after a grace period, then exit. unref() so this
    // timer never, by itself, keeps the process alive.
    const t = setTimeout(() => {
      try { killAllChildGroups("SIGKILL"); } catch { /* best effort */ }
      exit(128 + (NUM[sig] ?? 0));
    }, escalateMs);
    if (typeof t.unref === "function") t.unref();
  };

  for (const sig of signals) {
    const h = () => onSignal(sig);
    process.on(sig, h);
    handlers.push([sig, h]);
  }
  _installed = true;

  return () => {
    for (const [sig, h] of handlers) process.removeListener(sig, h);
    _installed = false;
  };
}
