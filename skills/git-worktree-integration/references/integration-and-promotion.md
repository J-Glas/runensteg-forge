# Integration and promotion

## The two decisions

Integration and promotion are deliberately separate invocations.

**Integration** (`integrate`, the default) answers: *do these branches merge, and is the
result still good?* It creates an integration branch, merges into it, runs the gates, and
records the exact commit it verified. It does not move the target.

**Promotion** (`promote`) answers: *may this verified commit become the target?* It refuses
unless a record exists, the integration branch has not changed since, and the target is
checked out in exactly one clean, unlocked, idle worktree.

Splitting them means the expensive, failure-prone part (merging branches written by other
agents) never touches the branch everyone else builds on.

## Order of candidates

Deterministic, so two runs produce the same plan:

1. fewest commits ahead of the target,
2. then oldest commit date,
3. then branch name.

Small changes land first, so a later conflict involves as few commits as possible. The cap
is `maxBranches` (default 12): a run is a batch, not a sweep.

## What integration does, step by step

1. Acquire `.git/gwi.lock`; refuse with exit 4 if someone else holds it.
2. Classify branches: `eligible`, `merged`, `dirty`, `busy`, `ignored`, `target`, `unknown`.
3. Run the conflict analysis on the eligible set.
4. Exclude branches that do not merge textually; report them with the reason.
5. `git worktree add -b gwi/integrate/<id> ~/.agents/worktrees/<repo>/<id> <target>`.
6. For each candidate: re-check with `merge-tree` against the *current* integration head,
   then `git merge --ff`; on conflict, `git merge --abort` and record the conflicted paths.
7. Re-read the worktree state (`clean`, `head`).
8. Run the gates in the worktree and record every result.
9. Save the run, release the lock.

Result: `INTEGRATED` when at least one branch merged, no gate failed and the worktree is
clean; `BLOCKED` otherwise; `SKIPPED` when there was nothing to do.

## Verification

`verify` runs the same gates in an existing integration worktree and records `VERIFIED` only
when every gate is `PASS`. `NOT APPLICABLE` (no commands found) and `NOT VERIFIED` (gates
skipped or unstartable) never become a pass. A dirty worktree blocks verification, because
the gates then describe a state that is not committed.

## Promotion

Preconditions, all checked immediately before the merge:

- a recorded run with result `VERIFIED` or `INTEGRATED` (unless
  `requireVerificationForPromote: false`),
- the integration branch still at the recorded commit,
- the target checked out in exactly one worktree,
- that worktree clean, unlocked, with no operation in progress and no `index.lock`,
- `git merge-base --is-ancestor <target> <integration>` — a fast-forward is possible.

Then, and only then: `git merge --ff-only <integration>`. If the target has commits the
integration branch lacks, promotion stops and reports it. A merge commit would hide the
divergence; a force would destroy work. Neither happens.

Afterwards the report states the target's head before and after, and whether its worktree is
still clean. A promotion is not verified until `git rev-parse` returns the new commit.
