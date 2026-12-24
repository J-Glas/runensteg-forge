# Publication report template

`scripts/lib/report.mjs` renders exactly this structure; use the file when writing a
report by hand so both stay comparable. Never invent a section, never fill a gap with a
plausible-looking value — write `NOT VERIFIED` and name what is missing.

---

# Publication report — {repo}

- **Run:** `{runId}` · mode `{mode}` · result **{result}**
- **Repository:** `{dir}`
- **Branch:** `{branch}` (default `{defaultBranch}`)
- **Remote destination:** `{remote}` → `{url}` (credentials redacted)

## 1. Initial state
HEAD, upstream, ahead/behind, staged/unstaged/untracked counts, active git operation,
stashes, worktrees, hooks, signing, author identity, outgoing commit range.

## 2. Security audit
Working-tree secrets, outgoing-history secrets, prohibited files, oversize/binary.
Findings by rule and location; **values are always redacted**.

## 3. Quality gates
| Gate | Blocking | Status | Evidence |
Verdict plus the names of blocking and unverified gates.

## 4. Reviewed changes
Counts and the three lists: excluded (with reason), local-only (needs approval),
blocked (must never be published).

## 5. Commit plan
Type, scope, file count, message per planned commit; note whether messages are heuristic
or refined, and any plan notes.

## 6. Created commits
Hash, subject, file count. Empty when nothing was committed, with the reason.

## 7. Push and remote verification
Push accepted/rejected with the server message; `ls-remote` result; explicit statement
that CI/deployment status is NOT VERIFIED.

## 8. Remaining local changes
What is still unpublished and why (excluded, local-only, new work).

## 9. Council decision
One line: routine (deterministic gates + single reviewer) or escalated, with the question
put to the Council and any dissent.

## 10. Risks, limits, next actions
Bullet lists. Blockers are repeated here so a reader who stops after the summary still
sees them.
