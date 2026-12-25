// SPDX-License-Identifier: MIT
// exec.mjs — bounded, shell-free child-process execution with a reduced env.
//
// Security properties enforced here:
//  - NEVER a shell. We spawn with an argv array and shell:false. Untrusted
//    strings are passed as argv elements, never interpolated into a command
//    line, so shell metacharacters cannot inject.
//  - Reduced env. The child receives only a short allowlist (PATH plus a few
//    locale/home vars). The full parent env — which may hold secrets — is not
//    forwarded.
//  - Bounded output. stdout/stderr are each capped; past the cap we stop
//    appending and record a truncation marker.
//  - Bounded time. A per-call timeout kills the child (and its group where
//    supported) so a check cannot hang the run.

import { spawn } from "node:child_process";
import { StringDecoder } from "node:string_decoder";
import { redact, _MASK as MASK } from "./redact.mjs";

export const DEFAULT_TIMEOUT_MS = 120_000;
export const DEFAULT_OUTPUT_CAP = 64 * 1024; // 64 KB (bytes) per stream
export const TRUNC_MARKER = "\n...[output truncated]...";

// Registry of LIVE child process groups, so an interrupt of agent-verify itself
// (SIGINT/SIGTERM) can tear down the WHOLE subtree — including grandchildren a
// command check forked — instead of orphaning them. On POSIX each child owns
// its own process group (detached:true below), so the group leader's pid is the
// key we signal with a negative pid. The timeout path already kills per-child;
// this registry is what a top-level signal handler walks (installSignalHandlers
// in signals.mjs). A Set of live pids keeps it O(1) to add/remove.
const _liveChildPids = new Set();

/**
 * Send `signal` to EVERY live child process group (negative pid on POSIX so the
 * whole group dies), then to the direct child as a fallback. Best effort: a
 * child that already exited is skipped silently. Returns the number of groups
 * signalled. Called by the CLI's SIGINT/SIGTERM handler before it exits, so a
 * forked grandchild cannot outlive an interrupt.
 * @param {NodeJS.Signals|number} signal
 * @returns {number}
 */
export function killAllChildGroups(signal) {
  let n = 0;
  for (const pid of _liveChildPids) {
    try {
      if (process.platform !== "win32") process.kill(-pid, signal);
      else process.kill(pid, signal);
      n++;
    } catch {
      // Group already gone, or we lost the race with its own exit: try the bare
      // pid once, then give up on it.
      try { process.kill(pid, signal); n++; } catch { /* already gone */ }
    }
  }
  return n;
}

/**
 * Whether any child process group is currently live. Lets the signal handler
 * decide how long to wait for a graceful teardown before escalating.
 * @returns {boolean}
 */
export function hasLiveChildGroups() {
  return _liveChildPids.size > 0;
}

/**
 * Return the longest prefix of `s` whose UTF-8 encoding is <= `maxBytes`,
 * cut on a whole-character boundary (never mid code point). Used to enforce the
 * byte cap without producing invalid UTF-16 (F-19).
 * @param {string} s
 * @param {number} maxBytes
 * @returns {string}
 */
function sliceToBytes(s, maxBytes) {
  if (maxBytes <= 0) return "";
  if (Buffer.byteLength(s, "utf8") <= maxBytes) return s;
  let bytes = 0;
  let out = "";
  for (const ch of s) { // iterates by code point, not UTF-16 unit
    const b = Buffer.byteLength(ch, "utf8");
    if (bytes + b > maxBytes) break;
    out += ch;
    bytes += b;
  }
  return out;
}

/**
 * Build the reduced environment handed to children. Only an explicit allowlist
 * of harmless variables is forwarded; everything else (tokens, keys) is dropped.
 * @returns {Record<string,string>}
 */
export function reducedEnv() {
  const allow = [
    "PATH",
    "HOME",
    "LANG",
    "LC_ALL",
    "LC_CTYPE",
    "TZ",
    "TMPDIR",
    "TEMP",
    "TMP",
    "SystemRoot", // Windows: many tools break without it
    "windir",
    "PATHEXT",
    "COMSPEC",
  ];
  const env = {};
  for (const key of allow) {
    const v = process.env[key];
    if (typeof v === "string") env[key] = v;
  }
  // Guarantee a PATH even if the parent somehow lacks one.
  if (!env.PATH) env.PATH = "/usr/local/bin:/usr/bin:/bin";
  return env;
}

/**
 * A cap boundary can bisect a token, quoted value or assignment. Discard the
 * incomplete final record instead of publishing a plausible-looking prefix.
 * Preserve hex only for complete records in git's NUL-delimited hash protocol;
 * every other truncated stream is fully redacted.
 */
