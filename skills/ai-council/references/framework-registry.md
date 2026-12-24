# Unified Framework Registry — Index

Version 1.0 · 2026-11-25 · **Eine** Landkarte aller Frameworks, die diese
Infrastruktur nutzt. Keine Inhalte hier — jede Zeile nennt die kanonische
Detaildatei. Damit gibt es keine zweite Wahrheit.

Spalten: **Name** · **Kategorie** · **Detailquelle** (kanonisch) · **Aktivierung**
· **Runtime** · **Werkzeug/Beleg** · **Nicht-Anwendung**

## 1. Entscheidung & Governance

| Name | Kategorie | Detailquelle | Aktivierung | Werkzeug/Beleg |
|---|---|---|---|---|
| AI Council (L0–L3) | Methodik | `~/.agents/skills/ai-council/SKILL.md` | jede nichttriviale Entscheidung | Entscheidungsprotokoll im ADR-Template |
| Git Governance | Policy | `…/references/git-governance-policy.md` | jede Git-Handlung | `git log`, Register |
| Engineering Governance | Policy | `…/references/engineering-governance-policy.md` | jede Entwicklungsaufgabe | Gates, Findings |
| Legal & Compliance Governance | Policy | `…/references/legal-compliance-governance-policy.md` | Compliance-Trigger | `legal-compliance`-Skill |
| Capability Registry | Registry | `…/references/capability-registry.md` | Runtime-/Skill-Auswahl | Verifikationsprotokoll |

## 2. Qualität, Architektur, Tests

| Name | Kategorie | Detailquelle | Aktivierung | Werkzeug |
|---|---|---|---|---|
| ISO/IEC 25010:2023, 25000:2014, 25040:2024 | Standard | `software-quality/references/quality-framework-registry.md` | Qualitätsbewertung | Prüfdimensionen |
| SOLID/DRY/KISS/YAGNI/GRASP/SoC | Prinzip | ebd. §2 | jeder Entwurf | Anti-Dogma-Regel |
| C4, arc42, ADR, ATAM, QAW, Wardley, Fitness Functions | Methodik | ebd. §3, `product-engineering/references/architecture-and-sre.md` | Architekturentscheidung | ADR ≤ 1 Seite |
| Test Pyramid, TDD, BDD, Property-Based, Mutation, Contract | Methodik | ebd. §4 | Teststrategie | vitest, gezielte Mutation |
| Google Engineering Practices | Guideline | ebd. §1 | Code Review | Review-Raster |
| WCAG 2.2 AA, EN 301 549 V4.1.1, ISO 9241-210 | Standard/Norm | `product-engineering/references/ux-and-design.md` | UI-Änderung | axe-core + manuell |

## 3. Security

