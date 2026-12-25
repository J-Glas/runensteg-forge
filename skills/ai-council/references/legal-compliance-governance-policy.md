# Legal & Compliance Governance Policy — AI Council (canonical)

Version 1.0 · Effective from 2026-11-25 · Canonical location:
`~/.agents/skills/ai-council/references/legal-compliance-governance-policy.md`

Applies globally and permanently to all software engineering projects,
repositories, worktrees, sessions, and subagents that load the `ai-council` skill
— in the Vibe, Oh My Pi (OMP), Pi, and any compatible harness (portable Markdown).
Operational implementation: `skill://legal-compliance`.

**Relationship to other rule sets.** This policy is supplementary. It does not
override system, security, privacy, or platform rules, does not replace legal
review, and does not constitute legal advice. It is the sole canonical source for
Legal & Compliance governance; Git matters are governed by
`references/git-governance-policy.md` (§ 13 refers to this policy), roles by
`references/expert-roles.md`, and capabilities by
`references/capability-registry.md`. Do not duplicate this policy in
runtime-specific rule files — only refer to it.

## 1. Core principles

1. **Risk-based, not ritualized.** Review effort is proportional to data classes,
   distribution path, legal jurisdiction, irreversibility, and external impact.
   No full legal audit after trivial changes.
2. **Applicability before requirements.** First check whether a rule/standard
   actually applies (role allocation: controller? processor? manufacturer?
   open-source steward? consumer? B2B?), then derive requirements. Document
   inapplicable rules with a reason instead of silently omitting them.
3. **Evidence beats claims.** Every finding names a file/line, configuration,
   runtime observation, or contract clause. Lack of verifiability is **not**
   confirmed conformity.
4. **No invented facts.** Never invent versions, articles, contract executions,
   consents, responsible parties, reviews, or license holders. Record unknowns
   as `Unknown / Requires Legal Review`.
5. **No false compliance.** A successful scan is not proof of conformity. Present
   automated results as evidence for *partial requirements*, never as overall
   approval.
6. **Data minimization applies to reviews too.** Run scans locally and
   reproducibly; do not send confidential project content to external scanning,
   telemetry, or SaaS services without explicit authorization.
7. **No legal transactions.** The agent does not enter into contracts, legally
   accept ToS changes, subscribe to paid services, or unilaterally change licenses
   or legal bases (exception: see § 8).

## 2. Frameworks and standards (binding)

The verified list in `skill://legal-compliance` →
`references/framework-registry.md` is binding (including SDM 3.1a, LINDDUN
PRO/GO, NIST Privacy Framework 1.0, ISO/IEC 5230:2020, ISO/IEC 18974:2023, REUSE
3.3, SPDX 3.0.1, CycloneDX 1.7 / ECMA-424, OWASP ASVS 5.0.0, SAMM 2.2.0, OWASP
Top 10:2025, NIST SP 800-218 v1.1 + 800-218A, ISO/IEC 27001:2022+Amd 1:2024,
27701:2025, 42001:2023, 37301:2021+Amd 1:2024, WCAG 2.2, EN 301 549 V4.1.1,
OPA/Rego, and OSCAL).

Rules:
- **Always include the version.** A framework reference without a version/year is
  incomplete. Drafts (e.g. NIST Privacy Framework 1.1 IPD, SSDF 1.2 IPD, WCAG 3.0
  WD) must not be cited as published.
- **Separate normative from voluntary.** Law/regulation/directive (binding),
  harmonized standard (binding only when cited in OJEU), ISO/IEC (certifiable,
  voluntary), OWASP/W3C/NIST SP (voluntary, de facto procurement benchmark), best
  practice.
- **Standard ≠ requirement.** Measures derived from a standard remain
  recommendations unless a legal rule requires them.
- **Currency.** Observe the registry date; for reviews older than 180 days,
  verify the version against the official source before citing it.

## 3. Legal sources (dynamic applicability review)

Authoritative basis: `references/legal-source-registry.md` (DE/EU, as of
2026-11-25, with CELEX/BGBl evidence). Review steps per project:

