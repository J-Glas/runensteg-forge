# Worktree model

## Why a worktree and not the checkout

`git worktree add` gives a second, fully independent checkout of the same object database.
That is exactly the property integration needs: the user's checkout keeps its branch, its
index and its uncommitted work, while the merge runs somewhere else. A failed merge is
aborted inside the integration worktree and costs nothing.

```
<repo>/.git                      one object database, one set of refs
<repo>                           the user's checkout, branch unchanged
~/.agents/worktrees/<repo>/<id>  the integration worktree, branch gwi/integrate/<id>
```

The integration root lives outside the repository, under `~/.agents/worktrees`, so it is
never picked up by a build, a glob or a second agent's `git status`.

## States that matter

| Signal | Source | Consequence |
|---|---|---|
| `git worktree list --porcelain` | git | which branches are checked out, which are `locked`, which are `prunable` |
| `git status --porcelain` in the worktree | git | dirty → the branch is not a candidate |
| `MERGE_HEAD`, `CHERRY_PICK_HEAD`, `REVERT_HEAD`, `rebase-merge/`, `rebase-apply/`, `BISECT_LOG` | git dir | an operation in progress → not a candidate |
| `index.lock` in the git dir | git dir | someone is writing the index → not a candidate |
| `.git/gwi.lock` | this skill | another integration owns the repository → refuse, exit 4 |
| `rev-list --left-right --count target...branch` | git | ahead 0 → already merged; no common ancestor → unknown |

## Why a lock

Two integration runs in one repository would race for the same branch names and the same
worktree directory. The lock is a file in the git dir created with `wx` (atomic create), it
records pid and time, and a lock older than 30 minutes is taken over. It is released in a
`finally` block, so a crash cannot leave it behind permanently.

The lock is cooperative. It does not stop another application, another agent or a human from
writing to the repository. Every write step therefore re-checks the state it depends on
immediately before acting — the target's cleanliness right before promotion, the merge base
right before each merge.

## Shallow clones

In a shallow clone the ahead/behind counts are wrong, not merely approximate. Candidates are
marked `unknown` instead of guessing, and the report says why.

## Detached HEAD

A detached HEAD has no branch name. It is a valid place to run `status` and `review`; the
integration target then comes from `.gwi.json`, `origin/HEAD` or the conventional branch
names, never from the detached commit.
