# Shared control matrix (quality · security · legal · Git)

Version 1.0 · One matrix instead of four rule sets. Each row: one requirement, one
primary source, one piece of evidence, one gate. Areas: `legal-compliance`
(law/privacy/licensing), `software-quality` (code/security/reliability), and
`ai-council` (decisions/Git).

| ID | Requirement | Primary source (version) | Evidence | Gate | Skill |
|---|---|---|---|---|---|
| QA-01 | Types/build pass | project contract (`tsconfig`) | `pnpm typecheck` | L1+ | software-quality |
| QA-02 | Functional tests for changed logic | Test Pyramid | `pnpm test` | L1+ | software-quality |
| QA-03 | Test strength (a defect would turn it red) | mutation/fault injection | targeted mutation | L3 | software-quality |
| QA-04 | No cyclic imports | Evolutionary Architecture (fitness function) | `import-cycles.mjs` | L2+ | software-quality |
| QA-05 | No unused dependencies | YAGNI/dependency hygiene | `knip` (configured) | L2 | software-quality |
| QA-06 | Duplication below threshold | DRY (pragmatic) | `jscpd` | L2 | software-quality |
| QA-07 | Error handling at every boundary (timeout, error path) | reliability/SRE practice | code + test | L2+ | software-quality |
| QA-08 | Concurrency: no races/deadlocks in critical paths | SRE/reliability | test/review | L3 | software-quality |
| QA-09 | Performance measured, not estimated | ISO/IEC 25010 Performance | measurement | L3 | software-quality |
| QA-10 | Accessibility (WCAG 2.2 AA) | WCAG / EN 301 549 | axe tests | L2+ | software-quality |
| SEC-01 | No secrets in code/history | CWE-798, CodeGuard 1.x | gitleaks | L1+ | software-quality |
| SEC-02 | Inputs validated, outputs encoded | ASVS 5.0.0, CWE-20/79 | CodeGuard rules, review | L2+ | software-quality |
| SEC-03 | Parameterized queries | CWE-89 | review/test | L2+ | software-quality |
| SEC-04 | Access control at every boundary, deny by default | ASVS, CWE-284/639 | review/test | L2+ | software-quality |
| SEC-05 | Modern cryptography, no home-grown crypto | ASVS, CWE-327 | CodeGuard 1-crypto | L2+ | software-quality |
| SEC-06 | Dependencies without known CVEs (high/critical) | OSV/SSDF | osv-scanner, `pnpm audit` | L2+ | software-quality |
| SEC-07 | Current SBOM + license inventory | CRA preparation, CycloneDX 1.7 | `compliance/` | release | legal-compliance |
| SEC-08 | No public exposure of local services | least privilege | manifest/bind config | L2+ | software-quality |
| SEC-09 | AI/tool boundaries: prompt injection, data sending | OWASP GenAI | review + `pii-flow-scan` | L2+ | software-quality + legal-compliance |
| LEG-01 | License/copyright position resolved | UrhG, ISO/IEC 5230 | license inventory | release | legal-compliance |
| LEG-02 | Privacy: purpose, legal basis, minimization | DSGVO Art. 5/6/25 | data flow inventory | release | legal-compliance |
| LEG-03 | Third-country transfers documented | DSGVO Art. 44 ff. | `THIRD-PARTY-APIS.md` | release | legal-compliance |
| LEG-04 | Documentation matches behaviour | Art. 13 DSGVO, UWG § 5 | diffs | release | legal-compliance |
| GIT-01 | Atomic commits, no omnibus commits | Git governance policy | `git log` | every commit | ai-council |
| GIT-02 | No secrets/artifacts committed | Policy §7 | review + gitleaks | every commit | ai-council |
| GIT-03 | Public publication only without open Critical/High | Policy §13 | risk register | release | ai-council |
| AGT-01 | No unevidenced success (build/test claim without a run) | Policy §2 | tool output | every response | ai-council |

## Rule against redundancy

Assign a need to **one** control ID. A new framework does not justify a new row if
an existing ID already covers the requirement; at most it extends the source. If
skills conflict: law (LEG) > security (SEC) > quality (QA) > style.