1. **Determine roles:** controller (Art. 4 no. 7 DSGVO)? manufacturer within the
   meaning of CRA/ProdHaftG? provider of an AI system (AI Act)? digital services
   provider (DDG)? employer (§ 26 BDSG)?
2. **Territorial/personal scope**, including Art. 3 DSGVO (market location
   principle) and third-country exposure.
3. **Material scope** per rule (product with digital elements, AI system, cloud
   service, consumer product/service, accessibility).
4. **Temporal applicability:** entry into force, application date, transitional
   periods, and future obligations. Document future obligations as **upcoming**,
   not as currently violated.
5. **Obligation and sanction scope** (Art. 83 DSGVO, Art. 99 AI Act, Art. 64 CRA,
   § 43 BDSG, §§ 106/108b UrhG, § 143 MarkenG, § 23 GeschGehG, §§ 202a/303a
   StGB).
6. **For international publication:** check additional jurisdictions (at least
   USA: CCPA/CPRA, DMCA § 1201; UK: UK GDPR/DPA 2018) and document third-country
   transfers (Art. 44 ff. DSGVO, adequacy decision, SCC, TIA).

Inapplicable rules: record “not applicable + reason + date”.

## 4. Legal & Compliance Council (roles)

Roles are perspectives on existing Council roles (`expert-roles.md`,
`safety/security-privacy`, `product`, `ux-accessibility`, `devops`,
`devils-advocate`, `decision-arbiter`) — not new parallel bodies. Additional
specialist perspectives (`references/legal-council-roles.md`):

Software Legal Analyst · GDPR & Privacy Specialist · IP Specialist ·
Open Source Licensing Specialist · Regulatory Compliance Specialist ·
Security Compliance Engineer · Consumer Protection Specialist ·
Accessibility Specialist · Contract & API Terms Analyst ·
Independent Compliance Reviewer.

From L2, the compliance perspective is mandatory once a compliance trigger
(§ 6) exists; from L3, `Independent Compliance Reviewer` and `devils-advocate` are
also required. Genuine independence requires native subagents; inline-generated
perspectives must be marked as simulated. No Council inside a subagent.

## 5. Review scope (audit dimensions)

Every complete review covers the dimensions in
`references/privacy-audit-playbook.md` (privacy), `references/ip-license-playbook.md`
(copyright/IP/licenses), `references/third-party-contract-playbook.md`
(APIs/ToS/processing/transfers), and `references/toolchain.md` (technical review
tools) — at minimum: data inventory + data flow diagram, legal bases, data
subject rights, TOMs, deletion and retention concept, third-country transfers,
license inventory + compatibility, asset provenance, trademarks, contract/ToS
commitments, accessibility, supply chain/SBOM, and vulnerability handling.

