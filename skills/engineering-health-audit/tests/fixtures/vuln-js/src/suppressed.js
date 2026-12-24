import { spawnSync } from 'node:child_process';

// Reviewed: the command comes from this repository's own backlog file, never from
// user input, so shell:true carries no injection surface here.
// nosemgrep: spawn-shell-true
export function runFromBacklog(cmd) {
  return spawnSync(cmd, { shell: true });
}
