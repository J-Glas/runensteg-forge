---
name: product-engineering
description: "Load this skill for product decisions, feature scoping, specification writing, UX/UI and design-system work, architecture trade-offs, reliability/SRE and release engineering, cost (FinOps) questions, documentation/DX, or when improving how you yourself work as an agent (prompting, routing, delegation, evaluation). Frames product value and engineering cost together, requires specs only where they pay off, and prefers not building over building speculatively. Never invents user research, metrics or benchmark results."
metadata:
  version: "1.0"
  spec: agentskills.io
  policy: "~/.agents/skills/ai-council/references/engineering-governance-policy.md"
---

# Product & Engineering Excellence — operational implementation

Complements `skill://ai-council` (decisions), `skill://software-quality`
(code/security), and `skill://legal-compliance` (law). This skill provides the
**product, UX, architecture, operations, cost, and agent perspective**.

**Boundary:** user needs, market potential, and success rates remain **assumptions**
until real user data or measurements exist. Label them as assumptions, not facts.

## When to load

- Feature idea, scope question, “should we build this?”
- Unclear or conflicting requirements, larger feature before implementation
  (specification)
- UI/UX decision, design system, consistency, accessibility impact
- Architecture decision, technology/vendor choice, migration planning
- Operations: failure behaviour, backup/recovery, health, release, rollback
- Cost: hosting/API/AI tokens, effort vs. benefit
- Improving one's own agent methodology, evaluation, model/reasoning depth

## Procedure

1. **Problem before solution** (`references/product-and-spec.md`): which concrete
   user problem, for whom, how often, and what happens today without the feature?
2. **Value vs. cost**, including maintenance, operations, security, and law.
   Explicitly consider *not building*, *building smaller*, and *reusing what
   exists*.
3. **Specification for L2+ only**: acceptance criteria, non-goals, edge cases, test
   strategy, rollback. L1 = short task with verifiable criteria.
4. **Review design/UX** (`references/ux-and-design.md`) — states (loading, empty,
   error, success), keyboard access, contrast, consistency with existing UI.
5. **Assess architecture** (`references/architecture-and-sre.md`): ≥ 2 realistic
   alternatives + status quo, quality attributes, reversibility, TCO; record the
   outcome as an ADR (≤ 1 page).
6. **Include operations**: error path, timeout, backup + tested restore, rollback,
   observability (local first).
7. **Cost**: effort, maintenance, token/API costs, opportunity cost
   (`references/architecture-and-sre.md` §FinOps).
8. **Own methodology** (`references/agentic-engineering.md`): tools instead of
   reasoning where deterministic; reasoning where judgement is needed; evaluation
   instead of gut feeling.

## Progressive disclosure

| File | Purpose |
|---|---|
| `references/product-and-spec.md` | product frameworks, prioritization, spec-driven development, traceability |
| `references/ux-and-design.md` | usability heuristics, design system, states, a11y, review checklist |
| `references/architecture-and-sre.md` | architecture/ADR methods, SRE/SLO, DevOps/release, observability, FinOps, local-first |
| `references/agentic-engineering.md` | agent patterns, context/harness engineering, evaluation, model/cost routing |

## Anti-patterns

- Building a feature because it is possible; feature bloat; a second variant of an
  existing UI element; two competing specification systems.
- SLO/error-budget theatre for a local tool; microservices for one team.
- “Users want this” without a source; invented SUS scores, HEART numbers, DORA
  values.
- Using agents for tasks a script can solve deterministically.
