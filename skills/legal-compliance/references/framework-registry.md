# Framework & Standards Registry — Legal & Compliance

Verification date: **2026-11-25** · Checked against official publisher sources.
Each row gives a version/year and confidence. Recheck against the source after 180
days before citing. Drafts are explicitly marked as drafts and must not be cited
as published.

“Binding” column: **Law** (binding) · **Harmonized** (binding only when cited in
OJEU) · **Normative** (certifiable, participation voluntary) · **Voluntary**
(de facto procurement benchmark) · **Methodology** (procedure model).

## 1. Privacy & threat modelling

| Framework | Status 2026-11-25 | Binding | Official source | Confidence | Note |
|---|---|---|---|---|---|
| Standard Data Protection Model (SDM) | **3.1a** (adopted 14.05.2024, figures 3–5 revised 26.02.2025); 3.0 (24.11.2022) obsolete | Methodology (DSK recommendation, BSI IT-Grundschutz CON.2) | https://www.datenschutzzentrum.de/sdm/ | high | 7 **assurance objectives** (data minimization, availability, integrity, confidentiality, unlinkability, transparency, intervenability) → derive TOMs. Do not cite the older “protection objectives” terminology. |
| LINDDUN (PRO / GO) | **LINDDUN PRO** (DFD-based, decks) + **LINDDUN GO** (cards, 135-card deck); no formal versioning scheme | Methodology | https://linddun.org/ · https://linddun.org/pro/ | medium (version), low (license) | DistriNet/imec, KU Leuven. **License information not verifiable** — do not claim it. |
| NIST Privacy Framework | **1.0** (NIST CSWP 011, Jan 2020) is the only published version; **1.1 is Initial Public Draft only** (CSWP 40, 14.04.2025) | Voluntary | https://www.nist.gov/privacy-framework | high | Do not cite 1.1 as final. |
| Privacy by Design (Cavoukian) | 7 foundational principles, Resolution 2010 (IPC Ontario) | Voluntary (soft law) | https://www.ipc.on.ca/wp-content/uploads/resources/7foundationalprinciples.pdf | high | Legal binding arises from Art. 25 DSGVO, not PbD itself. |
| Privacy by Default | **Art. 25(2) DSGVO** (paragraph 1 = by design *and* by default; paragraph 3 = certification as evidence) | Law | https://eur-lex.europa.eu/eli/reg/2016/679/oj | high | |

## 2. Open source compliance & supply chain

| Framework | Status 2026-11-25 | Binding | Official source | Confidence | Note |
|---|---|---|---|---|---|
| OpenChain ISO/IEC 5230 | **ISO/IEC 5230:2020** (Ed. 1), confirmed in 2026 (Stage 90.93) | Normative | https://www.iso.org/standard/81039.html · https://openchainproject.org/license-compliance | high | License compliance program, not a tool requirement. |
| ISO/IEC 18974 | **ISO/IEC 18974:2023** (Ed. 1) — open-source **security** assurance | Normative | https://www.iso.org/standard/86450.html | high | Supplements 5230 with security assurances. |
| REUSE Specification | **3.3** (14.11.2024) | Voluntary | https://reuse.software/spec/ | high | Tool: `reuse` (FSFE), `reuse lint` / `reuse annotate`, `REUSE.toml`. |
| SPDX | **3.0.1** (Dec 2024; 3.0 Apr 2024). ISO/IEC 5962:2021 corresponds to **SPDX 2.2.1** | Voluntary (ISO only for 2.2.1) | https://spdx.dev/use/specifications/ | high | “SPDX = ISO standard” is correct only for 2.2.1. |
| CycloneDX | **1.7** (spec 2025-10) · **ECMA-424 2nd edition ratified 2025-12-10** (1st ed. = 1.6) | Voluntary (Ecma standard) | https://cyclonedx.org/specification/overview/ · https://ecma-international.org/publications-and-standards/standards/ecma-424/ | high | Media types `application/vnd.cyclonedx+json|xml`. |
| SBOM Minimum Elements | **CISA 2026 Minimum Elements (July 2026)** replaces NTIA 2021 (7 elements: Supplier, Component, Version, Unique ID, Dependencies, Author, Timestamp) | Voluntary (procurement/regulatory relevance) | https://www.cisa.gov/resources-tools/resources/2026-minimum-elements-software-bill-materials-sbom | high (existence), medium (element details) | Do not cite NTIA 2021 as current. |

