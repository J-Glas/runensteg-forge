# Engineering Baseline (universal)

Distilled from real project history (evidence-before-claim, local-first, gate-driven
delivery). Applies to every project; changes require a dated decision.

## 1. Evidence before claim
- A feature is done only when its acceptance criterion is demonstrated by an executed
  check (test, command output, live probe). "Compiles" and "looks right" are not done.
- Never mark `live-verified` without a concrete check. Mocked runs are labelled `mock`.
- Statuses: DONE / PARTIAL / BLOCKED / NOT_VERIFIED / NOT_APPLICABLE — never convert a
  partial into a pass.

## 2. Local-first by default
- User data lives on the user's device unless a recorded decision says otherwise.
- A server is a delivery/coordination layer first; it never silently becomes the
  system of record for personal data.
- Optional sync is opt-in, consent-gated, default-off; "encrypted upload is still an
  upload" — label it honestly.

## 3. Change discipline
- Read before editing; minimal diffs; match existing style; remove completely.
- Logical commits at milestones (feature, fix, regression test, docs batch) — not
  per-file, not per-prompt. Conventional Commits. Review the diff before committing.
- Never `git add .`, never `--no-verify`, never amend foreign commits, no history
  rewrite on shared branches, no force-push.

## 4. Dependency hygiene
- A new dependency needs: justification (what it replaces), licence check, audit,
  and a recorded decision. Prefer platform APIs over packages.
- Lockfiles are committed; installs are `--frozen-lockfile` in CI.

## 5. Architecture
- Shared domain logic is platform-independent; platform adapters at the edges; no
  hidden cross-client dependencies.
- Public capability matrix per platform kept as a machine-readable artifact with an
  automated checker; every new feature is evaluated for all platforms.
- Killed/duplicated implementations are removed or explicitly archived — no zombies.

## 6. Working with AI agents
- A persistent machine-readable project state (`PROJECT-STATE.json`) tracks branch,
  verified heads, deployments, blockers — agents read it first, never trust stale
  reports, verify repository state with real commands.
- An execution ledger survives context compaction: record per task what was done,
  tests, evidence, remaining blocker.
- External blockers (credentials, payments, hardware, approvals) never stop the rest
  of the queue: implement everything possible, document the exact missing step.
