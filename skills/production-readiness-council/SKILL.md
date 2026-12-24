---
name: production-readiness-council
description: "Evidence-based production-readiness and commercial-protection audit of a repository — release metadata, distribution/packaging, commercial protection, privacy, legal artefacts and licensing — with blocking gates, isolated remediation worktrees and persistent history. Manual invocation only: activate exclusively when the user explicitly asks for a production-readiness, release-hardening, commercial-protection, privacy, legal, licensing or distribution review, or explicitly names this skill or one of its modes (/production-readiness-council). Never activate on session start, after ordinary code changes, during routine development, on commit, from background processes, from automatic synchronisation, or by delegation from another skill."
metadata:
  version: "1.0"
  spec: agentskills.io
  canonical: "~/.agents/skills/production-readiness-council"
  invocation: manual-only
  runtime: "node >= 20, no third-party dependencies"
---

# Production Readiness Council

A repository can be healthy and still be unsellable: no licence, a publishable root package, a
credential in the shipped bundle, telemetry without a policy, an unsigned updater. This skill
answers exactly one question — **may this artefact leave the building, and may it be sold?** —
from deterministic evidence, and it fixes nothing outside an isolated worktree.

It does not re-implement the engineering audit, the publication workflow, the code measurement
or the legal framework. It reuses them (see `references/tool-reuse.md`) and adds the readiness
and commercial-protection checks they do not perform.

**This skill is manual-only.** Do not load it proactively, do not chain it from another skill,
and never run `audit` because a release looked close — offer it instead.

## 1. Invocation

| User says | Command |
|---|---|
| production readiness / is this shippable? | `audit` (read-only, default) |
| review only, change nothing | `review` (= `audit`) |
| all my projects | `all-projects` |
| fix what you found | `fix` → worktree + plan → `--apply` → `verify` |
| did the fixes work? | `verify` (optionally `--worktree <path>`) |
| security / release hardening | `audit --mode security` |
| privacy / GDPR artefacts | `audit --mode privacy` |
| legal artefacts, terms, notices | `audit --mode legal` |
| licensing / SPDX compatibility | `audit --mode licensing` |
| distribution, packaging, store metadata | `audit --mode distribution` |
| commercial protection / licensing keys | `audit --mode commercial` |
| release metadata and versioning | `audit --mode release` |

```
node ~/.agents/skills/production-readiness-council/scripts/prc.mjs <command> --invoked
# or, once the launcher is on PATH:  prc audit --project . --invoked
```

`--invoked` (or `PRC_INVOKED=1`) is the deterministic guard: without it `audit`, `review`,
`all-projects`, `fix` and `verify` exit **3**. Read-only commands (`doctor`, `guard`, `history`,
`report`, `projects`) need no token.

Default mode is `all`. Resolve `--project` explicitly; never point it at a drive root or your
home directory — the engine refuses both.

## 2. What is examined

Seven areas, each with deterministic checks that cite a file and a line:

| Area | Examples of what it detects |
|---|---|
| **release** | missing/placeholder version, version drift between manifests, no README/CHANGELOG/SECURITY, no runtime constraint |
| **distribution** | publishable root package, no `files` allowlist, no lockfile, devtools or source maps in the shipped build, unsigned auto-update, incomplete extension/mobile store metadata |
| **commercial** | credential-shaped literal in client code, client-only entitlement decision, no integrity boundary, telemetry without disclosure |
| **security** | `unsafe-inline`/`unsafe-eval` CSP, overbroad host permissions, debug endpoint, stack trace to the caller, plaintext remote endpoint, no security headers |
| **privacy** | no privacy policy, no retention statement, PII in logs, telemetry on by default, undocumented third-party host |
| **legal** | no terms/EULA, no third-party notices, copyleft dependency in a proprietary product, licence without a copyright holder |
| **licensing** | no licence file, no SPDX field, declared licence contradicts the licence text, binary assets without provenance |

Full rule catalogue and the reasoning behind each check: `references/production-readiness.md`.

## 3. Gates and scoring

