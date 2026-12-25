---
name: legal-compliance
description: "Load this skill for legal, regulatory, privacy, licence, IP or third-party-contract questions in a software project — before new dependencies, APIs, data flows, AI features, auth changes, telemetry, assets, releases or repository visibility changes. Risk-based, framework-verified compliance governance: applicability test first, evidence-backed findings, autonomous remediation within safe limits, explicit escalation of questions that need qualified legal review. Never a substitute for legal advice."
metadata:
  version: "1.0"
  spec: agentskills.io
  policy: "~/.agents/skills/ai-council/references/legal-compliance-governance-policy.md"
---

# Legal & Compliance — operational implementation

Operates the canonical policy
`skill://ai-council` → `~/.agents/skills/ai-council/references/legal-compliance-governance-policy.md`.
This file is the entry point; the policy is the binding source.

**Boundary that always applies:** AI-generated assessments are not legal review
or binding legal advice. Present results as engineering assessments with evidence
and confidence; escalate open legal questions rather than deciding them.

## When to load

Triggers (Policy § 6): new dependency/license · new API/integration/ToS · new data
fields or schema change · new logs/telemetry/cookies · new assets (images, icons,
fonts, models, test data) · changes to authentication, sessions, or access control
· new AI feature or provider change · cloud/synchronization integration · new
audience/market · reverse engineering · before release, store submission,
repository visibility change, or commercial use.

Do not load for pure formatting, comment, or test fixes without data-flow or
external impact.

## Procedure

1. **Applicability** (`references/legal-source-registry.md`): role
   (controller/manufacturer/provider/steward), territorial, material, and temporal.
   If inapplicable ⇒ document the reason and stop.
2. **Scope** proportional: light / in-depth / complete (Policy § 6).
3. **Review** with the playbooks:
   - `references/privacy-audit-playbook.md` — data inventory, data flow diagram,
     legal bases, rights, retention, transfers, TOM, DPIA screening, AI interfaces.
   - `references/ip-license-playbook.md` — codebase, assets, dependencies, license
     compatibility, copyleft, attribution, provenance, trademarks, patents, trade
     secrets, AI-generated code.
   - `references/third-party-contract-playbook.md` — ToS/API/AUP, automation, rate
     limits, training use, subprocessors, DPA, costs, attribution.
   - `references/toolchain.md` — which local tools to use when (SBOM, licenses,
     secrets, SAST, policies, accessibility); no redundant scanners and no external
     scanning services without authorization.
4. **Assess** using `references/risk-classification.md` (Critical/High/Medium/Low/
   Informational/Unknown — Requires Legal Review), including all mandatory fields
   and confidence.
5. **Remediate** what is unambiguous and technically solvable (Policy § 8): data
   minimization, secure defaults, local-first, license/copyright marking, NOTICE,
   SBOM, access control, deletion mechanisms. For everything else, escalate or
   document residual risk.
6. **Document** according to `references/documentation-artifacts.md` — only
   required artifacts, matching actual behaviour. Templates: `templates/`.
7. **Gate** (Policy § 9): open Critical/High findings in licensing, privacy, or
   security block public publication — not local development.
8. **Verify**: evidence for each finding (file/line, scan run, test, contract
   clause). A green scan is evidence for automatable requirements, not proof of
   conformity.

## Progressive disclosure

Load only what the current step requires — never the entire directory:

| File | Purpose |
|---|---|
| `references/framework-registry.md` | verified standards, versions, date, source |
| `references/legal-source-registry.md` | DE/EU rules, application dates, software relevance |
| `references/legal-council-roles.md` | ten compliance perspectives and Council integration |
| `references/privacy-audit-playbook.md` | privacy review steps + LINDDUN/SDM mapping |
| `references/ip-license-playbook.md` | copyright, OSS licenses, assets, trademarks |
| `references/third-party-contract-playbook.md` | ToS/DPA/transfers/subprocessors |
| `references/toolchain.md` | tool selection and limitations |
| `references/risk-classification.md` | levels, mandatory fields, confidence, examples |
| `references/documentation-artifacts.md` | artifact catalogue + necessity check |
| `references/event-trigger-matrix.md` | trigger → review depth → artifacts (summary) |
| `templates/` | COMPLIANCE.md, RISK-REGISTER, PRIVACY-NOTICE checklist, VVT, DSFA screening, TOM |
| `tools/` | local scripts (SBOM, license inventory, secret/PII patterns, gate) |

## Quality rules

- Version + year for every framework/standard reference; do not cite drafts as
  final.
- Clearly distinguish mandatory vs. voluntary vs. recommended.
- No generic legal texts; no invented responsible parties, contracts, consents,
  or reviews.
- Missing license information is **not** permission to use.
- Do not remove existing copyright notices without a demonstrated basis.
- Unresolvable ownership/provenance questions remain open risks assigned to
  “owner/qualified legal review”.
- Identical across all runtimes; do not copy any of this into system prompts.
