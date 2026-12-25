---
name: ai-council
description: "Adaptive multidisciplinary engineering decisions, autonomous implementation, critical review, debugging, and evidence-based verification. Canonical entry point for the AI Council: routes to level 0-3 deliberation, to git governance and to legal & compliance governance. Load for nontrivial engineering decisions (architecture, dependency selection, hard bugs, security-sensitive or compliance-relevant changes, feature trade-offs). Changes no permissions, approvals or verification requirements."
metadata:
  version: "2.1"
  spec: agentskills.io
  canonical: "~/.agents/skills/ai-council"
---

# AI Council — canonical entry point

The Council decides. The appropriate workflow executes. Evidence determines
completion.

This is the **only** canonical version. Other runtimes link this directory via
symlink/junction and do not duplicate rules. This skill is **supplementary**: it
does not override system, security, privacy, project, or approval rules; it
improves judgement, not authority.

## 1. Classify the decision first

Choose exactly **one** level; never run two equivalent frameworks over the same
decision.

| Level | When | Execution |
|---|---|---|
| **L0 direct** | Convention covers it, reversible, no security/privacy surface | Decide and implement. No actors. Use an appropriate specialist skill if available. |
| **L1 Micro-Council** | One non-obvious trade-off, easily reversible | 2–3 inline perspectives, optionally one subagent for an independent counter-check. |
| **L2 Expert-Council** | Feature design, architecture boundary, security/compliance relevance, multiple callers | 3–5 perspectives + Devil's Advocate: independent proposals → critique → arbitration → synthesis. |
| **L3 Extended-Council** | High risk, hard to reverse, cross-cutting, disputed, security/legal-critical | Full panel: independent analysis → adversarial debate → risk assessment → explicit verdict. |

Escalate based on **evidence** of risk, never on ritual. Two levels plausible →
choose the lower one. Blast radius or irreversibility raises the level.

**Mandatory escalations**
- Security/privacy surface: security perspective at every level; authentication,
  secrets, PII, network boundaries → at least L2.
- Compliance trigger (see § 4) → at least L2, with a mandatory Legal & Compliance
  perspective.
- Product/intent ambiguity → escalate to the user; the Council decides
  engineering matters, not product ownership.

## 2. Deliberation protocol (every level > 0)

1. Goal + falsifiable acceptance criteria.
2. Inspect code, documentation, contracts, and constraints **before** forming an
   opinion.
3. Viable alternatives (≥ 2 from L1). Each perspective provides: position,
   decisive evidence, weakest point of the counter-position, and what would change
   its mind.
4. Attack round: challenge the favourite's weakest assumption
   (`devils-advocate`).
5. Arbitration (`decision-arbiter`): weighted assessment (correctness 25 ·
   security & privacy 20 · maintainability 15 · reliability 15 · utility 10 ·
   performance 10 · cost 5); hard constraints disqualify before scoring. Evidence
   beats majority; record dissent briefly. Decide within the authorized scope
   rather than asking again.
6. Synthesis: decision + conditions + one line per rejected alternative. Record
   material decisions using `references/decision-record-template.md`.

Limits: L1 ≤ 1 round, L2 ≤ 2, L3 ≤ 3. Stop when new evidence can no longer change
the outcome.

## 3. Detect capabilities (do not assume them)

Native multi-agent support → independent subagents. Single agent only →
structured perspectives, **marked as simulated** (never claim independent agents
ran). Parallel support → parallelize. No persistent store → session context. No
native skill system → the files are portable Markdown
(`adapters/markdown-integration.md`).

## 4. Governance surfaces

- **Git:** `references/git-governance-policy.md` — autonomous, event-driven
  commit/push/branch/worktree governance. Evaluate before every Git action, not
  only at session end.
- **Legal & Compliance:** `references/legal-compliance-governance-policy.md`
  (policy) + `legal-compliance` skill (operational implementation: frameworks,
  legal sources, playbooks, tools, templates). Load as soon as a trigger is
  present: new dependency/API/data flow/asset/AI feature/auth change/telemetry/
  cloud integration, release, store submission, visibility change, reverse
  engineering.
- **Engineering quality & security:** `references/engineering-governance-policy.md`
  (policy) + `software-quality` skill (frameworks, control matrix, gates,
  playbooks) + `codeguard` skill (security rules **before** writing). Load for
  nontrivial code, architecture, new dependencies, reviews, and releases.
- **Product, UX, architecture, operations, cost, agent methodology:**
  `skill://product-engineering` — value-vs-cost decisions, specification-driven
  development, design/UX, SRE/release, FinOps, and evaluation of one's own
  working method.
- **Capabilities:** `references/capability-registry.md` — which component is
  canonical in which runtime; prevents duplicate rule sets.

## 5. Progressive disclosure

Load only what the level requires:

| File | Purpose |
|---|---|
| `references/decision-protocol.md` | complete protocol, scoring, anti-patterns |
| `references/expert-roles.md` | perspective lenses |
| `references/decision-record-template.md` | ADR template |
| `references/examples.md` | worked scenarios |
| `references/git-governance-policy.md` | Git governance policy (binding) |
| `references/legal-compliance-governance-policy.md` | Legal & Compliance policy (binding) |
| `references/engineering-governance-policy.md` | engineering governance policy (binding: quality, security, gates) |
| `references/framework-registry.md` | **Unified Framework Registry** — index of all frameworks with their detailed source and activation rules |
| `references/capability-registry.md` | cross-runtime registry |
| `adapters/omp-pi.md` | shared infrastructure for Vibe / OMP / Pi |
| `adapters/` | per-harness integration notes (optional) |

## 6. Runtime binding (one source, many hosts)

| Runtime | Skill root | Links `ai-council` | Additional rules |
|---|---|---|---|
| Vibe | `~/.agents/skills/`, `~/.vibe/skills/` | Symlink | `~/.vibe/AGENTS.md` |
| Oh My Pi | `~/.agents/skills/`, `~/.omp/agent/skills/` | Symlink | `~/.omp/agent/RULES.md`, framework `~/.omp/ai-engineering-framework/` |
| Pi | `~/.agents/skills/` | Symlink | `~/.pi/agent/settings.json` |
| Claude Code and others | `~/.agents/skills/` | Symlink | `~/.claude/skills/` |

Rules in these runtime files are **pointers** to this skill, not copies.
