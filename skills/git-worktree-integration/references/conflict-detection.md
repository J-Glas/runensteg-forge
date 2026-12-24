# Conflict detection

Two questions are answered separately: *will git refuse?* and *will the result be wrong?*

## 1. Textual conflicts (deterministic, git's own opinion)

```
git merge-tree --write-tree --name-only <a> <b>
```

This runs the real three-way merge machinery. It writes only unreferenced tree objects — no
ref, no index, no file, no working tree change — so it is safe in a read-only mode. Exit
code 0 means the merge is clean; exit 1 means at least one path conflicts, and the paths are
printed one per line before a blank line and the `CONFLICT (...)` messages.

The matrix is built from the target's point of view (target vs each branch) and between the
branches themselves. A branch that does not merge with the target, or with another candidate,
is excluded before any worktree is created. That is why an aborted merge never has to be
cleaned up: the merge is not attempted.

`--trivial-merge` is deliberately not used. It always exits 0 and reports only "changed in
both", which says nothing about whether the merge succeeds.

## 2. Semantic conflicts (heuristic, this skill's opinion)

Textual merges accept code that compiles and is still wrong. Each detector below reports
`confirmed` when the collision is definitional and `suspected` when it is a judgement call.
Only `confirmed` findings are shown by default; `--allow-semantic` (or `allowSemantic: true`)
shows the rest.

| Kind | Confidence | Looks for | Why git misses it |
|---|---|---|---|
| `duplicate-route` | confirmed | the same `app|router|server.<verb>('<path>')` added by two branches, or by a branch and the target | two different files, two clean additions |
| `duplicate-table` | confirmed | the same `create table <name>` on both sides | two different migration files |
| `duplicate-migration-id` | confirmed | `<number>_<name>.{sql,ts,js,py}` with one number and two files | filenames differ, contents do not conflict |
| `dependency-version` | confirmed | one dependency at two different version specs | separate manifest files merge cleanly |
| `manifest-lockfile-split` | confirmed | a manifest changed on one side, only the lockfile on the other | both files change, in different branches |
| `duplicate-env-key` | suspected | one environment variable read by both sides | both lines are additions |
| `schema-field-removed` | suspected | a field removed on one side, used by code added on the other | removal and addition never touch |
| `signature-vs-call` | suspected | a signature changed/removed on one side, new calls added on the other | calls still have valid syntax |
| `co-edited-region` | suspected | both sides change lines within six lines of each other | git merges adjacent hunks silently |
| `schema-*` / branch-vs-target repeats | as above | every detector is also run branch against target | the target may already contain the collision |

## 3. Overlap shortlist

`overlapFiles()` lists the files two or more candidates touch at all. It is not a finding —
it is the reading list for whoever reviews the merge, ordered by path.

## 4. Limits, stated honestly

- Detectors are line-based scans of the diff (`-U0`, at most 400 files per side, 512 KiB per
  file). Code generation, macros and minified files will confuse them.
- Route detection knows Express/Koa/Fastify-style `app|router|server.<verb>()` calls, not
  decorators, file-system routing or generated route tables.
- Unexpected collisions are silent. A green report means "none of these ten patterns fired",
  not "this merge is semantically safe".
- Findings are evidence with a remedy, never an automatic fix. Nothing is rewritten, renamed
  or renumbered by this skill.
