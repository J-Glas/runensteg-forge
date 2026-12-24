# Tool reuse

This skill adds a decision layer; it does not re-implement git or the surrounding tools.

## Git plumbing (the whole integration engine)

| Command | Use |
|---|---|
| `rev-parse --show-toplevel`, `--absolute-git-dir`, `--abbrev-ref`, `--short` | repository identity, worktree identity, revision display |
| `worktree list --porcelain` | every worktree with `locked`/`prunable` reasons |
| `for-each-ref refs/heads` with `%1f`-separated fields | branch metadata in one call, no per-branch `log` |
| `rev-list --left-right --count a...b` | ahead/behind |
| `merge-base`, `merge-base --is-ancestor` | common ancestor, "already merged", fast-forward possible |
| `merge-tree --write-tree --name-only` | conflict detection without side effects |
| `diff --name-status -z`, `diff -U0` | changed files and per-line hunks for the semantic detectors |
| `worktree add -b`, `merge --ff`, `merge --abort`, `merge --ff-only` | the only write operations |
| `status --porcelain` | dirty detection for any worktree |

No third-party dependency, no node_modules, no install step. Node ≥ 20 standard library only.

## Neighbouring skills

| Skill | Relationship |
|---|---|
| `git-publish-council` | owns commits, pushes, secret scanning and release checks. This skill stops at a local integration branch; publishing is that skill's decision, taken separately. |
| `engineering-health-audit` | owns deep quality and security audits. This skill runs only the repository's existing gates, and only inside the integration worktree. |
| `production-readiness-council` | owns release hardening. Its worktree-isolation rules are the same ones this skill follows. |
| `codeguard` | rules apply when code is written; this skill writes no application code. |
| `ai-council` | used for decisions, not for plumbing. A merge that git says is clean needs no council; a semantic finding that needs a judgement does. |
| `codebase-insights` | measures code; orthogonal. |

## Deliberate non-uses

- No `git rerere`, no automatic conflict resolution, no merge drivers: a conflict is a
  decision, not a chore to be automated away.
- No `git worktree remove`, `worktree prune` or `branch -d` anywhere in the code base;
  `cleanup-plan` prints the commands for a human to consider.
- No remote, no credentials, no network: there is no code path that could push.
- No daemon, database or dashboard. State is `run.json` files under
  `~/.agents/worktree-integration/<repo>/runs/<id>/`.
