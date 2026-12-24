const { execSync, execFile } = require("node:child_process");

export function extractArchive(file) {
  // interpolation into a shell command: the defect this fixture pins
  return execSync(`tar -xzf ${file}`);
}

export function extractArchiveSafely(file) {
  // fixed command, argument array: not a finding
  return execFile("tar", ["-xzf", file]);
}

export function listDirectory() {
  // fixed command, no variable: not a finding
  return execSync("ls -la");
}
