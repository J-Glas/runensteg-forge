# Git workflow: what the engine does, in order

Everything below is implemented in `scripts/lib/git.mjs`, `publish.mjs` and `gpc.mjs`.
If this document and the code disagree, the code is wrong — fix the code.

## 1. Discovery (read-only, `git` only)

`git rev-parse --show-toplevel` (never assumes the cwd is the root), current branch,
`symbolic-ref refs/remotes/origin/HEAD` for the default branch, `git remote -v`
(**URLs redacted before they leave the process**), upstream via
`rev-parse --abbrev-ref --symbolic-full-name @{upstream}`, ahead/behind via
`rev-list --count`.

State that stops publication immediately:

- `.git/rebase-merge|rebase-apply`, `MERGE_HEAD`, `CHERRY_PICK_HEAD`, `REVERT_HEAD`, `BISECT_LOG`
- unresolved paths in `git status --porcelain` (unmerged)
- a held `gpc.lock` (another publisher)

Reported but not blocking: stashes, additional worktrees, submodules, LFS attributes,
installed hooks, signing configuration, author identity, `index.lock`.

## 2. Status and classification

`git status --porcelain=v1 -z --untracked-files=all` parsed into `{staged, unstaged,
untracked, unmerged, index, worktree}`. Classification order in `classify.mjs`:

1. **blocked** — `.env*`, key material, `id_rsa*`, `.npmrc`/`.netrc`/`.pypirc`,
   `credentials*.json`, `secrets*.json`, `.git-credentials`, `auth.json`. Blocking, not
   advisory: the run stops.
2. **excluded** — `node_modules/`, `dist|build|out|coverage|.next|.nuxt|.turbo/`,
   `target|bin|obj/`, python caches and virtualenvs, `*.log|*.tmp|*.bak|*.orig|*.rej`,
   OS metadata, editor state, `*.sqlite`, this tool's own lock files.
3. **local-only** — `.agents/`, `.vibe/`, `.claude/skills|commands|settings`, `.omp/`:
   central agent configuration belongs in `~/.agents`, not in a project. Publishing them
   requires `--allow-local-only`.
4. **publishable** — everything else, typed for the commit plan.

Type heuristics: tests → `test`, CI files → `ci`, manifests/lockfiles/build config →
`build`, docs and `*.md` → `docs`, new files → `feat`, deletions → `chore`, other
modifications → `fix`. Heuristic, documented as such, and refined by the model through a
plan.

## 3. Commit mechanics (the part that must not surprise anyone)

```
git add -A -- <planned paths>
git commit -m "<message>" --only -- <planned paths>
```

`--only` with pathspecs commits exactly those paths. Anything else the user or another
agent had staged stays staged and is **not** included. Consequences enforced in code:

- A plan entry whose paths stage nothing (line-ending only, already committed) is
  skipped with a note instead of failing the run.
- After each commit the actual file list is compared with the plan; a mismatch becomes a
  recorded risk.
- `HEAD` is re-read before every commit; if it moved since the review, the run blocks
  (`HEAD moved from x to y`).
- Hooks always run. There is no `--no-verify` anywhere in the engine.
- Never `--amend`, never `--author`, never a fabricated signature. Signing happens only
  when the repository already sets `commit.gpgsign=true`.

## 4. Push mechanics

```
git fetch --no-tags <remote> refs/heads/<branch>:refs/remotes/<remote>/<branch>
git push --porcelain <remote> refs/heads/<branch>:refs/heads/<branch>   [--set-upstream]
git ls-remote <remote> refs/heads/<branch>                              # verification
```

- Exactly one remote, one branch, one refspec — always explicit, never `<remote> <branch>`
  with a guess, never `--mirror`, never `--tags`, never `--force`.
- The branch name is validated: `HEAD`, leading `-`, or a `:` are refused.
- A branch that does not exist on the remote yet is a **first push** (`NOT APPLICABLE`
  divergence), not a divergence.
- `behind > 0` on the fetched ref → `divergence FAIL` → commit still happens, push does
  not. Reconciliation is a human decision (`git merge`/`rebase`), then re-run.
- A rejected push is `FAILED`, never "pushed anyway". No verification is claimed.
- After an accepted push, `ls-remote` must return the local `HEAD`; otherwise
  `PARTIALLY PUSHED` with the discrepancy spelled out.
- Existing unpublished commits are pushed even when this run created no new commit.

## 5. What is never done

Force-push · history rewrite · `git reset --hard` · `git clean` · stash drop · tag or
release creation · remote addition or modification · visibility change · branch
protection change · hook bypass · submodule update · LFS migration · merge or rebase of
diverged history. Each of these is a separate, explicit decision by the user.

## 6. Failure paths

| Situation | Behaviour |
|---|---|
| Not a git repository | exit 2, usage error |
| Active rebase/merge/cherry-pick | `BLOCKED`, `conflicts` gate FAIL |
| Unresolved conflict | `BLOCKED` |
| Lock held by another publisher | `SKIPPED`, exit 4, nothing touched |
| Working tree changed during review | `tree-stable` FAIL → `BLOCKED` |
| Stage step fails (hooks, permissions) | `BLOCKED` with the hook output |
| Commit fails | `BLOCKED`, message includes git's own reason |
| Fetch fails | recorded as a risk; divergence becomes `NOT VERIFIED`, so no push |
| Push rejected | `FAILED`, exit 1 |
| Push accepted, `ls-remote` differs | `PARTIALLY PUSHED`, exit 5 |
