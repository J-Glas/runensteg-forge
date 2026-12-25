# Security Framework Registry

Status: 2026-11-25 · Verified versions only; `UNVERIFIED` = check before citing.
Nature: **Standard** · **Guideline** · **Tool** · **Methodology**.

## 1. Application and requirements standards

| Name | Version/status | Nature | Source | Use |
|---|---|---|---|---|
| OWASP ASVS | **5.0.0** (30.05.2025) | Guideline (de facto procurement benchmark) | https://owasp.org/www-project-application-security-verification-standard/ | main requirements catalogue for reviews; level by risk (L1 basic, L2 standard, L3 high) |
| OWASP Top 10 | **2025** (8th edition) | Guideline | https://top10.owasp.org/2025/ | awareness/prioritization list, **not** a verification catalogue |
| OWASP API Security Top 10 | **2023** (only editions: 2019, 2023) | Guideline | https://owasp.org/API-Security/editions/2023/en/0x11-t10/ | API surfaces (BOLA/BFLA, rate limits, mass assignment); **do not** mix with Top 10:2025 |
| OWASP SAMM | **2.2.0** | Methodology | https://owaspsamm.org/ | maturity, process improvement; not a certificate |
| OWASP SCVS | **1.0** (2021), no later release | Guideline | https://scvs.owasp.org/ | supply-chain requirements; “fully adopted by NIST SSDF” is **overstated** — SSDF only references SCVS informatively |
| OWASP MASVS / MASTG / MASWE | **MASVS 2.1.0** (Jan 2024) · **MASTG 2.0.0** (Jul 2026) · MASWE | Guideline | https://mas.owasp.org/ | mobile apps: MASVS = requirements, MASTG = tests, MASWE = weakness list |
| OWASP Top 10 for LLM Applications | **2026** (Sept 2026) | Guideline | https://genai.owasp.org/top-10-for-llm-applications-2026/ | AI features: prompt injection, output handling, data leakage |
| OWASP Top 10 for Agentic Applications | **2026** (09.12.2025, **ASI01–ASI10**) | Guideline | https://genai.owasp.org/ | tool/agent permissions, MCP boundaries, agent-to-agent trust; supplements, not replaces, the LLM list |
| NIST SSDF SP 800-218 | **v1.1** (Feb 2022); 1.2 draft only; **SP 800-218A** (Generative AI, 2024) | Guideline (binding for US procurement) | https://csrc.nist.gov/pubs/sp/800/218/final | process requirements (Prepare/Protect/Produce/Respond) |
| NIST SP 800-53 Rev. 5 / OSCAL | Rev. 5 + OSCAL | Standard (US) / format | https://csrc.nist.gov | control catalogue and machine-readable format; only as needed |
| MITRE CWE | **List 5.0**; CWE Top 25 = **2025** (CWE-1435) | Enumeration (de facto standard) | https://cwe.mitre.org/data/index.html | **mandatory** for classifying security findings. Version ≠ Top 25 year; do not cite a total count |
| MITRE CAPEC | **3.9** | Enumeration | https://capec.mitre.org/ | attack patterns in threat models |
| SEI CERT Secure Coding | C: 2016 · C++: 2016 · Java: wiki standard · also Perl, Fortran, Android | Standard (community) | https://cmu-sei.github.io/secure-coding-standards/ | language-specific rules; wiki is the living version |
| SLSA | **v1.2** (12.11.2025) | Specification | https://slsa.dev/spec/v1.2/ | build/source provenance; claim a level only when evidenced |
| OpenSSF Scorecard | **v5.7.0** (19.11.2026), 18 checks | **Tool, not a standard** | https://github.com/ossf/scorecard | repository hygiene; score is an “opinionated” heuristic, not proof of conformity |
| SBOM: SPDX 3.0.1 / CycloneDX 1.7 | see Framework Registry | Standard | spdx.dev / cyclonedx.org | supply-chain evidence |
| CISA/G7 “SBOM for AI – Minimum Elements” | mid-2026, voluntary (existence confirmed, exact date UNVERIFIED) | Guideline | cisa.gov | AI components in the supply chain |
| ISO/IEC 27001:2022 | 2022 + Amd 1:2024 | Standard (certifiable) | iso.org | control framework; do not claim certification |
| ISO/IEC 27701:2025 | 2025 | Standard | iso.org | privacy management (coordinate with Legal skill) |

## 2. Methods

| Name | Nature | Source | Use |
|---|---|---|---|
| STRIDE | Methodology (no versioning scheme) | https://learn.microsoft.com/en-us/azure/security/develop/threat-modeling-tool-threats | threat model per trust boundary: Spoofing, Tampering, Repudiation, Info Disclosure, DoS, Elevation |
| LINDDUN PRO/GO | Methodology | https://linddun.org | privacy threats (with `legal-compliance`) |
| Threat Modeling Manifesto | Methodology (2020, CC-BY-4.0) | https://www.threatmodelingmanifesto.org/ | 4 questions + values; no version, cite by year |
| Attack Surface Analysis / Reduction | Methodology | (OWASP) | every new interface, every new endpoint |
| Security by Design / Secure by Default / Defense in Depth / Zero Trust / Least Privilege / Fail Secure | Principle | — | check defaults, minimize permissions, validate boundaries |
| Shift-Left / Risk-Based Security | Methodology | — | review early and proportional to risk |

## 3. Tools (local preferred)

| Purpose | Tool | Limit |
|---|---|---|
| Secrets | gitleaks (history + working tree) | patterns only, not logic errors |
| Dependencies (CVE) | osv-scanner, `pnpm audit` | known vulnerabilities only |
| SBOM | syft, `tools/sbom.mjs` | package metadata quality |
| SAST/policy | semgrep, CodeQL (CI), conftest/OPA | false positives; rules need maintenance |
| Supply-chain signature | cosign, SLSA provenance | needed only for distribution |
| Web dynamics | OWASP ZAP (authorized test instance only) | never against third-party systems |
| A11y | axe-core (present in repo) | does not check everything (e.g. comprehensibility) |

## 4. Requirement → framework mapping (summary)

| Requirement | Primary source | Supplementary |
|---|---|---|
| Authentication/session | ASVS 5.0.0 authentication/session chapters | CodeGuard `authentication-mfa`, `session-management-and-cookies` |
| Access control | ASVS 5.0.0 + CWE-284/639/862 | API Top 10 (BOLA/BFLA) |
| Input validation/injection | ASVS + CWE-20/79/89/78 | CodeGuard `input-validation-injection` |
| File upload/handling | ASVS + CWE-22/434 | CodeGuard `file-handling-and-uploads` |
| Cryptography | ASVS crypto chapter + CWE-327/328/330 | CodeGuard `crypto-algorithms`, `additional-cryptography` |
| Secrets | CWE-798 | CodeGuard `hardcoded-credentials`, gitleaks |
| Logging/monitoring | ASVS logging chapter + CWE-532 | CodeGuard `logging` |
| Supply chain | SSDF PS/SCVS + SLSA + CWE-1395 | osv-scanner, SBOM, `supply-chain-security` |
| AI/agent surfaces | OWASP GenAI + ASVS | CodeGuard `mcp-security`, `privacy-data-protection` |
| Privacy | DSGVO + LINDDUN | `legal-compliance` |

None of these rows is evidence of certification. A fulfilled control means:
requirement identified, measure implemented, evidence present.
