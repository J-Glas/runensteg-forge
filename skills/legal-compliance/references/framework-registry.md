# Framework & Standards Registry — Legal & Compliance

Stand der Verifikation: **2026-11-25** · Geprüft gegen offizielle
Herausgeberquellen. Jede Zeile nennt Version/Jahr und Konfidenz.
Vor Zitierung nach 180 Tagen gegen die Quelle nachprüfen.
Entwurfsstände sind ausdrücklich als Entwurf markiert und dürfen nicht als
veröffentlicht zitiert werden.

Spalte „Bindung": **Gesetz** (bindend) · **Harmonisiert** (bindend erst bei
OJEU-Zitierung) · **Normativ** (zertifizierbar, Teilnahme freiwillig) ·
**Freiwillig** (de-facto-Beschaffungsmaßstab) · **Methodik** (Vorgehensmodell).

## 1. Privacy & Bedrohungsmodellierung

| Framework | Stand 2026-11-25 | Bindung | Offizielle Quelle | Konfidenz | Hinweis |
|---|---|---|---|---|---|
| Standard-Datenschutzmodell (SDM) | **3.1a** (verabschiedet 14.05.2024, Abb. 3–5 überarbeitet 26.02.2025); 3.0 (24.11.2022) überholt | Methodik (DSK-Empfehlung, BSI IT-Grundschutz CON.2) | https://www.datenschutzzentrum.de/sdm/ | hoch | 7 **Gewährleistungsziele** (Datenminimierung, Verfügbarkeit, Integrität, Vertraulichkeit, Nichtverkettbarkeit, Transparenz, Intervenierbarkeit) → TOM-Ableitung. Ältere „Schutzziele"-Terminologie nicht zitieren. |
| LINDDUN (PRO / GO) | **LINDDUN PRO** (DFD-basiert, Baumen) + **LINDDUN GO** (Karten, 135er-Deck); kein formales Versionsschema | Methodik | https://linddun.org/ · https://linddun.org/pro/ | mittel (Version), niedrig (Lizenz) | DistriNet/imec, KU Leuven. **Lizenzangabe nicht verifizierbar** — nicht behaupten. |
| NIST Privacy Framework | **1.0** (NIST CSWP 011, Jan 2020) ist die einzige veröffentlichte Version; **1.1 nur Initial Public Draft** (CSWP 40, 14.04.2025) | Freiwillig | https://www.nist.gov/privacy-framework | hoch | 1.1 nicht als final zitieren. |
| Privacy by Design (Cavoukian) | 7 Grundprinzipien, Resolution 2010 (IPC Ontario) | Freiwillig (Soft Law) | https://www.ipc.on.ca/wp-content/uploads/resources/7foundationalprinciples.pdf | hoch | Rechtliche Bindung entsteht über Art. 25 DSGVO, nicht über PbD selbst. |
| Privacy by Default | **Art. 25 Abs. 2 DSGVO** (Abs. 1 = by design *and* by default; Abs. 3 Zertifizierung als Nachweis) | Gesetz | https://eur-lex.europa.eu/eli/reg/2016/679/oj | hoch | |

## 2. Open Source Compliance & Supply Chain

| Framework | Stand 2026-11-25 | Bindung | Offizielle Quelle | Konfidenz | Hinweis |
|---|---|---|---|---|---|
| OpenChain ISO/IEC 5230 | **ISO/IEC 5230:2020** (Ed. 1), 2026 bestätigt (Stage 90.93) | Normativ | https://www.iso.org/standard/81039.html · https://openchainproject.org/license-compliance | hoch | Lizenz-Compliance-Programm, keine Tool-Vorschrift. |
| ISO/IEC 18974 | **ISO/IEC 18974:2023** (Ed. 1) — Open-Source-**Security**-Assurance | Normativ | https://www.iso.org/standard/86450.html | hoch | Ergänzt 5230 um Sicherheitszusagen. |
| REUSE Specification | **3.3** (14.11.2024) | Freiwillig | https://reuse.software/spec/ | hoch | Tool: `reuse` (FSFE), `reuse lint` / `reuse annotate`, `REUSE.toml`. |
| SPDX | **3.0.1** (Dez 2024; 3.0 Apr 2024). ISO/IEC 5962:2021 entspricht **SPDX 2.2.1** | Freiwillig (ISO nur für 2.2.1) | https://spdx.dev/use/specifications/ | hoch | „SPDX = ISO-Norm" nur für 2.2.1 korrekt. |
| CycloneDX | **1.7** (Spec 2025-10) · **ECMA-424 2. Edition ratifiziert 2025-12-10** (1. Ed. = 1.6) | Freiwillig (Ecma-Standard) | https://cyclonedx.org/specification/overview/ · https://ecma-international.org/publications-and-standards/standards/ecma-424/ | hoch | Medien `application/vnd.cyclonedx+json|xml`. |
| SBOM Minimum Elements | **CISA 2026 Minimum Elements (Juli 2026)** ersetzt NTIA 2021 (7 Elemente: Supplier, Component, Version, Unique ID, Dependencies, Author, Timestamp) | Freiwillig (Beschaffungs-/Regulierungsbezug) | https://www.cisa.gov/resources-tools/resources/2026-minimum-elements-software-bill-materials-sbom | hoch (Existenz), mittel (Elementdetails) | NTIA-2021 nicht mehr als aktuell zitieren. |

