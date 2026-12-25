---
name: brand-naming-clearance
description: Reproducible brand naming, domain availability and preliminary trademark clearance for software products. Defines the three-stage BRAND_AND_TRADEMARK_CLEARANCE gate (internal working name, closed-beta brand, public commercial brand), the evidence rules (authoritative registry data, documented screening scope, no invented results) and the boundary between internal rebranding work and public brand activation. Use when a product name is selected, changed or published, when domain or mailbox or package namespaces are claimed, or when a rebranding decision needs documented legal and naming evidence.
---

# Brand Naming & Trademark Clearance — canonical workflow

Reproducible brand discovery, domain availability checks, and preliminary trademark
clearance for software products. The **BRAND_AND_TRADEMARK_CLEARANCE** gate defines
three levels and blocks selectively:

| Level | Meaning | Gate requirement |
|---|---|---|
| **INTERNAL_WORKING_NAME** | internal project name, never publicly visible | no clearance needed; do not publish the name in stores/website |
| **CLOSED_BETA_BRAND** | name shown to beta testers (listings, installer, emails) | hard domain gates passed + collision screening with no material finding + documented residual risks |
| **PUBLIC_COMMERCIAL_BRAND** | public marketing, store publication, advertising | CLOSED_BETA requirements **plus** interactive registry collaboration (DPMAregister/TMview/WIPO, variant list) **plus** preferably a filed/registered mark |

**Rule:** an open public gate must never block development unnecessarily;
incomplete research must never authorize public brand activation. A high marketing
score cannot compensate for a failed legal/domain gate.

## When to load

- A product needs its first public name (working title carries a third-party mark
  or is generic).
- Before domain purchase, trademark filing, store listing, or rebranding.
- Revalidation of previous finalists (domains are first-come-first-served).

## Boundaries (always)

AI assessments are not legal advice. “LOW_PRELIMINARY” applies only to the
completed screening scope; official registry collaboration and professional review
remain owner/legal steps. Do not buy/register anything without the owner; do not
publish candidates; do not bypass anti-bot mechanisms — document CAPTCHA/WAF/
proof-of-work as SOURCE_CHALLENGED/SOURCE_REJECTED_BY_WAF, never as “no matches”.

## Procedure (funnel, deterministic where possible)

1. **GENERATE** (~100–200 candidates, strategy families, each with a rationale — no
   random syllables).
2. **NORMALIZE/SCREEN** — `scripts/screen.mjs` (+ custom candidate file via
   `CANDIDATES_FILE`): ASCII, length, forbidden patterns (X+AI/GPT/Hub/…), negative
   substrings, phonetic warnings (Cologne phonetics, Double Metaphone), known marks.
3. **DOMAIN GATE (hard)** — `scripts/domains.mjs "<list>"`: RDAP
   (.app→pubapi.registry.google, .de→rdap.denic.de, .tech→rdap.org) + WHOIS port 43
   (.de→whois.denic.de “Status: free”, .ai→whois.nic.ai) + supplementary TLDs
   (com/net/org/io/eu) with `--supplementary` and `DOMAIN_DELAY_MS=3000`. At least one
   verifiable required domain (.app/.de/.tech/.ai) is a hard minimum; .tech/.ai
   prices are suspected premium until registrar confirmation.
4. **COLLISION SCREENING** — multi-engine search per candidate (rate-limited,
   +software/app/company/trademark/marke/GmbH/GitHub), company-register mirrors,
   app-store mirrors, package registries; `scripts/trademarks.mjs` for the official
   TMview API (DE/EM/WO/US/GB/…; WAF-friendly pacing, document blocks).
5. **NEIGHBORHOOD (adversarial)** — `scripts/variants.mjs "<finalists>"` provides
   1-edit phonetic neighbors + Cologne codes; explicitly search high-risk variants
   (this finds real conflicts: e.g. Noscova→Noskova, libessa→Libresse).
6. **SCORE** — `scripts/score.mjs` with weighted subscores + gates (30 law/20
   domain/15 distinctiveness/10 memorability/10 international/5 extension/5 SEO/5
   ecosystem; gates: DOMAIN, MATERIAL_TRADEMARK_CONFLICT, EXISTING_SOFTWARE_BRAND,
   DISTINCTIVENESS, THIRD_PARTY_RIGHTS, LINGUISTIC_RISK, RESEARCH_COMPLETENESS,
   EVIDENCE_INTEGRITY).
7. **RE-VERIFY** — recheck finalists' domains immediately before recommendation.
8. **DOCUMENT** — `templates/decision-report.md`, evidence per candidate according
   to `templates/candidate-evidence.json`; never output NEVER classifications as
   NO_MATERIAL_MATCH_FOUND when the source was inaccessible.

## Evidence sources

- `references/clearance-playbook.md` — funnel, gates, scoring, elimination reasons.
- `references/domain-gate.md` — RDAP/WHOIS endpoints, registrar secondary sources,
  cost profiles.
- `references/trademark-sources.md` — registry access + interactive collaboration
  instructions.
- `scripts/` — deterministic, pure Node standard library, no dependencies.

Integrates the Legal & Compliance policy (`skill://ai-council` →
legal-compliance-governance); on compliance triggers the legal perspective is
mandatory (Council ≥ L2).

## Release evidence

Production Readiness Council evaluates BRAND_AND_TRADEMARK_CLEARANCE. Internal work can proceed. A closed beta needs a reviewed first-party identity and a review of the actual tester-facing surfaces and rights for that scope. Paid early access and public commercial activation require the full review. Asset provenance continues through the existing asset-ip-compliance gate.

For activation run the PRC audit with `--brand-scope closed-beta` or `--brand-scope public-commercial`, the exact `--brand-name` and `--brand-evidence` pointing at a private JSON decision file. An internal-only audit can use `--brand-scope internal-working`. A decision file uses the following fields.

| Field | Meaning |
| --- | --- |
| scope, candidate | Exact scope and candidate assessed |
| reviewedAt, validUntil | ISO-8601 instants set by the reviewer to document revalidation |
| ownerApproved | Boolean reflecting actual approval of the specified use |
| legalRisk | LOW_PRELIMINARY for the assessed scope |
| reportFile, reportSha256 | Relative file and SHA-256 binding this decision to the private evidence report |
| checks | Object keyed by required check identifier, each with status and an evidenceRef pointing to the section or record in the report |

Beta checks are `thirdPartyRights`, `testerFacingSurfaces` and `evidenceIntegrity`. Commercial checks are `domain`, `trademarkConflicts`, `softwareConflicts`, `distinctiveness`, `thirdPartyRights`, `linguisticRisk`, `researchCompleteness` and `evidenceIntegrity`. The checks record review of the underlying source observations. An automated decision-file check can establish integrity and completeness of the attestation fields. The substantive review remains the responsibility of the reviewer.

Retain all evidence locally. A decision file is created only when a real decision exists. Domain purchases, filings, publication and rebranding require separate authorization.