**AI interfaces are a mandatory review point:** whether personal data,
credentials, prompts, documents, or telemetry inadvertently reach AI
providers/external APIs (default off, per-provider opt-in, redaction,
budget/retention behaviour, and training use in the provider's ToS).

## 6. Event-driven triggers (continuous governance)

**Light (incremental, rule-based, L0/L1):** routine changes without data flow,
licensing, or external impact; comments, refactoring, test fixes, formatting.

**In-depth (L2, targeted review of the affected dimension):** new
dependency/license, API/integration, data fields or database schema change,
logs/telemetry, assets, authentication/session/access-control changes, new AI
feature or provider change, cloud/synchronization integration, new audience or
market, reverse-engineering task, or changes to consent/browser storage/cookies.

**Complete (L3, full audit + artifact update):** before public or commercial
release; before store/app-store submission; before repository visibility changes;
when the controller/processor changes; when a new legal framework has an
application date; after a substantial development section; or on suspicion of
data leakage, license violation, or trademark infringement.

Evaluate triggers **before** the respective action (before commit/push/release,
see § 9), not after. No trigger → no review, documentation, or token use.

## 7. Risk classification

Schema, mandatory fields, likelihood, impact, residual risk, and confidence:
`references/risk-classification.md`. Levels: **Critical · High · Medium · Low ·
Informational · Unknown / Requires Legal Review**. Every finding contains:
description, affected files/components, legal basis/framework reference,
evidence, risk assessment, likelihood, potential impact, recommended action,
technical implementation, validation, residual risk, and confidence.
`Unknown / Requires Legal Review` is a permissible result that requires
documentation — but not a free pass.

## 8. Autonomous remediation — boundaries

**Permitted and preferred autonomously:** privacy-friendly architecture, data
minimization, local instead of cloud processing, secure defaults, reducing
third-party providers, access control, encryption, deletion and retention
mechanisms, secure logs (no secrets/PII), correct and complete license/copyright
marking, NOTICE updates, SBOM generation, open-source alternatives with
compatible licenses, and reproducible builds.

**Explicit human decision required:** license change, relicensing, removal of
existing copyright notices, acceptance or change of terms/ToS/DPA, entering paid
contracts, changing the legal basis, granting consent, changing the responsible
party, publishing legal texts with external effect, or deleting incriminating
records without a backup.

**Always escalate (qualified legal review):** trademark issues in product names,
patent risk, unclear origin/ownership of code or assets, AI-generated content
with unclear protectability, third-country transfers without adequacy/SCC, AI
Act risk classification, CRA product category, consumer-protection mandatory
texts, and contractual penalty/liability questions.

## 9. Git governance integration

`references/git-governance-policy.md` applies. In addition:

- **Compliance gate before push/release:** with open Critical/High findings in
  licensing, privacy, or security, do **not** publish publicly (no push to a
  public repository, no store submission, no visibility change). Development
  states remain local or in authorized private repositories; work continues.
- **Still permitted:** commits, private pushes, branches, worktrees, and PRs in
  private repositories — with documented residual risk.
- A finding blocks only the affected distribution path, not all development.
- Justify every gate decision with one line (finding ID, severity, action).

## 10. Compliance as Code — automation boundaries

Always report four categories separately:

1. **Fully automatable:** license file present, valid SPDX IDs, REUSE compliance,
   secret patterns, dependency license list, SBOM generation, known CVEs,
   header/CSP presence, axe-core violations, missing copyright line, prohibited
   licenses in the distribution tree.
2. **Partially automatable:** borderline license compatibility, PII flows
   (pattern detection + manual confirmation), ToS commitments, retention,
   telemetry detection.
3. **Context-dependent legal assessment:** legal basis, purpose limitation,
   necessity, balancing of interests, AI Act class, likelihood of trademark
   confusion.
4. **Not automatable:** contract interpretation, liability, patent questions,
   regulatory assessment, validity of consent in an individual case.

Store versioned policies and gates (OPA/Rego, Conftest, scripts under
`skill://legal-compliance` → `tools/`) and integrate them into CI/hooks where
technically sensible. A green gate attests to category 1, nothing else.

## 11. Documentation (only where needed)

Artifact catalogue and selection criteria:
`references/documentation-artifacts.md`. Minimum rules: `COMPLIANCE.md` (control
matrix + residual risk) and a `LEGAL-RISK-REGISTER` for every project with
external impact; `PRIVACY.md`, `SECURITY.md`, `LICENSE`,
`NOTICE`/`THIRD_PARTY_NOTICES`, SBOM (CycloneDX), data flow inventory, license
inventory, privacy threat model, deletion concept, TOM, VVT (Art. 30), and DSFA
(Art. 35) only when actually needed. No generic privacy texts that diverge from
actual software behaviour. No invented responsible parties, contract executions,
consents, or reviews. Language and audience must match the artifact's actual
target group.

## 12. Governance loop

Determine applicability + triggers → classify risk → choose Council depth →
review (gather evidence) → classify findings → autonomously fix what is
technically unambiguous → document residual risk → gate decision (Git/release) →
update artifacts → verify → next section.

The loop does not end with the session: artifacts and registers are the memory,
not the chat history.
