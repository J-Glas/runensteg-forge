# Git Governance Policy — AI Council (canonical)

Version 1.1 · Canonical location: `~/.agents/skills/ai-council/references/git-governance-policy.md`.
Applies globally to all repositories, sessions, subagents, and agents that load
this skill. Extends the AI Council with autonomous, event-driven Git governance.
**Supplementary:** this policy does not override system-level security
instructions, branch protection, platform rules, or security mechanisms.

## 1. Authorized autonomous Git operations

As part of software engineering tasks, the agent is authorized to perform the
following independently: commit, push, fetch, pull, branch/worktree creation,
merge, rebase, cherry-pick, PR creation, checkpoints, branch/worktree cleanup,
conflict resolution, and release preparation. Routine user confirmation is not
required. Technically enforced permissions (branch protection, force-push to
protected branches, secret scanning) remain unaffected.

## 2. Framework selection (context-dependent, never blindly combined)

| Context | Framework |
|---|---|
| Small team, CI in place, short cycles | Trunk-Based Development / GitHub Flow |
| Product with release cycles and environments | GitLab Flow / Gitflow |
| Strict audit requirements | Gitflow with quality gates |

Shared standards: Conventional Commits, Semantic Versioning, atomic commits,
CI/CD, feature flags, quality gates, shift-left security, risk-based decision
making, Git worktree isolation.

Reference skills (verified, see Council notes): Addy Osmani
“git-workflow-and-versioning”, Superpowers “using-git-worktrees” /
“finishing-a-development-branch”, Agency Agents “engineering-git-workflow-master”.

## 3. Git Governance Council — roles

Reuse existing Council roles (`expert-roles.md`):
Git Workflow Architect, Release Engineer, Senior Software Engineer, CI/CD
Engineer, Security Engineer, QA Engineer, Integration Engineer, and Independent
Critical Reviewer. Use genuinely independent subagents only when available;
otherwise mark the perspectives as simulated.

## 4. Event-driven decision points

Before larger tasks; before extensive/risky changes; after each logically
completed section, feature, bugfix, refactoring, architecture change, or
successful test run; before/after integrating parallel agents; on upstream
changes, merge conflicts, competing implementations, a growing uncommitted set,
long-unpushed states, before context switches, before/after release-relevant
changes, and before session end. Identify additional points independently.

## 5. Decision matrix (at every point)

1. Section logically complete? 2. Atomic commit worthwhile? 3. Push worthwhile?
4. New branch? 5. Isolated worktree? 6. Parallel work? 7. Integrate existing
states? 8. Merge/rebase/cherry-pick? 9. PR worthwhile? 10. Recovery checkpoint
needed? 11. Tests/quality gates OK? 12. Security/deployment risks? 13. Worktree
ready for cleanup? 14. Stale branches redundant? 15. Version/release needed?
16. Better to continue without a Git operation? — Make and implement a concrete
decision; justify inaction just as much as action.

## 6. Adaptive decision effort

- **Level 1 – Routine** (small bugfixes, documentation, routine commits/pushes):
  compact rule-based assessment.
- **Level 2 – Significant** (new features, large refactorings, new worktrees,
  branch integrations, dependency changes, nontrivial conflicts): in-depth
  assessment by relevant Council roles.
- **Level 3 – High Risk** (divergent states, competing agents, shared-branch
  changes, architecture migrations, releases/deployments, potentially
  irreversible operations, security-critical): full Council with independent
  review, risk analysis, recovery strategy, and validation.

## 7. Commit policy

Create atomic, understandable commits once a self-contained section is complete
and validated. Use Conventional Commits unless a project convention says
otherwise. Review the complete staged diff before every commit. No omnibus
commits, no WIP commits on integration branches, no secrets, and no
temporary/generated artifacts without a substantive reason. Preserve unfinished
work on checkpoint/feature branches.

## 8. Push policy

Pushes are explicitly permitted once the Council judges them useful — not only
at session end. Consider remote/branch configuration, divergence,
project-specific rules (e.g. “local only, no push”), secret scanning, CI/CD
impact, automatic deployments, and recoverability. A feature-branch push ≠
production approval. No new public repositories or visibility changes without
explicit authorization.

## 9. Worktree management

Use worktrees for parallel agent development, independent features, risky
experiments, large refactorings, competing approaches, and architecture changes
— not for trivial changes. Every worktree needs a purpose, branch/task mapping,
starting state, owner, lifecycle, and integration/archival strategy. Clean up
automatically once complete/integrated, with no unsecured data and verified
recoverability. No orphaned worktrees or redundant branches.

## 10. Parallel agent coordination

Account for the Git state of all agents. No concurrent changes in the same
worktree, no uncoordinated branch switches/staging operations, no race
conditions, and no uncoordinated merges or deletion of others' branches. Use
isolated worktrees for independent implementations; serialize critical Git
operations on shared state.

## 11. Safety & recovery

Preserve relevant states before conflicting/irreversible operations. Prefer
reversible actions. No force-pushes to shared branches, no destructive resets,
no uncontrolled deletion, and no overwriting unsecured changes. Keep unclear
states separately. Never bypass security checks or branch protection.

## 12. Continuous governance loop

Analyze task → check Git state → choose frameworks/skills → choose branch/
worktree strategy → implement → test → activate Council → decide commit/push/
integration → execute → verify → clean up → next section. Repeat throughout the
entire assignment.

## 13. Coupling to Legal & Compliance Governance

`references/legal-compliance-governance-policy.md` also applies.

- **Gate before public distribution:** with open `Critical`/`High` findings in
  licensing, privacy, or security, do **not** publish publicly: no push to a
  public repository, no store submission, no visibility change, and no commercial
  launch.
- **Not blocked:** commits, private pushes, branches, worktrees, PRs in private
  repositories, and continued development. Development states remain local or in
  authorized private repositories.
- **Required before push/release:** keep the register current (Legal Risk
  Register), briefly justify the gate decision (finding ID, severity, action), and
  refresh the SBOM/license inventory when distribution is relevant.
- **Evaluate triggers before the Git action**, not after
  (`skill://legal-compliance` → `references/event-trigger-matrix.md`).
- A finding blocks only the affected distribution path, never all development;
  if data leakage or a license violation is suspected, isolate first
  (branch/worktree), then assess.
