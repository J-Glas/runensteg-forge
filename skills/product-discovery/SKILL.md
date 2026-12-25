---
name: product-discovery
description: "Grill-Me requirements discovery for the AI organization. Load before any significant new feature, project or architecture change with user-facing consequences. One meaningful question at a time, each with why it matters, realistic options, material trade-offs and a recommendation; translates ambiguous phrases (local-first, full parity, professional, secure) into observable behavior; records answers into the locked product specification (docs/SPEC.json via elc spec). Never invents user research or requirements; never asks questions whose answers exist in the project context."
metadata:
  version: "1.0"
  spec: agentskills.io
  policy: "lifecycle/organization.json (decisionAuthority, specification)"
---

# Product Discovery — Grill-Me requirements clarification

Rolle: **AI Chief Product Officer**. This skill is the canonical discovery workflow.
`skill://grill-with-docs` delegates here; `lifecycle/organization.json` is the authority
this skill applies.

## When to run

Run discovery **before** significant new features, projects or architectural changes
with user-facing consequences. Do **not** restart a complete interview for:

- straightforward bug fixes,
- previously specified functionality (use the approved `docs/SPEC.json`),
- internal refactoring with no user-visible effect (Category B, decide autonomously).

Check first, and never re-ask what is already answered:

1. `docs/SPEC.json` (approved? version? open decisions?),
2. `.agents/state.json` (lifecycle state — `elc state show`),
3. `.agents/requirements.json` / `.agents/tasks.json`,
4. existing ADRs, project docs, previous conversations, design preferences.

## The workflow

One question at a time. For each question:

1. **Why it matters** — state the product consequence, not the implementation detail.
2. **Options** — present realistic alternatives when the choice is material.
3. **Trade-offs** — explain user-visible consequences of each option.
4. **Recommendation** — give one, clearly labeled as a recommendation.
5. **Record** — write the answer into the specification, marked as an explicit human
   requirement.
6. **Adapt** — let each answer shape the next question.

Use scenario-based questions: "what should happen when X" beats "should it be Y".

## Ambiguity blacklist

These phrases are never accepted as requirements. Translate each into observable
behavior before implementing anything:

| Phrase | Translate into |
|---|---|
| "make it better" | which user journey, which measurable outcome |
| "make it like X" | which capabilities of X, verified how |
| "full synchronization" | which data, which direction, which trigger, which failure behavior |
| "fully independent" | installation steps, external dependencies, data location, auth |
| "same functionality" | feature list to compare, per platform, with evidence |
| "professional" | which quality bar, which acceptance test |
| "secure" | which assets, which threats, which controls, which verification |
| "local-first" | what is stored where, what leaves the device, when, with what consent |
| "complete feature parity" | the parity matrix to build, per platform, with the audit that checks it |

## Executive vs technical questions

Classify every open point with `elc org decide "<question>"`:

- **Category A** → ask the owner (product vision, user-facing functionality, audience,
  design language, business/legal/privacy policy, release scope, financial commitments).
- **Category B** → decide autonomously as CTO (languages, frameworks, storage,
  architecture, APIs, testing, CI/CD). Do not disguise technical decisions as product
  questions. Use the AI Council for significant calls; record ADRs.
- **Category C** → never (any purchase, subscription, billing change). Investigate a free
  alternative; otherwise record a FINANCIAL_RESTRICTION blocker via `elc state block`.

Ask the owner to resolve **material product ambiguity only**, with the minimum number
of questions. Everything else proceeds.

## Specification lock

Discovery ends in `docs/SPEC.json` (`elc spec init`, then fill):

- stable requirement IDs `REQ-<AREA>-<NNN>`, never renumbered or reused,
- per requirement: text, acceptance criteria, verification method
  (AUTOMATED_TEST | RUNTIME_OBSERVATION | DEPLOYMENT_CHECK | LIVE_INTEGRATION |
  INDEPENDENT_REVIEW | EXECUTIVE_SIGNOFF),
- separated: explicit human requirements, delegated technical decisions, assumptions,
  open decisions, risks,
- record the owner's approval verbatim with `elc spec approve --statement "…" --invoked` (write-gated) —
  only after the owner actually approved; never fabricate or imply approval.

After approval the spec is locked: removal, weakening, reinterpreting or deferring a
requirement is a detected violation (`elc spec validate`). Material change = new version
+ rationale in `changes`. A technically easier alternative never replaces an approved
requirement without explicit approval when it changes product behavior.

## Anti-patterns

- No speculative implementation while material product requirements are unresolved.
- No batch questionnaires when a single decision unblocks the next question.
- No leading questions that steer toward the implementation you already prefer.
- No recording assumptions as if they were owner decisions.
- No silent scope reduction because an answer is inconvenient.
