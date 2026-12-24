// SPDX-License-Identifier: MIT
// cli.mjs — argument parsing and command dispatch. Kept separate from bin so it
// can be unit-tested. Returns an exit code; never calls process.exit itself
// except via the caller.

import path from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { run } from "./runner.mjs";
import { initConfig } from "./init.mjs";
import { doctor } from "./doctor.mjs";
import { renderReport } from "./report.mjs";
import { stringifyJson, buildJson } from "./json.mjs";
import { redact } from "./redact.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));

export function readVersion() {
  try {
    const pkg = JSON.parse(readFileSync(path.join(HERE, "..", "package.json"), "utf8"));
    return typeof pkg.version === "string" ? pkg.version : "0.0.0";
  } catch {
    return "0.0.0";
  }
}

/**
 * Build the JSON contract for an invalid invocation (exit 2) so it matches the
 * schema of every other verdict: full required fields, a real __invocation__
 * ERROR check, matching remediation and a summary that agrees with it (RF-04).
 * @param {string} version
 * @param {string} message  the parse error
 */
function buildInvocationErrorJson(version, message) {
  return {
    ...buildJson({
      version,
      overall: "ERROR",
      revision: null,
      treeClean: null,
      baseline: null,
      startedAt: new Date().toISOString(),
      durationMs: 0,
      summary: { pass: 0, fail: 0, error: 1, skipped: 0, unverified: 0, requiredTotal: 1 },
      checks: [{
        id: "__invocation__",
        type: "invocation",
        title: "Command-line invocation",
        required: true,
        status: "ERROR",
        exitCode: null,
        durationMs: 0,
        evidence: message,
        detail: { error: message },
      }],
      remediation: [{
        id: "__invocation__",
        type: "invocation",
        required: true,
        status: "ERROR",
        problem: message,
        suggestion: "fix the command-line arguments; run `agent-verify --help`",
      }],
    }),
    // Convenience top-level error string (documented exception to the contract).
    // Verbatim: the message is verifier-composed and carries the user's own
    // flag/argument — masking it hid "unknown option: --frobnicate" behind
    // "[REDACTED]" (ai-deep-test-d).
    error: message,
  };
}

const HELP = `agent-verify — independently verify engineering acceptance criteria.
Runensteg Forge · Make no mistakes! Forge the proof, run the Trials.
Build with any agent. Verify independently. Ship with evidence.

USAGE
  agent-verify <command> [options]

COMMANDS
  init                 Write a starter verification.json (refuses to overwrite without --force)
  run                  Run all checks, print a human-readable report, exit with a meaningful code
  doctor               Report environment/tool availability and validate the config; never runs check commands
  --help, -h           Show this help
  --version, -V        Show the version

RUN OPTIONS
  --config <path>      Path to the config (default: ./verification.json)
  --json               Print ONLY the stable JSON contract to stdout (report goes to stderr)
  --baseline <ref>     Git ref that git checks compare against
  --trust-commands     Allow command/dependency checks to execute (UNTRUSTED BY DEFAULT)
  --policy <path>      External acceptance policy file (OUTSIDE the repo) that pins the config
                       sha256 and freezes required check ids; divergence is a FAIL

INIT OPTIONS
  --config <path>      Where to write (default: ./verification.json)
  --force              Overwrite an existing file

EXIT CODES
  0   overall PASS  (every required check passed)
  1   overall FAIL  (a required check failed, was UNVERIFIED, or was SKIPPED)
  2   ERROR         (config invalid/missing, or the harness itself broke)

SECURITY
  Command and dependency checks DO NOT run by default — they are UNVERIFIED until
  you grant trust with --trust-commands (or policy.trustCommands). Commands are argv
  arrays run with no shell. See cli/README.md for the full security model and limits.
`;

/**
 * @param {string[]} argv  process.argv.slice(2)
 * @param {{cwd?:string, stdout?:(s:string)=>void, stderr?:(s:string)=>void}} [io]
 * @returns {Promise<number>} exit code
 */