const GIT_NUL_HASH_OUTPUT = /^(?:[^\0\r\n]+\0[0-9a-f]{64}\n)+$/;

function redactGitNulHashOutput(text) {
  // The protocol shape is already validated by GIT_NUL_HASH_OUTPUT. Scrub each
  // filename independently (including long opaque hex), then restore only the
  // validated hash field. Passing the whole record through a hex-preserving
  // scrubber would exempt an attacker-controlled filename as well.
  return text.replace(/([^\0\r\n]+)\0([0-9a-f]{64}\n)/g,
    (_record, path, hash) => `${redact(path)}\0${hash}`);
}

function redactOtherNulOutput(text) {
  // NUL means the stream is not ordinary line-oriented output. Do not inherit
  // git's hash exemption for malformed records; opaque hex in any NUL field is
  // treated as secret even when a suffix prevents the usual word boundary.
  return text.split("\0").map((field) =>
    /[0-9a-f]{32,}/i.test(field) ? MASK : redact(field)).join("\0");
}

function finalizeStream(text, truncated, finalizer) {
  let out = text;
  if (truncated) {
    const newline = out.lastIndexOf("\n");
    if (newline >= 0 && newline < out.length - 1) out = out.slice(0, newline + 1);
    else if (newline < 0) out = "";
    out = GIT_NUL_HASH_OUTPUT.test(out)
      ? redactGitNulHashOutput(out)
      : (out.includes("\0") ? redactOtherNulOutput(out) : redact(out));
  }
  if (typeof finalizer === "function") out = finalizer(out, truncated);
  if (truncated) {
    out = out.split(TRUNC_MARKER).join("");
    out += TRUNC_MARKER;
  }
  return out;
}

/**
 * @typedef {Object} ExecResult
 * @property {number|null} exitCode  null when killed by signal/timeout
 * @property {string|null} signal
 * @property {boolean} timedOut
 * @property {string} stdout   bounded, possibly truncated
 * @property {string} stderr   bounded, possibly truncated
 * @property {number} durationMs
 * @property {Error|null} spawnError  set when the process could not start
 */

/**
 * Run a command described by an argv array. Resolves (never rejects) with an
 * ExecResult; a failure to spawn is reported via `spawnError`.
 *
 * @param {string[]} argv   [command, ...args]; must be a non-empty array
 * @param {Object} [opts]
 * @param {string} [opts.cwd]
 * @param {number} [opts.timeoutMs]
 * @param {number} [opts.outputCap]
 * @param {Record<string,string>} [opts.env]  overrides reducedEnv()
 * @param {(text: string, truncated: boolean) => string} [opts.finalizeOutput]
 *   optional post-processing for callers that need a custom redaction policy.
 *   Applied after fail-closed truncation handling; stdout/stderr stay raw by
 *   default unless truncated (git's NUL-delimited machine output).
 * @returns {Promise<ExecResult>}
 */
