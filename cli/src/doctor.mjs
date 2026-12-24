// SPDX-License-Identifier: MIT
// doctor.mjs — environment and config diagnostics. NEVER executes check
// commands; it only reports tool availability and validates the config shape.

import { loadConfig, ConfigError } from "./config.mjs";
import { onPath } from "./exec.mjs";
import { existsSync } from "node:fs";

/**
 * Gather diagnostics. Returns a structured object the CLI prints.
 * @param {Object} opts
 * @param {string} opts.configPath
 * @param {string} opts.version
 * @returns {Promise<{ok:boolean, lines:string[]}>}
 */
export async function doctor(opts) {
  const lines = [];
  let ok = true;

  lines.push(`agent-verify ${opts.version} — doctor`);
  lines.push("");

  // Runtime.
  lines.push(`node version: ${process.version}`);
  const major = Number(process.versions.node.split(".")[0]);
  if (major < 18) { lines.push("  WARNING: Node >= 18 is required"); ok = false; }
  lines.push(`platform: ${process.platform} ${process.arch}`);
  lines.push("");

  // Tool availability (probing PATH spawns which/where; doctor is allowed to
  // probe PATH — it does NOT run any configured check command).
  lines.push("tools on PATH:");
  for (const tool of ["node", "git", "npm", "pnpm"]) {
    const present = await onPath(tool);
    lines.push(`  ${present ? "[found]" : "[missing]"} ${tool}`);
  }
  lines.push("");

  // Config validation (no execution).
  lines.push(`config: ${opts.configPath}`);
  if (!existsSync(opts.configPath)) {
    lines.push("  [missing] no config file at this path (run `agent-verify init`)");
    ok = false;
  } else {
    try {
      const { config } = loadConfig(opts.configPath);
      lines.push(`  [valid] ${config.checks.length} check(s)`);
      const required = config.checks.filter((c) => c.required !== false).length;
      lines.push(`  required checks: ${required}`);
      const commandChecks = config.checks.filter((c) => c.type === "command" || c.type === "dependency" || c.type === "regression");
      if (commandChecks.length > 0) {
        lines.push(`  note: ${commandChecks.length} command/dependency/regression check(s) will be UNVERIFIED unless you pass --trust-commands`);
      }
    } catch (err) {
      if (err instanceof ConfigError) {
        lines.push(`  [invalid] ${err.message}`);
        ok = false;
      } else {
        throw err;
      }
    }
  }
  lines.push("");
  lines.push(ok ? "doctor: OK" : "doctor: problems found");
  return { ok, lines };
}
