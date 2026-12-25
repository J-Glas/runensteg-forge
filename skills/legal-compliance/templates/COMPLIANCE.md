# COMPLIANCE — <project>

As of: <YYYY-MM-DD> · Owner: <role/person or “not assigned”>
· Scope: <repository/artifact/distribution path>

> Engineering assessment, **not legal advice**. For open legal questions, see
> “Legal review required”.

## 1. Roles and applicability

| Question | Answer | Evidence/source |
|---|---|---|
| DSGVO role (controller/processor/none) | | |
| Manufacturer within the meaning of CRA / ProdHaftG | | |
| Provider/operator of an AI system (AI Act) | | |
| Consumer product/service (BFSG, §§ 327 ff. BGB) | | |
| Distribution paths (store, npm, direct download, SaaS) | | |
| User jurisdictions | | |

## 2. Applicable rules and standards

| Rule/standard | Version/year | Status (applicable / not applicable / upcoming) | Rationale |
|---|---|---|---|
| DSGVO (Regulation (EU) 2016/679) | 2016/679 | | |
| TDDDG § 25 | 2026 version | | |
| CRA (Regulation (EU) 2024/2847) | applicable from 11.12.2027 | | |
| AI Act (Regulation (EU) 2024/1689) | phased | | |
| BFSG | since 28.06.2025 | | |
| OWASP ASVS | 5.0.0 | | |
| ISO/IEC 27001 | 2022+Amd 1:2024 | | |
| WCAG / EN 301 549 | 2.2 AA / V4.1.1 | | |
| … | | | |

## 3. Control matrix

| ID | Requirement | Source (rule/framework + version) | Evidence (file/test/scan) | Status | Residual risk |
|---|---|---|---|---|---|
| C-01 | | | | fulfilled / partial / open | |

## 4. Automated gates

| Gate | Tool + version | Scope | Result | Date |
|---|---|---|---|---|
| Secrets | gitleaks 8.30.1 | repository + history | | |
| Dependencies (CVE) | osv-scanner 2.7.1 | lockfile | | |
| Licenses | license-policy.mjs | SBOM | | |
| SBOM | sbom.mjs (CycloneDX 1.7) | node_modules | | |
| Marking | reuse 3.3 | tree | | |
| Accessibility | axe-core | UI tests | | |
| Policies | conftest/OPA | configurations | | |

A green gate evidences automatable requirements (Policy § 10), not overall legal
conformity.

## 5. Open items / legal review required

| ID | Question | Why legal review is needed | Suggested recipient |
|---|---|---|---|

## 6. Change history

| Date | Change | Trigger |
|---|---|---|
