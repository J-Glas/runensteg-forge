# Documentation artifacts — catalogue and necessity check

Version 1.0 · Rule: **create only what is actually required or useful**. No
artifact without a necessity check; no artifact whose contents diverge from
actual software behaviour.

## 1. Necessity check

| Artifact | Required when | Not required when |
|---|---|---|
| `COMPLIANCE.md` | project with external impact (distribution, customers, authorities, store) | disposable experiment only |
| `LEGAL-RISK-REGISTER.md` | once a finding exists (always during an audit) | no findings and no open questions |
| `PRIVACY.md` / privacy notice | personal data is processed and third parties/end users are affected | no PII, purely internal processing without data subjects |
| `SECURITY.md` + disclosure policy | software is provided to third parties | purely local single-user use without redistribution |
| `LICENSE` | every distribution (otherwise no permission to use) | never — mandatory for redistribution |
| `NOTICE` / `THIRD_PARTY_NOTICES` | third-party components/assets with attribution obligations are shipped | internal only, no distribution |
| SBOM (CycloneDX) | distribution, customer/regulatory requirement, CRA preparation | prototype without redistribution |
| Data flow inventory | more than trivial data processing, more than one sink | single file without network/storage |
| License inventory | more than ~5 dependencies or distribution | usually yes; documenting the source is sufficient |
| Privacy Threat Model (LINDDUN) | new technology, AI, sensitive data, many sinks | standard CRUD without PII |
| Deletion concept | personal data with retention | no storage |
| TOM documentation (Art. 32) | controller/processor role | no PII |
| Record of processing activities (Art. 30) | controller/processor with ≥ 250 staff **or** processing that is not only occasional / special categories / risk (note Art. 30(5)) | purely private use |
| DPIA (Art. 35) | screening criterion met (Privacy Playbook § 2) | negative screening (document the result!) |
| `COMPLIANCE-CONTROL-MATRIX` | multiple frameworks/requirements to evidence | single requirement |
| Vulnerability Disclosure Policy | publicly distributed, third parties have security expectations | internal tools |

## 2. Minimum contents

**`COMPLIANCE.md`** — scope + date, roles (controller/manufacturer), applicable
rules with version and status (applicable/not applicable + reason), control matrix
(requirement → evidence → status → residual risk), automated gates (tool +
version + result), open items, legal review requirements, change history.

**`LEGAL-RISK-REGISTER.md`** — table according to
`references/risk-classification.md` (14 mandatory fields), sorted by level, with
a gate decision for each finding.

**`PRIVACY.md`** — data categories, purposes, legal bases, recipients, transfers +
basis, retention, data subject rights (how implemented technically), default
behaviour, opt-out paths, AI interfaces. Must match the code; any discrepancy is a
finding.

**TOM document** — SDM assurance objectives + concrete measure + evidence per
objective; no claims without a technical counterpart.

**DPIA** — structured according to Art. 35(7): systematic description,
necessity/proportionality, risk assessment for rights and freedoms, mitigation
measures, residual risk, outcome. The DPIA is an engineer's **draft**, not an
assessment recognized by the authorities.

## 3. Quality rules

- Match language and audience to the actual target group (end user vs. audit vs.
  authority).
- No invented responsible parties, companies, addresses, contracts, consents,
  reviews, or certificates.
- Version/date for every artifact, source for every external claim.
- Discrepancy between documentation and code: code wins; correct the docs or
  change the code — never make the docs look better than reality.
- Version artifacts in the repository (not as chat attachments) so they survive
  the session.