| Name | Kategorie | Detailquelle | Aktivierung | Werkzeug |
| Engineering Health Audit (`engineering-health-audit`) | Werkzeug + Methodik | `~/.agents/skills/engineering-health-audit/SKILL.md` | **nur auf ausdrücklichen Aufruf** (`/engineering-health-audit`, `scan --invoked`) | `scripts/eha.mjs`: built-in Analyzer, gitleaks, osv-scanner, syft, gates, Score |
|---|---|---|---|---|
| Git Publish Council (`git-publish-council`) | Werkzeug + Methodik | `~/.agents/skills/git-publish-council/SKILL.md` | **nur auf ausdrücklichen Aufruf** (`/git-publish-council`, `gpc push --invoked`) | `scripts/gpc.mjs`: 14 Gates, gitleaks über die ausgehende History, `ls-remote`-Verifikation, Conventional Commits |
| Project CodeGuard 1.5.0 | Regelwerk (Skill) | `~/.agents/skills/codeguard/SKILL.md` + `PROVENANCE.md` | **beim Schreiben** | 23 Regeln, always-apply + Tags |
| OWASP ASVS 5.0.0 | Guideline | `software-quality/references/security-framework-registry.md` | Review/Release | Control-Matrix SEC-* |
| OWASP Top 10:2025 / API Top 10 2023 / LLM 2026 / Agentic 2026 | Guideline | ebd. §1 | Bedrohungsauswahl | Threat Model |
| OWASP SAMM 2.2.0, SCVS 1.0, MASVS 2.1.0 | Guideline | ebd. §1 | Reifegrad/mobile | — |
| NIST SSDF SP 800-218 v1.1 (+218A) | Guideline | ebd. §1 | Prozessprüfung | — |
| MITRE CWE 5.0 / CAPEC 3.9 | Enumeration | ebd. §1 | jedes Security-Finding | CWE-ID im Finding |
| STRIDE, LINDDUN, Attack Surface | Methodik | ebd. §2, `legal-compliance/…/privacy-audit-playbook.md` | je Vertrauensgrenze | Threat Model |
| SLSA v1.2, OpenSSF Scorecard 5.7.0, SBOM (SPDX 3.0.1 / CycloneDX 1.7) | Standard/Werkzeug | ebd. §1 | Release/Distribution | `sbom.mjs`, osv-scanner |
| ISO/IEC 27001:2022, 27701:2025, 42001:2023, 37301:2021 | Standard | `legal-compliance/references/framework-registry.md` | Audit-Bezug | keine Zertifizierung behauptet |

## 4. Produkt, UX, Betrieb, Kosten, Agenten

| Name | Kategorie | Detailquelle | Aktivierung |
|---|---|---|---|
| JTBD, RICE, WSJF, MoSCoW, Kano, OST, Double Diamond, VPC, ODI, Story Mapping | Methodik | `product-engineering/references/product-and-spec.md` | Produktentscheidung |
| Spec-Driven Development (Projektkonvention · Spec Kit · OpenSpec) | Methodik | ebd. §4 | L2+ Feature |
| Nielsen 10, Laws of UX, Gestalt, Atomic Design, Tokens, HEART, SUS | Methodik | `product-engineering/references/ux-and-design.md` | UI/UX |
| SRE (SLI/SLO/Error Budget/Postmortem/RTO/RPO), Resilience-Patterns | Methodik | `product-engineering/references/architecture-and-sre.md` | Betrieb |
| DORA, CI/CD, GitOps, IaC, Reproducible Builds, SemVer 2.0.0, Conventional Commits | Methodik/Standard | ebd. | Release |
| FinOps, TCO, Unit Economics, Budgets | Methodik | ebd. §5 | Kostenfrage |
| Local-first (CRDT/OT/Event Sourcing nur bei Bedarf) | Methodik | ebd. §6 | Architektur |
| Agentenmuster, Context/Harness-Engineering, Evaluation, Modell-Routing | Methodik | `product-engineering/references/agentic-engineering.md` | eigene Methodik |

## 5. Recht (Detail in `legal-compliance`)

DSGVO · BDSG · TDDDG § 25 · DDG · UrhG · MarkenG · PatG · UWG · GeschGehG ·
BGB · AI Act (VO 2024/1689) · CRA (VO 2024/2847) · Data Act (VO 2023/2854) ·
NIS2/BSIG · ProdHaftG (09.12.2026) · BFSG → vollständige Tabelle mit
Inkrafttreten und Quellen: `legal-compliance/references/legal-source-registry.md`.

## 6. Auswahlregeln

1. **Genau ein** Framework pro Entscheidung; keine Parallelprüfung derselben
   Anforderung (Control-Matrix `software-quality/references/control-matrix.md`).
2. Je Aufgabe nur die Zeilen laden, deren Aktivierung zutrifft.
3. Details nur bei Bedarf öffnen (Datei-Referenz statt Volltext im Kontext).
4. Framework ohne Beleg (Version/Quelle) wird nicht zitiert.
5. Ein neues Framework ersetzt ein bestehendes oder wird nicht aufgenommen.
