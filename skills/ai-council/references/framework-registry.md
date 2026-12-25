# Unified Framework Registry — Index

Version 1.0 · 2026-11-25 · **One** map of all frameworks used by this
infrastructure. No content here — each row names the canonical detail file. This
avoids a second source of truth.

Columns: **Name** · **Category** · **Detail source** (canonical) · **Activation**
· **Runtime** · **Tool/evidence** · **Non-application**

## 1. Decisions & governance

| Name | Category | Detail source | Activation | Tool/evidence |
|---|---|---|---|---|
| AI Council (L0–L3) | Methodology | `~/.agents/skills/ai-council/SKILL.md` | every nontrivial decision | decision protocol in the ADR template |
| Git Governance | Policy | `…/references/git-governance-policy.md` | every Git action | `git log`, register |
| Engineering Governance | Policy | `…/references/engineering-governance-policy.md` | every development task | gates, findings |
| Legal & Compliance Governance | Policy | `…/references/legal-compliance-governance-policy.md` | compliance trigger | `legal-compliance` skill |
| Capability Registry | Registry | `…/references/capability-registry.md` | runtime/skill selection | verification protocol |

## 2. Quality, architecture, tests

| Name | Category | Detail source | Activation | Tool |
|---|---|---|---|---|
| ISO/IEC 25010:2023, 25000:2014, 25040:2024 | Standard | `software-quality/references/quality-framework-registry.md` | quality assessment | assessment dimensions |
| SOLID/DRY/KISS/YAGNI/GRASP/SoC | Principle | ibid. §2 | every design | anti-dogma rule |
| C4, arc42, ADR, ATAM, QAW, Wardley, Fitness Functions | Methodology | ibid. §3, `product-engineering/references/architecture-and-sre.md` | architecture decision | ADR ≤ 1 page |
| Test Pyramid, TDD, BDD, Property-Based, Mutation, Contract | Methodology | ibid. §4 | test strategy | vitest, targeted mutation |
| Google Engineering Practices | Guideline | ibid. §1 | code review | review checklist |
| WCAG 2.2 AA, EN 301 549 V4.1.1, ISO 9241-210 | Standard | `product-engineering/references/ux-and-design.md` | UI change | axe-core + manual |

## 3. Security

| Name | Category | Detail source | Activation | Tool |
|---|---|---|---|---|
| Engineering Health Audit (`engineering-health-audit`) | Tool + methodology | `~/.agents/skills/engineering-health-audit/SKILL.md` | **explicit invocation only** (`/engineering-health-audit`, `scan --invoked`) | `scripts/eha.mjs`: built-in analyzer, gitleaks, osv-scanner, syft, gates, score |
| Git Publish Council (`git-publish-council`) | Tool + methodology | `~/.agents/skills/git-publish-council/SKILL.md` | **explicit invocation only** (`/git-publish-council`, `gpc push --invoked`) | `scripts/gpc.mjs`: 14 gates, gitleaks over outgoing history, `ls-remote` verification, Conventional Commits |
| Project CodeGuard 1.5.0 | Rule set (skill) | `~/.agents/skills/codeguard/SKILL.md` + `PROVENANCE.md` | **while writing** | 23 rules, always-apply + tags |
| OWASP ASVS 5.0.0 | Guideline | `software-quality/references/security-framework-registry.md` | review/release | control matrix SEC-* |
| OWASP Top 10:2025 / API Top 10 2023 / LLM 2026 / Agentic 2026 | Guideline | ibid. §1 | threat selection | threat model |
| OWASP SAMM 2.2.0, SCVS 1.0, MASVS 2.1.0 | Guideline | ibid. §1 | maturity/mobile | — |
| NIST SSDF SP 800-218 v1.1 (+218A) | Guideline | ibid. §1 | process review | — |
| MITRE CWE 5.0 / CAPEC 3.9 | Enumeration | ibid. §1 | every security finding | CWE ID in the finding |
| STRIDE, LINDDUN, Attack Surface | Methodology | ibid. §2, `legal-compliance/…/privacy-audit-playbook.md` | per trust boundary | threat model |
| SLSA v1.2, OpenSSF Scorecard 5.7.0, SBOM (SPDX 3.0.1 / CycloneDX 1.7) | Standard/tool | ibid. §1 | release/distribution | `sbom.mjs`, osv-scanner |
| ISO/IEC 27001:2022, 27701:2025, 42001:2023, 37301:2021 | Standard | `legal-compliance/references/framework-registry.md` | audit relevance | no certification claimed |

## 4. Product, UX, operations, cost, agents

| Name | Category | Detail source | Activation |
|---|---|---|---|
| JTBD, RICE, WSJF, MoSCoW, Kano, OST, Double Diamond, VPC, ODI, Story Mapping | Methodology | `product-engineering/references/product-and-spec.md` | product decision |
| Spec-Driven Development (project convention · Spec Kit · OpenSpec) | Methodology | ibid. §4 | L2+ feature |
| Nielsen 10, Laws of UX, Gestalt, Atomic Design, Tokens, HEART, SUS | Methodology | `product-engineering/references/ux-and-design.md` | UI/UX |
| SRE (SLI/SLO/Error Budget/Postmortem/RTO/RPO), resilience patterns | Methodology | `product-engineering/references/architecture-and-sre.md` | operations |
| DORA, CI/CD, GitOps, IaC, Reproducible Builds, SemVer 2.0.0, Conventional Commits | Methodology/standard | ibid. | release |
| FinOps, TCO, Unit Economics, Budgets | Methodology | ibid. §5 | cost question |
| Local-first (CRDT/OT/Event Sourcing only when needed) | Methodology | ibid. §6 | architecture |
| Agent patterns, context/harness engineering, evaluation, model routing | Methodology | `product-engineering/references/agentic-engineering.md` | own methodology |

## 5. Law (details in `legal-compliance`)

DSGVO · BDSG · TDDDG § 25 · DDG · UrhG · MarkenG · PatG · UWG · GeschGehG ·
BGB · AI Act (VO 2024/1689) · CRA (VO 2024/2847) · Data Act (VO 2023/2854) ·
NIS2/BSIG · ProdHaftG (09.12.2026) · BFSG → complete table with effective dates
and sources: `legal-compliance/references/legal-source-registry.md`.

## 6. Selection rules

1. **Exactly one** framework per decision; no parallel review of the same
   requirement (control matrix `software-quality/references/control-matrix.md`).
2. For each task, load only rows whose activation applies.
3. Open details only when needed (file reference instead of full text in context).
4. Do not cite a framework without evidence (version/source).
5. A new framework replaces an existing one or is not adopted.
