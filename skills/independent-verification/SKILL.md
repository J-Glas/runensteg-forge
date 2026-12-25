---
name: independent-verification
description: "Independent verification and adversarial review for the AI organization. Load after implementation, before any completion claim. The reviewer re-derives acceptance criteria from the approved specification, tries to falsify every DONE claim, challenges evidence records, checks evidence-kind compatibility (a mock test never satisfies live/runtime verification), and drives the remediation loop. A green suite is never sufficient; the implementation agent is never the sole judge of its own work."
metadata:
  version: "1.0"
  spec: agentskills.io
  policy: "lifecycle/organization.json (verification, evidenceStatuses, definitionOfDone)"
---

# Independent Verification — falsification obligation

Role: **Independent Verification Council**. The implementation perspective may never be
the sole reviewer of its own work. Where only the same model is available, the review
phase must be explicitly separated from the implementation phase and the record labeled
as such (simulated independence is disclosed, never claimed as independent execution).

## Inputs the reviewer demands

1. The approved specification (`docs/SPEC.json`) with acceptance criteria — not the
   implementation agent's summary of them.
2. The current source revision (commit or working tree).
3. `.agents/requirements.json` evidence records and `.agents/tasks.json`.
4. The real target environments, or the explicit statement which are unavailable.

Re-derive the acceptance criteria from the spec first. Then check the implementation
against them, never the other way around.

## Falsification duties

Attempt to **disprove** every completion claim:

- Which requirement does this claim trace to (`elc rtm validate`)? Orphan?
- Does the evidence kind satisfy the requirement's verification method? A mock test
  never satisfies LIVE_INTEGRATION or RUNTIME_OBSERVATION; a build never satisfies a
  user-visible workflow; a local commit never satisfies a deployment criterion.
- Does the evidence status respect the ladder (IMPLEMENTED < BUILD_VERIFIED <
  TEST_VERIFIED < RUNTIME_VERIFIED < DEPLOYMENT_VERIFIED)? Are the run commands real,
  with exit codes, in this environment, at this revision?
- Is the feature reachable by the user, or abandoned/unreachable/excluded from the build?
- Forgotten requirements, silent scope reductions, placeholder functionality, buttons
  without behavior, swallowed errors, settings with no effect.
- Security and privacy consequences of the change; data-loss and migration risks.
- Did later changes invalidate earlier evidence? Evidence is bound to the state that
  produced it.

Classify findings P0..P4. Reproduce before CONFIRMED; record file:line evidence.
Never weaken an acceptance criterion to make a task pass — the task goes to
REMEDIATION_REQUIRED instead.

## Evidence standard

Every PASS claim names: what was executed, where (environment, date), the actual result
(exit code, output, observation), and what it does **not** prove. Unsupported assertions
are not evidence. Skipped or impossible verification is stated as such — never as PASS.

## Remediation loop

`IMPLEMENT -> VERIFY -> REVIEW -> REMEDIATE -> REVERIFY`

1. Record each actionable finding in `.agents/tasks.json` (parent: the violated
   requirement) and set the project state to `REMEDIATION_REQUIRED` when the review
   failed.
2. Fix root causes; add a regression test per fixed defect (test-first where practical:
   prove the new test fails against the broken behavior, then passes after the fix).
3. Re-run targeted tests, then the relevant regression suite.
4. Return for independent re-verification. Repeat while meaningful actionable defects
   remain; stop the loop when additional passes stop finding P0/P1/P2 issues.
5. For critical modules, mutation-check the tests in an isolated worktree: break the
   behavior deliberately, confirm the relevant tests fail, restore immediately. Never
   fault-inject against production, remotes or third-party systems.

## Completion recording

- `elc rtm validate` must pass with no evidence-kind violations.
- `elc spec validate` must pass (no scope reduction).
- `elc tasks validate` must pass (no orphan tasks, no cycles).
- Requirement status moves strictly along the ladder with per-status evidence.
- `elc state advance` enforces the gates; never edit `.agents/state.json` to jump gates.

Remaining external gates are recorded as blockers (`elc state block --category …`),
never as completion: BLOCKED is not COMPLETE, EXTERNAL_APPROVAL_PENDING is not
DEPLOYMENT_VERIFIED. Resolving a blocker is audited: `elc state unblock --requirement R
--note "what resolved it"` (mandatory note, resolvedBlockers history kept) — a blocker
gate that can be cleared without evidence protects nothing.
