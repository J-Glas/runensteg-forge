# git-worktree-integration

Branches accumulate. This skill consolidates the finished ones in a throwaway worktree,
shows what git would merge silently but wrongly, verifies the result, and promotes only on a
second explicit invocation.

```
node ~/.agents/bin/gwi status            # read-only: branches, worktrees, runs
node ~/.agents/bin/gwi review            # read-only: candidates, order, conflicts
node ~/.agents/bin/gwi integrate --invoked
node ~/.agents/bin/gwi verify
node ~/.agents/bin/gwi promote --invoked
```

## What it guarantees

- The user's checkout is never moved, staged or merged into during integration.
- A new branch `gwi/integrate/<id>` in `~/.agents/worktrees/<repo>/<id>` receives the merges.
- A branch that cannot merge is excluded before the merge is attempted, so nothing has to be
  cleaned up afterwards.
- Promotion is `git merge --ff-only` into a target that is checked out in exactly one clean,
  idle worktree. Divergence is reported, never forced.
- No push, no branch deletion, no worktree removal, no history rewrite — there is no code
  path for any of them.

## Layout

```
SKILL.md                 the manual-only skill, loaded on invocation
scripts/gwi.mjs          CLI: modes, guard, dispatch
scripts/lib/git.mjs      git plumbing, lock, discovery
scripts/lib/conflicts.mjs textual merge-tree matrix + ten semantic detectors
scripts/lib/plan.mjs     candidates, integration worktree, cleanup plan
scripts/lib/verify.mjs   gates, target readiness, fast-forward promotion
scripts/lib/report.mjs   Markdown renderers
scripts/lib/history.mjs  run records under ~/.agents/worktree-integration
references/              worktree model, conflict detection, integration/promotion, safety, tool reuse
templates/               integration report, portfolio report, cleanup plan
adapters/invocation.md   how to invoke it in each harness
tests/run-tests.mjs      31 behavioural tests in a throwaway sandbox
```

## Configuration (optional, `.gwi.json` in the repository root)

```json
{
  "target": "main",
  "ignoreBranches": ["release/*"],
  "maxBranches": 12,
  "commands": {
    "test": ["pnpm", "vitest", "run"],
    "typecheck": ["pnpm", "tsc", "--noEmit"]
  },
  "allowSemantic": true,
  "requireVerificationForPromote": true
}
```

Read-only for this skill; it is never written. Without the file the target is `origin/HEAD`,
then `main`, `master`, `trunk`, `develop`, then the current branch, and gates come from
`package.json` scripts (`typecheck`, `test`, `build`, `lint`).

Commands are argv arrays (preferred) or strings. A string is split on whitespace because no
command ever goes through a shell, so quotes are not interpreted: use the array form when an
argument contains a space.

## Tests

```
node tests/run-tests.mjs
```

The suite creates throwaway repositories under a temporary sandbox, redirects `AGENTS_HOME`
into it and disables git hooks, so no real repository, worktree or state directory is touched.
It covers the invocation guard, read-only modes, clean integration, skipped conflicts, each
semantic detector, dirty and busy worktrees, lock handling, promotion refusals, cleanup-plan
non-destruction, portfolio mode, JSON output and the absence of any remote interaction.

## Requirements

Node ≥ 20, git ≥ 2.38 (`merge-tree --write-tree`). No third-party dependencies, no install
step, no network.
