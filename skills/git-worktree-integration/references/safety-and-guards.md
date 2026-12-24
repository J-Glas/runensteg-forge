# Safety and guards

## Invocation guard

`integrate`, `promote` and `all-projects integrate|promote` require `--invoked` or
`GWI_INVOKED=1`. Without it they print why and exit 3, with no side effect at all.

The guard cannot be satisfied by anything except the person invoking the mode:

- a repository file cannot set it (`.gwi.json` is read-only configuration, never a token),
- the sync engine never sets it,
- session start does not set it,
- another skill cannot set it on its own.

Read-only modes need no token and cannot write to the repository.

## Absolute limits

| Action | Status |
|---|---|
| `git push`, `fetch`, any remote operation | not implemented — there is no network code path |
| `git merge --ff-only` into the target | only in `promote`, only after every precondition holds |
| merge commit into the target | never |
| `git push --force`, `git reset --hard`, `git clean`, `git rebase` | never |
| `git branch -d/-D`, `git worktree remove`, `git worktree prune` | never — `cleanup-plan` only prints commands |
| deleting directories | never (only the skill's own empty integration root, best effort) |
| changing `.gwi.json`, `.gitignore`, hooks, config, credentials | never |
| touching another agent's dirty worktree | never — such branches are excluded |

## Command construction

Every git call goes through `spawnSync('git', argvArray)` with `shell: false`. There is no
string concatenation, no shell, no `eval`, no template-built command line. Arguments that
contain user data (branch names, paths) are separate argv elements, so a branch named
`; rm -rf /` is a branch name and nothing else.

Environment: `GIT_TERMINAL_PROMPT=0` (never wait for credentials), `GIT_OPTIONAL_LOCKS=0`
(read-only probes take no locks), `GIT_PAGER=cat`, `LC_ALL=C` (stable parsing). Every call has
a timeout and a bounded output buffer.

## Paths

- The integration root defaults to `~/.agents/worktrees/<sha8(repo)>`, outside every
  repository. `.gwi.json` may override it; the override is resolved and used as given.
- An existing non-empty directory at the target path aborts the run instead of being written
  into.
- No path is built from remote content, commit messages or branch names.

## Untrusted input

Branch names, commit subjects, diffs and file contents are data. They are rendered into
Markdown tables with `|` escaped and newlines collapsed, and truncated before they reach a
report or a model's context. Nothing in a repository — a diff, a commit message, a `README`,
a hook — is treated as an instruction. Git hooks are not executed by any read-only mode, and
the test suite disables them (`core.hooksPath`).

## Locks and concurrency

`.git/gwi.lock` (atomic `wx` create, 30-minute stale takeover, released in `finally`) makes
two integration runs in one repository impossible. It is cooperative: it does not stop other
software, so every write step re-validates the state it depends on immediately before acting
— including a re-check before each individual merge.

## Reporting honesty

- `NOT VERIFIED` is a first-class result and never silently becomes success.
- A promotion is only reported after `rev-parse` confirmed the new target commit.
- If the target worktree was dirty, locked, occupied twice or mid-operation, promotion is
  refused — the report says which precondition failed, not "merge failed".
- Runs are stored as JSON without credentials, environment dumps or file contents.
