# Concurrency and multi-agent safety

Publishing while another process is writing is how commits get lost. The engine assumes
other agents, builds and editors are active until it has evidence otherwise.

## 1. Cooperative repository lock

`acquireLock(dir)` creates `.git/gpc.lock` (exclusive create, `wx`) containing `pid`,
`at`, `kind`. Behaviour:

- Lock free → acquired, released in a `finally` block, always.
- Lock held → the run reports `SKIPPED` (exit 4) and touches nothing.
- Lock older than 30 minutes → treated as stale and reclaimed (a crashed run must not
  block forever).
- Not a git directory → no lock, no publication.

The lock is *cooperative*: it coordinates this skill and any other tool that respects it.
It cannot stop an editor, a build, or another agent that ignores it.

## 2. Stability probe

In write modes, `workingTreeStability()` hashes `git status --porcelain -v1 -z`, waits
600 ms, and hashes again. A difference means something is writing right now → `tree-stable`
FAIL → `BLOCKED`. Cheap, deterministic, and it catches the common case of a formatter or a
watcher rewriting files mid-run.

## 3. Revalidation before every commit

Even with the lock and the probe, `HEAD` is re-read before each commit and the staged
content digest is compared with the review. If either moved, the run stops:

- `HEAD moved from abc1234 to def5678`
- `staged content changed since the review`

A plan written earlier is revalidated the same way (`plan does not match the working
tree`), which is what makes "review now, commit in five minutes" safe.

## 4. Other agents' work

- Staged entries that are not part of the plan stay in the index — `--only` with pathspecs
  guarantees the commit contains only the planned paths, and this is asserted afterwards.
- Untracked files from another agent are classified (publishable, excluded, local-only) but
  never deleted, stashed or reset. Nothing in this skill runs `git clean`, `git stash`,
  `git reset --hard` or `git checkout -- <path>`.
- A worktree that is not the primary checkout is skipped by `all-projects`.
- If another agent holds the branch in a detached HEAD or mid-rebase, the operation gates
  stop the run before anything is touched.

## 5. Portfolio concurrency

`all-projects` is sequential by construction: one repository at a time, one lock at a
time. No parallel scanner storms, no interleaved index writes. A repository that is
skipped or fails does not stop the loop; the portfolio report records each outcome
independently.

## 6. What the engine will not do

- Kill or interrupt another agent or process.
- Wait indefinitely for a lock (bounded staleness, then skip).
- Publish on a "probably fine" basis when the tree is unstable: unknown state is a
  blocker, not a coin flip.

## 7. Universal agent guard / workload registry

No workload registry or agent-guard service exists in this environment (checked
`~/.agents`: no guard, no session registry). This skill therefore implements the
coordination it can verify — lock file, staleness probe, revalidation, sequential
portfolio — and documents the remainder as unavailable rather than pretending to integrate
with a service that is not there.

If such a registry is added later, the integration point is one function
(`acquireLock` in `git.mjs`): query the registry for an active session on the repository
root and treat a hit exactly like a held lock.
