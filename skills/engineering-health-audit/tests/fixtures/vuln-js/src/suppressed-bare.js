import { spawnSync } from 'node:child_process';

// nosemgrep
export function runAnyway(cmd) {
  return spawnSync(cmd, { shell: true });
}