## 3. Application security & secure development

| Framework | Status 2026-11-25 | Binding | Official source | Confidence | Note |
|---|---|---|---|---|---|
| OWASP ASVS | **5.0.0** (30.05.2025), replaces 4.0.3 (2021) | Voluntary | https://owasp.org/www-project-application-security-verification-standard/ | high | ~345 verifiable requirements, L1–L3. |
| OWASP SAMM | **2.2.0** (core release 06.07.2026) | Voluntary | https://owaspsamm.org/ | medium-high | “SAMM 3.0” is not substantiated. |
| OWASP Top 10 | **OWASP Top 10:2025** (8th edition) | Voluntary | https://top10.owasp.org/2025/ | high | Supply-chain failures newly included; SSRF folded into Broken Access Control. |
| NIST SSDF | **SP 800-218 v1.1** (Feb 2022) published; **SP 800-218r1 / 1.2 is IPD only** (Dec 2025); **SP 800-218A** (Generative AI, 2024) final | Voluntary (binding for US procurement) | https://csrc.nist.gov/pubs/sp/800/218/final · https://csrc.nist.gov/pubs/sp/800/218/a/final | high | 218A supplements, not replaces. |
| ISO/IEC 27001 | **27001:2022** + **Amd 1:2024** (Climate action); 93 Annex A controls | Normative | https://www.iso.org/standard/27001 | high | “27001:2026” does not exist; 2013 certificates expired on 31.10.2025. |
| ISO/IEC 27701 | **27701:2025** (14.10.2025) — **standalone PIMS**, no longer a 27001 extension | Normative | https://www.iso.org/standard/27701 | high (date), medium (transition) | Check transition periods for 2019 certificates before citing. |
| ISO/IEC 42001 | **42001:2023** (Ed. 1) — AI management system | Normative | https://www.iso.org/standard/42001 | high | |
| ISO/IEC 37301 | **37301:2021** + **Amd 1:2024** — compliance management system | Normative | https://www.iso.org/standard/88422.html | high | |

## 4. Accessibility

| Framework | Status 2026-11-25 | Binding | Official source | Confidence | Note |
|---|---|---|---|---|---|
| WCAG | **2.2** (W3C Rec 05.10.2023, update 12.12.2024) · 2.1 (update 06.05.2025) · **3.0 Working Draft only** (Sept 2026) | Voluntary (legal force via reference) | https://www.w3.org/TR/WCAG22/ · https://www.w3.org/TR/wcag-3.0/ | high | Target is 2.2 AA (referenced by EN 301 549 V4.1.1). |
| EN 301 549 | **V4.1.1** (published 02.09.2026) references **WCAG 2.2 AA**, Annex ZB + A.2 → European Accessibility Act; V3.2.1 (2021) was the previously cited version | Harmonized | https://www.etsi.org/deliver/etsi_en/301500_301599/301549/04.01.01_60/en_301549v040101p.pdf | high | Legal effect arises only with OJEU citation — check before making claims. |

## 5. Compliance as Code / Policy as Code

| Component | Status | Binding | Source | Note |
|---|---|---|---|---|
| Open Policy Agent (OPA) + Rego | CNCF graduated | Voluntary | https://www.openpolicyagent.org/ | De facto policy engine; `conftest` for policy tests in CI. |
| OPA Gatekeeper / Kyverno | current | Voluntary | https://open-policy-agent.github.io/gatekeeper/ | Kubernetes only. |
| NIST OSCAL | current (XML/JSON/YAML) | Voluntary | https://pages.nist.gov/OSCAL/ | Machine-readable control catalogues/SSP/assessment results. |
| “Compliance as Code” as a standard | **no normative standard** — umbrella term | — | — | Every “Compliance-as-Code standard vX” is a vendor claim. Anchors: ISO/IEC 27001, NIST SP 800-53 Rev. 5 + OSCAL, OWASP ASVS. |
| Risk-Based Compliance Management | methodology, not a certificate | — | ISO/IEC 37301 (CMS), ISO 31000 (risk management) | Risk-based means: effort ∝ likelihood × impact, documented. |
