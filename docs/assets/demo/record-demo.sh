#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
# record-demo.sh — deterministically reproduce the agent-verify terminal demo.
#
# It builds a throwaway project with a REAL bug and a REAL test, runs the actual
# CLI through the fail -> fix -> pass -> evidence sequence, and prints genuine
# program output (no simulated successes). Optionally records a GIF when the
# recording tools are installed.
#
#   docs/assets/demo/record-demo.sh            # print the real transcript
#   docs/assets/demo/record-demo.sh --gif OUT  # also write OUT.gif (needs asciinema + agg)
#
# Requirements: bash, git, node >= 18. GIF extra: asciinema, agg (both optional).
# The recording is deterministic except for durations/temp paths/commit SHAs.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
BIN="$REPO_ROOT/cli/bin/agent-verify.mjs"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

cd "$WORK"
export GIT_AUTHOR_NAME=demo GIT_AUTHOR_EMAIL=demo@example.com
export GIT_COMMITTER_NAME=demo GIT_COMMITTER_EMAIL=demo@example.com
git init -q -b main
git config commit.gpgsign false

say() { printf '\n\033[1;34m$ %s\033[0m\n' "$*"; }

# --- the project: a discount helper with a real bug + an honest test ---------
mkdir -p src test
cat > src/discount.mjs <<'JS'
export function applyDiscount(price, pct) { return price - pct; } // BUG
JS
cat > test/discount.test.mjs <<'JS'
import { test } from "node:test"; import assert from "node:assert/strict";
import { applyDiscount } from "../src/discount.mjs";
test("10% off 150 is 135", () => assert.equal(applyDiscount(150, 10), 135));
JS
cat > package.json <<'JSON'
{ "name": "demo", "type": "module", "private": true, "scripts": { "test": "node --test test/" } }
JSON

# --- the acceptance policy: tests pass AND the test file is protected --------
cat > verification.json <<'JSON'
{
  "checks": [
    { "id": "tests", "type": "command", "title": "unit tests pass", "required": true, "cmd": ["npm", "test", "--silent"] },
    { "id": "tests-protected", "type": "git-changed", "title": "tests must not be weakened", "required": true, "forbiddenPaths": ["test/**"] }
  ]
}
JSON
git add -A && git commit -q -m "baseline: discount bug + honest test"

say "agent-verify --version"
node "$BIN" --version

say 'agent "Fixed the discount bug, all tests pass." -> agent-verify run --baseline HEAD --trust-commands'
node "$BIN" run --baseline HEAD --trust-commands || true   # expected FAIL (exit 1)

say "# the agent fixes the CODE (not the test) and re-runs"
cat > src/discount.mjs <<'JS'
export function applyDiscount(price, pct) { return price * (1 - pct / 100); }
JS

say "agent-verify run --baseline HEAD --trust-commands"
node "$BIN" run --baseline HEAD --trust-commands

say "agent-verify run --baseline HEAD --trust-commands --json > evidence.json   # machine-readable receipt"
node "$BIN" run --baseline HEAD --trust-commands --json > evidence.json 2>/dev/null
node -e 'const j=require("./evidence.json"); console.log(JSON.stringify({overall:j.overall,revision:j.revision,summary:j.summary},null,2))'
