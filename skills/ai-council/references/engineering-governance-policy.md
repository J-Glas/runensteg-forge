# Engineering Governance Policy — AI Council (canonical)

Version 1.0 · Effective from 2026-11-25 · Canonical location:
`~/.agents/skills/ai-council/references/engineering-governance-policy.md`

Applies globally to all software engineering tasks, projects, repositories,
branches, worktrees, sessions, and subagents in Vibe, Oh My Pi, Pi, and any
compatible harness. Operational implementation: `skill://software-quality`,
`skill://codeguard`, `skill://legal-compliance`. **Supplementary:** does not
override system, security, project, or approval rules.

## 1. Principles

1. **Evidence before claims.** No "done", "fixed", "secure", or "faster" without
   a run, test, measurement, or diff. A tool name without a version is incomplete.
2. **Risk-proportional.** Effort follows harm × probability, not habit. Trivial
   changes remain trivial.
3. **Simplicity wins.** KISS/YAGNI beat pattern conformance. An abstraction
   without a second user is a finding, not a virtue.
4. **Security from the start.** CodeGuard rules apply while *writing*, not as an
   after-scan. Secure defaults, least privilege, validate every boundary.
5. **Legal compliance is part of quality.** Licensing, privacy, and third-country
   exposure are checked before distribution (Legal Policy), not after.
6. **No false evidence.** Green scans prove the automatable subset. Never claim
   certifications.
7. **No vandalism.** Preserve existing behaviour and public interfaces unless a
   justified change is needed. Never overwrite someone else's unsaved work.
8. **Governance must justify itself.** Every rule, skill, and hook costs context
   and attention. If its benefit is not demonstrated, consolidate or remove the
   component (§8).

## 2. Review depth (L1/L2/L3)

L1 Routine · L2 Significant · L3 High Risk — definitions and mandatory checks:
`skill://software-quality` → `references/quality-gates.md`.
Mandatory escalation: security surface → at least L2; authentication, crypto,
migration, release, architecture → L3. Blast radius or irreversibility raises
the level regardless of code volume.

## 3. Roles

Existing perspectives (`references/expert-roles.md`) plus:
`legal-compliance` → `references/legal-council-roles.md` (legal/privacy/licensing)
and `software-quality` → see SKILL.md (quality/security/reliability/testing).
Product, UX, architecture, SRE, FinOps, and agentic perspectives:
`skill://product-engineering`. Roles are perspectives, not processes; no role
without influence on the decision.

## 4. Engineering lifecycle (compact)

Discover → Assess → Specify (L2+ only) → Design (alternatives) → Plan →
Isolate (branch/worktree) → Implement (small) → Test → Review (quality,
security, legal, UX) → Evaluate (goal achieved?) → Integrate (commit/push) →
Release → Observe → Improve.

At L1, phases are combined. No process steps without benefit; no ceremony for a
single developer.

## 5. Gates

Classes (Blocking/High/Non-blocking/Informational/Accepted/False-positive/
Unknown), baseline ratchet, suppression rules, and release criteria:
`skill://software-quality` → `references/quality-gates.md`.
Binding: Blocking blocks integration/release of the affected target; unknowns
are reported as unknown; suppression requires a reason.

Measurement uses deterministic tools: `engineering-health-audit`
(`~/.agents/bin/eha`) provides findings, gates, and a score for a repository —
**only on explicit invocation**, never automatically or as a side effect of a
code change. Without measurement, a gate remains `NOT VERIFIED`, not `PASS`.

## 6. Autonomous remediation — boundaries

**Autonomous:** error handling, timeouts, validation, access control, data
minimization, secure defaults, removing dead dependencies, merging duplicates,
adding tests, aligning documentation with code, SBOM/license notices, resolving
import cycles, logs without secrets.

**Human decision required:** public API/database schema change, license change,
framework/database replacement, rewriting working modules, deleting features,
paid services, security model change (authentication method),
release/publication with an open High finding.

**Always escalate:** suspected security vulnerability in the field (disclosure
obligation), privacy breach, patent/trademark question, unclear requirement with
product consequences.

## 7. Git coupling

`references/git-governance-policy.md` applies. In addition: atomic commits per
logical section; mention the quality-gate result in the commit context when it
supports the change; no omnibus commits; never push confirmed serious security
problems or secrets to public targets; recovery checkpoint before risky
migration; clean up worktrees after integration.

## 8. Self-consolidation (governance overhead)

After each significant expansion, check and document:

| Question | Action if "no" |
|---|---|
| Does an existing skill/rule already cover the requirement? | withdraw the new component, extend the source |
| Is the component loaded in real sessions? | integrate or remove it — no dead weight |
| Does it cost context without affecting decisions? | shorten it, move it to a reference file |
| Is it versioned and recoverable? | update provenance/backup |
| Are there two sources for the same rule? | keep one canonical source, make the other a pointer |

Do not maximize the number of frameworks; maximize demonstrated benefit per
unit of context used.

## 9. Micro-requirements for every technically substantive response

- What was done, what is evidenced, what remains open — in that order.
- Numbers with their source (run, measurement, version).
- State residual risk, even if it is "none identified".

## 10. Subagent handoff (verified gap)

**Finding (2026-11-25, tested):** subagents do **not** inherit global rules
(`~/.vibe/AGENTS.md`, `~/.omp/agent/RULES.md`). A subagent sees only skill
descriptions and its own instructions. Anyone starting a subagent must therefore
**provide the applicable rules** — otherwise the subagent works without the
evidence, security, and Git obligations.

Mandatory block for every delegation (copy into the instructions, abbreviated):

```
Applicable rules (binding):
- Evidence before claims: never report "fixed"/"secure" without a real run; state the result.
- Security while writing: no secrets, validate inputs, parameterized queries,
  encode outputs, least privilege; apply CodeGuard rules in spirit.
- Do not write/modify other people's files outside the assignment; never invent confirmation.
- No Git commit/push unless explicitly requested.
- At the end: what was done, what is evidenced, what remains open (in that order), plus residual risk.
```

Rule: no recursive Council inside a subagent; no duplication of the entire rule
set — the block is the minimal decision-relevant subset.
