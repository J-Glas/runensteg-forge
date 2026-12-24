# Production readiness — <project>

- **Run**: `<runId>` · mode `<mode>` · `<startedAt>` → `<finishedAt>`
- **Repository**: `<dir>` · branch `<branch>` · HEAD `<head>`
- **Overall**: `<score>`/100 · `<grade>`  (capped when a confirmed critical is open)
- **Result**: `READY` | `BLOCKED` | `NOT VERIFIED`

## 1. Executive summary
One paragraph: may this artefact leave the building, and if not, what blocks it.
Then the three highest-value next actions, each with its finding id.

## 2. Scope and method
Areas examined, number of deterministic rules executed, files in scope, secret scan status,
project commands executed or deliberately excluded, and the statement that the run was read-only.

## 3. Readiness scores
| Area | Score | Findings |
| --- | --- | --- |
(one row per examined area; unexamined areas read "not examined")

## 4. Gates
| Gate | Blocking | Status | Evidence |
(one row per gate, statuses PASS / FAIL / NOT APPLICABLE / NOT VERIFIED)

## 5. Findings by area
For each area with findings: a table of id, severity, title, `file:line`, framework — then one
block per finding with evidence and remediation.

## 6. Commercial protection
High/critical protection gaps, or an explicit statement that none was detected. Then the limit of
the checks: a client-side control is advisory and cannot prove a licence key is safe.

## 7. Privacy, legal and licensing
One line per area: findings or "no finding". Then the disclaimer that this is not legal advice.

## 8. Remediation plan
Ordered checklist, critical first, each entry `- [ ] <id> <title> — <file>: <remediation>`.

## 9. Isolated remediation
Worktree path, branch, base commit, whether the primary checkout stayed unchanged, what was applied
inside the worktree, and the explicit statement that nothing was pushed, merged or released.

## 10. Council review
Which decisions still need the AI Council, with the roles to convene and the question to decide.
Record accepted residual risks; a Council decision never converts a failed gate into a pass.

## 11. Not verified
Every check that could not run, and why. An unavailable check is never reported as a pass.

## 12. History
Previous run id and score, new findings, resolved findings, and the trend across runs.

## 13. Reproduction
The exact command that produced this report.