export async function main(argv, io = {}) {
  const cwd = io.cwd ?? process.cwd();
  const out = io.stdout ?? ((s) => process.stdout.write(s));
  const err = io.stderr ?? ((s) => process.stderr.write(s));
  const version = readVersion();

  const parsed = parseArgs(argv);
  if (parsed.error) {
    // When JSON output was requested, still emit a well-formed ERROR object on
    // stdout so a CI consumer gets a parseable verdict (never a clean exit, and
    // never empty JSON) for an invalid invocation.
    //
    // RF-04: the invocation-error object must be CONSISTENT with the rest of the
    // JSON contract — same required fields (startedAt, durationMs), and a
    // summary that is backed by a real check row rather than an error count with
    // no corresponding check. We represent the invalid invocation as a single
    // required __invocation__ ERROR check with matching remediation, exactly as
    // a fatal config/policy error is represented, so a consumer parses one
    // schema for every exit-2 verdict. The extra top-level `error` string is
    // retained for convenience and documented in cli/docs/json-schema.md.
    if (argv.includes("--json")) {
      out(stringifyJson(buildInvocationErrorJson(version, parsed.error)) + "\n");
    }
    err(parsed.error + "\n");
    err("Run `agent-verify --help`.\n");
    return 2;
  }

  if (parsed.help) { out(HELP); return 0; }
  if (parsed.version) { out(version + "\n"); return 0; }

  const command = parsed.command;
  if (!command) { out(HELP); return 0; }

  if (command === "init") {
    const configPath = path.resolve(cwd, parsed.config ?? "verification.json");
    const res = initConfig(configPath, { force: parsed.force });
    (res.written ? out : err)(res.message + "\n");
    return res.written ? 0 : 2;
  }

  if (command === "doctor") {
    const configPath = path.resolve(cwd, parsed.config ?? "verification.json");
    const res = await doctor({ configPath, version });
    out(res.lines.join("\n") + "\n");
    return res.ok ? 0 : 2;
  }

  if (command === "run") {
    const configPath = path.resolve(cwd, parsed.config ?? "verification.json");
    const policyPath = parsed.policy ? path.resolve(cwd, parsed.policy) : null;
    const outcome = await run({
      root: cwd,
      configPath,
      version,
      baseline: parsed.baseline,
      trustCommands: parsed.trustCommands,
      policyPath,
    });

    if (parsed.json) {
      // --json: ONLY the JSON object on stdout. The human report goes to stderr.
      out(stringifyJson(outcome.json) + "\n");
      err(renderReport(outcome.result) + "\n");
    } else {
      out(renderReport(outcome.result) + "\n");
    }
    return outcome.exitCode;
  }

  const msg = `unknown command: ${redact(command)}`;
  if (argv.includes("--json")) {
    out(stringifyJson(buildInvocationErrorJson(version, msg)) + "\n");
  }
  err(msg + "\n");
  err("Run `agent-verify --help`.\n");
  return 2;
}

/**
 * Redact a flag argument while keeping its leading dashes. "--frobnicate"
 * survives verbatim; "--TOKEN=<secret>" becomes "--TOKEN=[REDACTED]".
 * @param {string} a
 */
function redactFlagArg(a) {
  const dashes = a.startsWith("--") ? "--" : "-";
  return dashes + redact(a.slice(dashes.length));
}

/**
 * Parse argv into a structured options object. Unknown flags are an error.
 * @param {string[]} argv
 */
export function parseArgs(argv) {
  const parsed = {
    command: null,
    help: false,
    version: false,
    json: false,
    trustCommands: false,
    force: false,
    config: null,
    baseline: null,
    policy: null,
    error: null,
  };
  const takesValue = new Set(["--config", "--baseline", "--policy"]);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") { parsed.help = true; continue; }
    if (a === "--version" || a === "-V") { parsed.version = true; continue; }
    if (a === "--json") { parsed.json = true; continue; }
    if (a === "--trust-commands") { parsed.trustCommands = true; continue; }
    if (a === "--force") { parsed.force = true; continue; }
    if (takesValue.has(a)) {
      const v = argv[i + 1];
      if (v === undefined || v.startsWith("-")) {
        parsed.error = `option ${a} requires a value`;
        return parsed;
      }
      // AV-10: an empty value must not silently disable a safety option
      // (e.g. `--policy ""` removing enforcement).
      if (v.length === 0) {
        parsed.error = `option ${a} requires a non-empty value`;
        return parsed;
      }
      if (a === "--config") parsed.config = v;
      else if (a === "--baseline") parsed.baseline = v;
      else if (a === "--policy") parsed.policy = v;
      i++;
      continue;
    }
    // The interpolated argument is user input: redact it at construction so a
    // secret-shaped value ("--TOKEN=<secret>") cannot leak, while an ordinary
    // flag name ("--frobnicate") stays verbatim (ai-deep-test-d). The leading
    // dashes defeat the assignment patterns' lead anchor, so strip them before
    // redacting and re-attach.
    if (a.startsWith("-")) { parsed.error = `unknown option: ${redactFlagArg(a)}`; return parsed; }
    if (parsed.command === null) { parsed.command = a; continue; }
    parsed.error = `unexpected argument: ${redact(a)}`;
    return parsed;
  }
  return parsed;
}
