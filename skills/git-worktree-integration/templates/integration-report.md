# Integration report - <repository>

| Field | Value |
| --- | --- |
| Run | <id> |
| Mode | integrate |
| Result | INTEGRATED \| BLOCKED \| SKIPPED \| FAILED |
| Target branch | <target> |
| Repository | <absolute path> |
| Started | <ISO-8601> |
| Finished | <ISO-8601> |

## Candidate branches

| Branch | Head | Ahead | Behind | State | Reason |
| --- | --- | --- | --- | --- | --- |
| <branch> | <short sha> | <n> | <n> | eligible \| merged \| dirty \| busy \| ignored \| target \| unknown | <reason> |

## Integration worktree

| Field | Value |
| --- | --- |
| Branch | gwi/integrate/<id> |
| Path | ~/.agents/worktrees/<repo>/<id> |
| Base | <target> |
| Head | <short sha> |
| Pristine after run | yes \| no \| unknown |

## Merged branches

| Order | Branch | Result | Commit | Note |
| --- | --- | --- | --- | --- |
| 1 | <branch> | merged \| conflict | <short sha> | <conflicted paths or empty> |

## Skipped branches

- <branch>: <reason>

## Conflict analysis

### Textual conflicts

- <a> <-> <b>: <n> conflicted path(s) - <paths>

### Semantic conflicts

- **<severity>** / <confirmed|suspected> `<kind>` (<branch> <-> <branch>): <evidence> | files: <paths> | remedy: <remedy>

### Files both sides touch

- <path> (<branches>)

## Quality gates

| Gate | Command | Status | Evidence |
| --- | --- | --- | --- |
| typecheck | <command> | PASS \| FAIL \| NOT APPLICABLE \| NOT VERIFIED | <bounded output tail> |

## Notes and open points

- <note>

## What this run did not do

- No push, publish, deploy, tag or release.
- No change to any branch other than the created integration branch.
- No removal of branches, worktrees or directories.
- No modification of another agent's or the user's working tree.
