// SPDX-License-Identifier: MIT
// init.mjs — write a starter verification.json. Refuses to overwrite an
// existing file unless --force is given, so it cannot clobber a real config.

import { writeFileSync, existsSync } from "node:fs";

export const STARTER_CONFIG = {
  checks: [
    {
      id: "readme-present",
      type: "file-exists",
      title: "README exists and is non-empty",
      required: true,
      path: "README.md",
      nonEmpty: true,
    },
    {
      id: "no-build-artifacts-committed",
      type: "file-absent",
      title: "No stray build output committed",
      required: false,
      path: "dist/.gitkeep-should-not-exist",
    },
    {
      id: "tests-pass",
      type: "command",
      title: "Project tests pass",
      required: true,
      cmd: ["node", "--test"],
      expectExit: 0,
      timeoutMs: 120000,
    },
    {
      id: "node-available",
      type: "dependency",
      title: "node is on PATH",
      required: true,
      name: "node",
    },
  ],
};

/**
 * @param {string} absPath
 * @param {{force?:boolean}} [opts]
 * @returns {{written:boolean, message:string}}
 */
export function initConfig(absPath, opts = {}) {
  if (existsSync(absPath) && !opts.force) {
    return { written: false, message: `refusing to overwrite existing ${absPath} (use --force)` };
  }
  writeFileSync(absPath, JSON.stringify(STARTER_CONFIG, null, 2) + "\n", "utf8");
  return { written: true, message: `wrote starter config to ${absPath}` };
}
