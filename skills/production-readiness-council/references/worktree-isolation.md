# Isolated remediation worktrees

Fix mode exists so remediation can happen **without touching the tree the user or another agent is
working in**.

## Flow

```
prc fix --project <repo> --invoked
  ├─ git worktree add -b prc/fix/<runId> ~/.agents/worktrees/prc/<project>/<runId> HEAD
  ├─ the audit runs inside the worktree (own state directory, own report)
  └─ plan written to <worktree>/.prc/plan.json plus readiness-report.md
```

The primary checkout is not modified. Each run records `fix.primaryHeadUnchanged`, computed by
comparing the primary repository's HEAD before and after the worktree was created.

## Applying a plan

```json
{
  "runId": "20261125-211500",
  "entries": [
    { "path": "SECURITY.md", "action": "create", "content": "..." },
    { "path": "package.json", "action": "replace",
      "expected": "<exact current content>", "content": "<new content>" }
  ]
}
```

Enforced by `applyPlan` in `scripts/lib/worktree.mjs`:

- the path must be relative and must resolve inside the worktree (`assertInside`);
- `.git/`, `node_modules/`, `.env*` and `.prc/` are refused;
- `create` refuses to overwrite an existing file;
- `replace` refuses unless the current content equals `expected`, so a stale plan cannot clobber a
  newer edit;
- an unknown action is a usage error, never a silent skip.

## Coordination

`coordinationLocks()` looks for a live lock from `engineering-health-audit`
(`~/.agents/audits/<slug>/.lock`), `git-publish-council` (`~/.agents/publications/<slug>/.lock`) or
a concurrent readiness run, and refuses fix mode instead of racing.

## Cleanup

`prc fix --list` lists the readiness worktrees; `prc fix --remove <path>` removes one
(`git worktree remove --force` + `git worktree prune`) and refuses any path outside
`~/.agents/worktrees/prc`.

## What fix mode never does

No push, no merge, no rebase, no tag, no release, no visibility change, no remote branch creation.
`--commit` commits on the worktree's local branch only so the user can review the diff; publishing
stays with `git-publish-council`.