## 3. Application Security & Secure Development

| Framework | Stand 2026-11-25 | Bindung | Offizielle Quelle | Konfidenz | Hinweis |
|---|---|---|---|---|---|
| OWASP ASVS | **5.0.0** (30.05.2025), ersetzt 4.0.3 (2021) | Freiwillig | https://owasp.org/www-project-application-security-verification-standard/ | hoch | ~345 prüfbare Anforderungen, L1–L3. |
| OWASP SAMM | **2.2.0** (Core-Release 06.07.2026) | Freiwillig | https://owaspsamm.org/ | mittel-hoch | „SAMM 3.0" ist nicht belegt. |
| OWASP Top 10 | **OWASP Top 10:2025** (8. Edition) | Freiwillig | https://top10.owasp.org/2025/ | hoch | Supply-Chain-Failures neu aufgenommen; SSRF in Broken Access Control aufgegangen. |
| NIST SSDF | **SP 800-218 v1.1** (Feb 2022) veröffentlicht; **SP 800-218r1 / 1.2 nur IPD** (Dez 2025); **SP 800-218A** (Generative AI, 2024) final | Freiwillig (US-Beschaffung bindend) | https://csrc.nist.gov/pubs/sp/800/218/final · https://csrc.nist.gov/pubs/sp/800/218/a/final | hoch | 218A ergänzt, ersetzt nicht. |
| ISO/IEC 27001 | **27001:2022** + **Amd 1:2024** (Climate action); 93 Annex-A-Controls | Normativ | https://www.iso.org/standard/27001 | hoch | „27001:2026" existiert nicht; 2013-Zertifikate seit 31.10.2025 abgelaufen. |
| ISO/IEC 27701 | **27701:2025** (14.10.2025) — **eigenständiges PIMS**, keine 27001-Erweiterung mehr | Normativ | https://www.iso.org/standard/27701 | hoch (Datum), mittel (Transition) | Übergangsfristen der 2019er-Zertifikate vor Zitierung prüfen. |
| ISO/IEC 42001 | **42001:2023** (Ed. 1) — AI-Management-System | Normativ | https://www.iso.org/standard/42001 | hoch | |
| ISO/IEC 37301 | **37301:2021** + **Amd 1:2024** — Compliance-Management-System | Normativ | https://www.iso.org/standard/88422.html | hoch | |

## 4. Accessibility

| Framework | Stand 2026-11-25 | Bindung | Offizielle Quelle | Konfidenz | Hinweis |
|---|---|---|---|---|---|
| WCAG | **2.2** (W3C Rec 05.10.2023, Update 12.12.2024) · 2.1 (Update 06.05.2025) · **3.0 nur Working Draft** (Sept 2026) | Freiwillig (Rechtskraft via Verweis) | https://www.w3.org/TR/WCAG22/ · https://www.w3.org/TR/wcag-3.0/ | hoch | Prüfziel ist 2.2 AA (Referenz von EN 301 549 V4.1.1). |
| EN 301 549 | **V4.1.1** (veröffentlicht 02.09.2026) referenziert **WCAG 2.2 AA**, Annex ZB + A.2 → European Accessibility Act; V3.2.1 (2021) war zuvor die zitierte Fassung | Harmonisiert | https://www.etsi.org/deliver/etsi_en/301500_301599/301549/04.01.01_60/en_301549v040101p.pdf | hoch | Rechtliche Wirkung erst mit OJEU-Zitierung — vor Aussage prüfen. |

## 5. Compliance as Code / Policy as Code

| Baustein | Stand | Bindung | Quelle | Hinweis |
|---|---|---|---|---|
| Open Policy Agent (OPA) + Rego | CNCF graduated | Freiwillig | https://www.openpolicyagent.org/ | De-facto-Policy-Engine; `conftest` für Policy-Tests in CI. |
| OPA Gatekeeper / Kyverno | aktuell | Freiwillig | https://open-policy-agent.github.io/gatekeeper/ | Nur bei Kubernetes. |
| NIST OSCAL | aktuell (XML/JSON/YAML) | Freiwillig | https://pages.nist.gov/OSCAL/ | Maschinenlesbare Control-Kataloge/SSP/Assessment-Results. |
| „Compliance as Code" als Standard | **kein normativer Standard** — Sammelbegriff | — | — | Jede „Compliance-as-Code-Norm vX" ist eine Vendor-Behauptung. Anker: ISO/IEC 27001, NIST SP 800-53 Rev. 5 + OSCAL, OWASP ASVS. |
| Risk-Based Compliance Management | Methodik, kein Zertifikat | — | ISO/IEC 37301 (CMS), ISO 31000 (Risikomanagement) | Risikobasiert heißt: Aufwand ∝ Eintrittswahrscheinlichkeit × Auswirkung, dokumentiert. |
