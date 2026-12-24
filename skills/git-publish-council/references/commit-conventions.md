# Commit conventions

Conventional Commits 1.0.0 is the default *when the repository has no convention of its
own*. Existing repository practice always wins: check the last 50 commit subjects before
imposing anything (`git log -50 --format=%s`).

## 1. What the engine enforces (code, not advice)

`validateMessage()` in `classify.mjs` rejects a commit unless all of this holds:

| Rule | Detail |
|---|---|
| Shape | `type(scope): summary` — `type` from `feat fix refactor perf test docs build ci chore style revert` |
| Scope | optional, `[a-z0-9]` then `[a-z0-9._/-]{0,40}` |
| Breaking marker | `!` before the colon is accepted; `BREAKING CHANGE:` in the body is read by release-check |
| Summary length | 3–70 characters, subject line ≤ 72 |
| No generic summaries | a blocklist (`update`, `changes`, `wip`, `fix`, `improvements`, `ai improvements`, `misc`, `tweaks`, …) and phrase patterns (`update files`, `changes to x`, `wip…`) |
| Multi-file commits | summary of at least three words |
| No credentials | `secret|password|token|api_key` followed by `:`/`=` is rejected |
| Length | ≤ 4 000 characters |

A rejected message blocks the run (exit 1) with the reason spelled out. That is
intentional: the commit message is the only part of the change a reviewer reads before
opening the diff.

## 2. Atomicity

`planCommits()` groups by `type` + first path segment (scope), cap 40 files per commit,
ordered by type. `--single-commit` collapses everything into one entry for trivial change
sets. What this means in practice:

- `feat(api)` and `test(api)` become two commits — a reviewer can read the behaviour and
  the proof separately.
- A sweeping rename across five scopes becomes five commits; `--max-files-per-commit`
  bounds a single commit's size further.
- Nothing is grouped by *file count convenience*. If a commit mixes two unrelated
  stories, split the plan by hand (`plan` → edit `files` → `--plan`).

## 3. Writing the message (model responsibility)

Do:

- describe the behaviour change, not the file: `fix(auth): reject replayed session cookies`
- keep the subject in the imperative mood and lower case after the colon
- put the *why* in the body when it is not obvious; the *what* is the diff
- reference the failing test or issue when one exists

Don't:

- claim functionality the diff does not contain ("add caching" when only a comment changed)
- summarise a refactor as `feat`
- put a ticket number in place of a description
- write `wip`, `fix stuff`, `changes`, or `AI improvements`

## 4. The plan file

```bash
gpc plan --project .            # writes plan-<runId>.json
# edit `message` per commit (keep `files` as they are), then:
gpc commit --project . --plan plan-<runId>.json --invoked
```

The plan is revalidated against the working tree: if a file appeared, disappeared or the
staging changed since the plan was written, the run blocks with
`plan does not match the working tree`. The report records `planQuality: refined` so a
later reader knows whether the messages were human/model-authored or heuristic.

## 5. Trailers

Append trailers in the body, one per line, when the repository uses them:

```
feat(sync): reconcile overlapping bindings

Ties the reconciliation to a single lock so two publishers cannot interleave.

Refs: #142
Co-Authored-By: Name <email>
```

Never fabricate a `Co-Authored-By`, `Signed-off-by` or `Reviewed-by`. Never claim
authorship of work you did not do, and never change `user.name`/`user.email`.

## 6. Commit hygiene

- One commit = one intent, buildable on its own where the project allows it.
- Do not commit generated artefacts, logs, editor state or agent configuration.
- Do not commit a lockfile change without the manifest change (and vice versa): the
  classifier deliberately groups both under `build`.
- If a commit needs an "and also", it is two commits.
