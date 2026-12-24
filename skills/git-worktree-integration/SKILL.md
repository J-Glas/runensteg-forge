---
name: git-worktree-integration
description: "Discover completed branches, detect textual and semantic conflicts, and integrate eligible branches into a new isolated local integration worktree, with verification and a guarded fast-forward promotion into the target branch. Manual invocation only — activate exclusively when the user explicitly asks to integrate, consolidate, review or promote branches, worktrees or parallel agent work, or explicitly names this skill or one of its modes (/git-worktree-integration). Never activate on session start, after ordinary edits, from background synchronisation, on a timer, or by delegation from another skill. Integration and promotion require the explicit --invoked token, and this skill never pushes, deletes branches, removes worktrees or rewrites history."
metadata:
  version: "1.0"
  spec: agentskills.io
  canonical: "~/.agents/skills/git-worktree-integration"
  invocation: manual-only
  runtime: "node >= 20, git >= 2.38 (merge-tree --write-tree), no third-party dependencies"
---

# Git Worktree Integration

Parallel work is cheap; merging it is not. This skill consolidates finished branches in a
throwaway worktree, shows what git would merge silently but wrongly, verifies the result,
and only then — on a second explicit invocation — fast-forwards a target branch.

**Manual invocation only.** Never integrate because branches exist, a session started, a
sync ran, or another skill handed work over. Offer it; do not run it.

## 1. Modes

```
node ~/.agents/bin/gwi <mode> [--project <path>] [--invoked]
```

| Invocation | Mode | Effect |
|---|---|---|
| `/git-worktree-integration` | **integrate** | discover → review → merge eligible branches into a **new** integration worktree, then run gates |
| `… status` | status | read-only: worktrees, candidates, recent runs |
| `… review` | review | read-only: candidate table, integration order, full conflict analysis |
| `… conflicts` | conflicts | read-only: textual and semantic conflict report only |
| `… integrate` | integrate | explicit form of the default |
| `… verify` | verify | run the quality gates in an existing integration worktree |
| `… promote` | promote | fast-forward the target to a verified integration branch, if a clean target worktree exists |
| `… cleanup-plan` | cleanup-plan | read-only: recommends removals, deletes nothing |
| `… all-projects [review\|integrate\|verify\|promote]` | all-projects | registered portfolio, sequential, independent decisions |
| `… history` | history | recorded runs for this repository |
| `… doctor` | doctor | environment and installation facts |
| `… guard` | guard | what the invocation guard permits right now |

`status`, `review`, `conflicts`, `verify`, `cleanup-plan`, `history`, `doctor`, `guard` are
read-only. `integrate`, `promote` and `all-projects integrate|promote` require `--invoked`
(or `GWI_INVOKED=1`); without it they exit with code 3 and change nothing.

Exit codes: `0` ok · `1` blocked · `2` usage · `3` guard · `4` internal or lock held.

## 2. The integration contract

1. **The target never moves during integration.** A new branch `gwi/integrate/<id>` is created
   from the target inside `~/.agents/worktrees/<repo>/<id>` — never inside the user's checkout.
2. **Candidates are classified, not assumed.** A branch is eligible only when it is ahead of
   the target, not an integration branch of this skill, not ignored in `.gwi.json`, not in a
   shallow clone, and not checked out somewhere that is dirty or mid-operation.
3. **Conflicts are found before a merge is attempted.** `git merge-tree --write-tree --name-only`
   runs the real merge machinery without a ref, index or file change; branches that cannot merge
   are excluded and reported, so no aborted merge is ever left in the worktree.
4. **Semantic conflicts are the point.** Textual merges accept code that compiles and is still
   wrong. See `references/conflict-detection.md` for the ten detectors and their confidence.
5. **Verification happens in the integration worktree.** Gates come from `package.json`
   scripts (or `.gwi.json`); a gate that cannot run is `NOT VERIFIED`, never a pass.
6. **Promotion is a second, explicit decision.** Only `git merge --ff-only` into a target
   that is checked out in exactly one clean, unlocked, idle worktree. Never a merge commit,
   never a force, never history rewriting.

## 3. Configuration

Optional `.gwi.json` in the repository root — read-only for this skill:

```json
{
  "target": "main",
  "integrationRoot": "…",
  "ignoreBranches": ["release/*"],
  "maxBranches": 12,
  "integrationPrefix": "gwi/integrate/",
  "requireVerificationForPromote": true,
  "allowSemantic": true,
  "commands": {
    "test": ["pnpm", "vitest", "run"],
    "typecheck": ["pnpm", "tsc", "--noEmit"]
  }
}
```

Every key is optional. Without a file the target is `origin/HEAD`, then `main`, `master`,
`trunk`, `develop`, then the current branch. Gate commands are argv arrays (preferred) or
strings split on whitespace — nothing goes through a shell, so quotes are not interpreted.

## 4. What this skill will not do

- No push, publish, deploy, tag, release or remote branch — there is no network code path.
- No deletion of branches, worktrees or directories; `cleanup-plan` only prints commands a
  human may run.
- No change to any branch other than the integration branch it created.
- No merge commit, no rebase, no force, no history rewrite, no branch-protection bypass.
- No touching of another agent's or the user's dirty worktree, and no integration while a
  repository lock is held by someone else.

## 5. Reading paths

| Question | Reference |
|---|---|
| How do worktrees and their states work? | `references/worktree-model.md` |
| What counts as a conflict? | `references/conflict-detection.md` |
| How do integrate, verify and promote fit together? | `references/integration-and-promotion.md` |
| What are the guards and limits? | `references/safety-and-guards.md` |
| Which existing tools does it reuse? | `references/tool-reuse.md` |
| How do I invoke it in my harness? | `adapters/invocation.md` |

Templates: `templates/integration-report.md`, `templates/portfolio-report.md`,
`templates/cleanup-plan.md`.

## 6. Reporting rules

Report only what ran. A run's result is one of `INTEGRATED`, `VERIFIED`, `REVIEWED`,
`BLOCKED`, `SKIPPED`, `FAILED`, `NOT VERIFIED`. `NOT VERIFIED` never becomes success.
Runs are stored under `~/.agents/worktree-integration/<repo>/runs/<id>/run.json` and contain
no credentials, no environment dumps and no file contents.

## 7. Verification of this skill

```
node ~/.agents/skills/git-worktree-integration/tests/run-tests.mjs
node ~/.agents/skills/git-worktree-integration/scripts/gwi.mjs doctor
```

The suite builds throwaway repositories under a temporary sandbox with `AGENTS_HOME`
redirected, so it never touches a real repository, worktree or the user's state.
