# Branch strategies and integration decisions

The skill pushes to **the current branch of the current repository**, to its existing
remote. It does not invent a branching model, and it does not create branches on the
remote unless the invocation says so (`--branch` for an existing branch only).

## 1. Choose the model that is already there

| Evidence in the repository | Model | What "publish" means here |
|---|---|---|
| `main` only, short-lived branches, PR templates | GitHub Flow | push the feature branch, let the PR carry review |
| `develop` + `release/*` + `hotfix/*` branches | GitFlow | publish to the feature/release branch, never straight to `develop` |
| everyone commits to `main`, no PRs, small repo | trunk-based | push `main` if that is genuinely the convention |
| protected `main`, required reviews in the host | policy-bound | the push happens on a branch; the merge is a human action |

Determine this from evidence — branch names in `git branch -a`, recent merge style
(`--no-ff` merges vs. linear history), presence of `.github/PULL_REQUEST_TEMPLATE.md`,
`CONTRIBUTING.md`. Do not impose GitFlow on a 400-line script.

## 2. Protected and default branches

`branch-protection` is always `NOT VERIFIED`: protection rules, required reviews and
required status checks live in the hosting provider, and this skill makes no provider API
calls. Consequences:

- The skill never claims a protected-branch rule is satisfied.
- The skill never bypasses a rule (no force-push, no admin override, no hook bypass).
- If a push is rejected by the remote for policy reasons, that is `FAILED` with the
  server message — not a reason to escalate privileges.
- Pushing to the default branch is reported explicitly; if the repository's convention is
  a feature branch + PR, the correct action is to push the feature branch and stop.

## 3. Divergence

Fetch first, always (unless `--offline`). Then:

| State | Gate | Behaviour |
|---|---|---|
| remote branch absent | `NOT APPLICABLE` | first push, `--set-upstream` |
| ahead > 0, behind = 0 | `PASS` | fast-forward push |
| ahead = 0, behind > 0 | `FAIL` | nothing to push; report the divergence |
| ahead > 0, behind > 0 | `FAIL` | histories diverged; stop |
| fetch failed | `NOT VERIFIED` | no push (unknown state is not a green light) |

Reconciliation is never automatic: `git pull --rebase` / `git merge` is a decision with a
conflict risk, and the engine cannot review the resolution it would produce. Re-run after
the human or a coding agent resolved it deliberately.

## 4. Worktrees and submodules

- A linked worktree is reported (`git worktree list --porcelain`). `all-projects` skips a
  path that is a linked worktree rather than the primary checkout, because two publishers
  on the same repository is a recipe for a lost commit.
- Submodules are reported, never updated. A submodule pointer change in scope is a
  finding for the reviewer, not something to "fix" during publication.
- Git LFS: if `.gitattributes` carries LFS filters, oversized-file findings should be read
  in that light; the skill never runs `git lfs migrate`.

## 5. Multiple remotes

One remote per run: `--remote`, else the upstream's remote, else `origin`. A second remote
(fork, mirror, backup) is never written to implicitly. Pushing to a fork that the user
owns is a separate decision with a separate invocation.

## 6. Portfolio runs

`all-projects` iterates the registry at `~/.agents/projects.json` (the same registry the
audit skill uses), deduplicates by resolved repository root, skips:

- the central agent configuration repository (`~/.agents`) — never published by this skill
- repositories without a remote (local-only)
- linked worktrees
- repositories with a held lock, active merge state or unstable tree

Each repository gets its own decision and its own report; the portfolio report only
aggregates. One repository failing never stops the others, and one repository's success
is never reported as another's.
