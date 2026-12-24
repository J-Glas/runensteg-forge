# Cleanup plan - <repository>

Target branch: `<target>`. This is a **plan**, not an execution: nothing was removed,
pruned or deleted.

| Kind | Object | Action | Safe | Reason | Command |
| --- | --- | --- | --- | --- | --- |
| worktree | <path> | keep \| remove-candidate \| prune-metadata \| keep-dirty \| leave-locked \| inspect | yes \| no | <reason> | `git worktree remove "<path>"` |
| branch | <name> | remove-candidate \| merged-elsewhere \| keep | yes \| no | <reason> | `git branch -d "<name>"` |
| directory | <path> | inspect | no | not tracked as a worktree any more | `git worktree prune --dry-run` |

Rules the plan follows:

- A worktree that is dirty is never a removal candidate.
- A locked worktree is left to its owner.
- A worktree that is not an integration worktree of this skill is never touched.
- A branch that is checked out in any worktree is never a removal candidate.
- A merged non-integration branch is reported as `merged-elsewhere`, not as a removal.

Every removal candidate must be re-checked by a human or an explicitly authorised skill
before it is executed.