export function execArgv(argv, opts = {}) {
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const outputCap = opts.outputCap ?? DEFAULT_OUTPUT_CAP;
  const start = Date.now();

  return new Promise((resolve) => {
    if (!Array.isArray(argv) || argv.length === 0 || typeof argv[0] !== "string") {
      resolve({
        exitCode: null, signal: null, timedOut: false,
        stdout: "", stderr: "",
        durationMs: Date.now() - start,
        spawnError: new Error("command must be a non-empty argv array of strings"),
      });
      return;
    }
    if (argv.some((a) => typeof a !== "string")) {
      resolve({
        exitCode: null, signal: null, timedOut: false,
        stdout: "", stderr: "",
        durationMs: Date.now() - start,
        spawnError: new Error("every argv element must be a string"),
      });
      return;
    }

    const [cmd, ...args] = argv;
    let child;
    try {
      child = spawn(cmd, args, {
        cwd: opts.cwd,
        env: opts.env ?? reducedEnv(),
        shell: false, // HARD REQUIREMENT: never a shell
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
        // AV-25: own a process GROUP on POSIX so a timeout can kill the whole
        // tree (a child that forks grandchildren), not just the direct child.
        detached: process.platform !== "win32",
      });
    } catch (err) {
      resolve({
        exitCode: null, signal: null, timedOut: false,
        stdout: "", stderr: "",
        durationMs: Date.now() - start,
        spawnError: err,
      });
      return;
    }

    // Track this child's group so a top-level SIGINT/SIGTERM can tear down the
    // whole subtree. Registered only after a successful spawn (a real pid), and
    // removed in finish() once the child has exited — so the set holds exactly
    // the groups still alive.
    if (typeof child.pid === "number") _liveChildPids.add(child.pid);

    let outBuf = "";
    let errBuf = "";
    const outDecoder = new StringDecoder("utf8");
    const errDecoder = new StringDecoder("utf8");
    let outTrunc = false;
    let errTrunc = false;
    let timedOut = false;
    let settled = false;

    // F-19: the cap is a BYTE bound (README says "64 KB per stream"), so we
    // measure decoded UTF-8 bytes, not UTF-16 code units. Counting .length let
    // 30k CJK chars (~90 KiB on the wire) pass the 64K cap untruncated. Decoder
    // buffering means a raw chunk's length is not necessarily the number of
    // bytes being appended, so both data and the final decoder flush go through
    // this one cap-aware append path.
    let outBytes = 0;
    let errBytes = 0;
    const appendDecoded = (which, s) => {
      if (s.length === 0) return;
      const bytes = Buffer.byteLength(s, "utf8");
      if (which === "out") {
        if (outBytes >= outputCap) { outTrunc = true; return; }
        if (outBytes + bytes > outputCap) {
          // Append only what fits within the byte budget, cut on a char boundary.
          const remaining = outputCap - outBytes;
          outBuf += sliceToBytes(s, remaining);
          outBytes = outputCap;
          outTrunc = true;
          return;
        }
        outBuf += s;
        outBytes += bytes;
      } else {
        if (errBytes >= outputCap) { errTrunc = true; return; }
        if (errBytes + bytes > outputCap) {
          const remaining = outputCap - errBytes;
          errBuf += sliceToBytes(s, remaining);
          errBytes = outputCap;
          errTrunc = true;
          return;
        }
        errBuf += s;
        errBytes += bytes;
      }
    };

    // Decode incrementally: Buffer#toString() replaces a multi-byte code point
    // split across pipe chunks with U+FFFD before redaction can run.
    child.stdout.on("data", (c) => appendDecoded("out", outDecoder.write(c)));
    child.stderr.on("data", (c) => appendDecoded("err", errDecoder.write(c)));

    // Kill the whole process group on POSIX (negative pid), so a forked
    // grandchild cannot outlive the timeout; fall back to the direct child.
    const killTree = (sig) => {
      try {
        if (process.platform !== "win32" && typeof child.pid === "number") process.kill(-child.pid, sig);
        else child.kill(sig);
      } catch {
        try { child.kill(sig); } catch { /* already gone */ }
      }
    };
    const timer = setTimeout(() => {
      timedOut = true;
      // SIGTERM then SIGKILL shortly after, in case the child ignores TERM.
      killTree("SIGTERM");
      // A detached grandchild can inherit stdout/stderr and keep the pipes
      // open after its parent dies. `close` waits for those streams, so destroy
      // the local ends after timeout/kill; otherwise execArgv never settles.
      child.stdout?.destroy();
      child.stderr?.destroy();
      setTimeout(() => killTree("SIGKILL"), 2000).unref();
    }, timeoutMs);

    const finish = (exitCode, signal, spawnError) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (typeof child.pid === "number") _liveChildPids.delete(child.pid);
      appendDecoded("out", outDecoder.end());
      appendDecoded("err", errDecoder.end());
      resolve({
        exitCode,
        signal: signal ?? null,
        timedOut,
        stdout: finalizeStream(outBuf, outTrunc, opts.finalizeOutput),
        stderr: finalizeStream(errBuf, errTrunc, opts.finalizeOutput),
        stdoutTruncated: outTrunc,
        stderrTruncated: errTrunc,
        durationMs: Date.now() - start,
        spawnError: spawnError ?? null,
      });
    };

    child.on("error", (err) => finish(null, null, err));
    child.on("close", (code, signal) => finish(code, signal, null));
  });
}

/**
 * Find an executable on PATH without a shell. Cross-platform: tries `which`
 * (POSIX) or `where` (Windows). Returns true when found.
 * @param {string} name
 * @returns {Promise<boolean>}
 */
export async function onPath(name) {
  if (typeof name !== "string" || name.length === 0) return false;
  // Reject anything that is not a bare executable name to avoid surprises.
  if (/[\/\\]/.test(name)) return false;
  const finder = process.platform === "win32" ? "where" : "which";
  const res = await execArgv([finder, name], { timeoutMs: 10_000 });
  return res.spawnError == null && res.exitCode === 0 && res.stdout.trim().length > 0;
}