The gate catalogue includes `BRAND_AND_TRADEMARK_CLEARANCE`. For activation, pass the scope, selected name and private decision file described in the `brand-naming-clearance` skill. An internal-working result covers internal use only. Commercial activation requires a passing public-commercial decision.

Blocking gates determine readiness. A blocking gate that is `FAIL` makes the result `BLOCKED`; a blocking gate that
could not run makes it `NOT VERIFIED` — never `READY`. `--no-commands` marks the affected gates
`NOT APPLICABLE` and says so in the report; it never pretends they passed.

Areas are scored from measured findings only (0–100), and a confirmed `critical` caps the
aggregate at 40 so no average can hide a blocker. A score is not a certification.

Details: `references/scoring.md`.

## 4. Fix mode — isolated by construction

`fix` creates a **new git worktree** on its own branch (`prc/fix/<runId>`) under
`~/.agents/worktrees/prc/<project>/<runId>`, audits *there*, and writes the remediation plan into
that worktree. The primary checkout is never edited; the run records that its HEAD is unchanged.

- `fix` alone: creates the worktree and the plan — nothing is modified.
- `fix --apply <plan.json>`: applies **only** entries in the plan, **only** inside the worktree.
  `create` refuses to overwrite an existing file; `replace` refuses unless the current content
  matches the plan's `expected` string, so a stale plan cannot clobber a newer edit. Paths
  outside the worktree, `.git/`, `node_modules/`, `.env*` and `.prc/` are refused.
- `fix --commit`: commits the applied batch **inside the worktree branch** (local only).
- `fix --list`, `fix --remove <path>`: list and clean up; removal refuses any path outside the
  readiness worktree root.

A live lock from `engineering-health-audit` or `git-publish-council` blocks fix mode, so no run
races another agent. See `references/worktree-isolation.md`.

## 5. Never automatic

This skill never pushes, publishes, deploys, releases, tags, changes repository visibility,
uploads artefacts or submits software to any external platform — there is no code path for it.
`all-projects` only reads repositories from the explicit registry in `~/.agents/projects.json`,
skips any project another skill has locked, and writes a local portfolio report.

## 6. Reuse map (do not duplicate)

| Need | Reused from |
|---|---|
| finding schema, ids, dedupe, severity order | `engineering-health-audit` |
| filesystem walker, atomic writes, locking, redaction, project registry | `engineering-health-audit` |
| secret scanning (`gitleaks`), command execution, stack detection | `engineering-health-audit` |
| git facts, remote redaction, coordination locks | `git-publish-council` |
| judgement layer: expert roles, decision records, escalation | `ai-council` |
| privacy/legal/licensing frameworks, borderline questions | `legal-compliance` |
| security vocabulary (CWE mapping) for findings | `codeguard` |
| LOC and portfolio measurement | `codebase-insights` |

## 7. Workflow

1. `audit --mode all` — read-only, evidence only.
2. Triage: each finding has a file, a line, a framework and a remediation. Disprove before you
   accept; mark false positives in the plan instead of deleting the finding.
3. Where a judgement is unavoidable (licence compatibility, privacy adequacy, acceptable residual
   risk) convene the existing AI Council roles and record the decision — see
   `references/council-review.md`.
4. `fix` — isolated worktree, plan, apply, verify. Keep batches small and reversible.
5. `verify --worktree <path>` — compare against the previous run; the trend is stored in
   `~/.agents/readiness/<slug>/runs/`.
6. Publishing stays with `git-publish-council`, which the user invokes separately.

## 8. Report

Every run writes `report.md` and `report.json` under
`~/.agents/readiness/<slug>/runs/<runId>/`, with the sections in `templates/readiness-report.md`:
summary, scope, per-area scores, gates, findings by area, commercial protection, privacy/legal/
licensing, remediation plan, isolated remediation, council review, what was not verified, history.

## 9. Honesty rules

- An unavailable check is `NOT VERIFIED`, never a pass.
- A suspected finding stays visible and is never reported as confirmed.
- Secrets are redacted in every artefact; a match is described, never quoted.
- Technical observations about privacy and licensing are not legal advice.
- No score, gate or report claims a certification or a compliance guarantee.
