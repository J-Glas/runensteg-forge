# Security Framework Registry

Stand: 2026-11-25 · Nur verifizierte Versionen; `UNVERIFIED` = vor Zitierung
prüfen. Natur: **Standard** · **Guideline** · **Werkzeug** · **Methodik**.

## 1. Anwendungs- und Anforderungsstandards

| Name | Version/Stand | Natur | Quelle | Nutzung |
|---|---|---|---|---|
| OWASP ASVS | **5.0.0** (30.05.2025) | Guideline (de-facto Beschaffungsmaßstab) | https://owasp.org/www-project-application-security-verification-standard/ | Hauptanforderungskatalog für Reviews; Level nach Risiko (L1 Basis, L2 Standard, L3 hoch) |
| OWASP Top 10 | **2025** (8. Edition) | Guideline | https://top10.owasp.org/2025/ | Bewusstseins-/Priorisierungsliste, **kein** Prüfkatalog |
| OWASP API Security Top 10 | **2023** (einzige Editionen: 2019, 2023) | Guideline | https://owasp.org/API-Security/editions/2023/en/0x11-t10/ | API-Oberflächen (BOLA/BFLA, Rate Limits, Mass Assignment); **nicht** mit dem Top 10:2025 vermischen |
| OWASP SAMM | **2.2.0** | Methodik | https://owaspsamm.org/ | Reifegrad, Prozessverbesserung; nicht als Zertifikat |
| OWASP SCVS | **1.0** (2021), kein späteres Release | Guideline | https://scvs.owasp.org/ | Supply-Chain-Anforderungen; die Behauptung „vollständig vom NIST SSDF übernommen" ist **überzogen** — SSDF führt SCVS nur informativ |
| OWASP MASVS / MASTG / MASWE | **MASVS 2.1.0** (Jan 2024) · **MASTG 2.0.0** (Jul 2026) · MASWE | Guideline | https://mas.owasp.org/ | mobile Apps: MASVS = Anforderungen, MASTG = Tests, MASWE = Schwachstellenliste |
| OWASP Top 10 for LLM Applications | **2026** (Sept 2026) | Guideline | https://genai.owasp.org/top-10-for-llm-applications-2026/ | KI-Funktionen: Prompt Injection, Output Handling, Data Leakage |
| OWASP Top 10 for Agentic Applications | **2026** (09.12.2025, **ASI01–ASI10**) | Guideline | https://genai.owasp.org/ | Tool-/Agent-Berechtigungen, MCP-Grenzen, Agent-to-Agent-Vertrauen; ergänzt, ersetzt nicht die LLM-Liste |
| NIST SSDF SP 800-218 | **v1.1** (Feb 2022); 1.2 nur Entwurf; **SP 800-218A** (Generative AI, 2024) | Guideline (US-Beschaffung bindend) | https://csrc.nist.gov/pubs/sp/800/218/final | Prozessanforderungen (Prepare/Protect/Produce/Respond) |
| NIST SP 800-53 Rev. 5 / OSCAL | Rev. 5 + OSCAL | Standard (US) / Format | https://csrc.nist.gov | Control-Katalog und maschinenlesbares Format; nur bei Bedarf |
| MITRE CWE | **List 5.0**; CWE Top 25 = **2025** (CWE-1435) | Enumeration (de-facto Standard) | https://cwe.mitre.org/data/index.html | **Pflicht** zur Klassifizierung von Security-Findings. Version ≠ Top-25-Jahr; keine Gesamtzahl zitieren |
| MITRE CAPEC | **3.9** | Enumeration | https://capec.mitre.org/ | Angriffsmuster in Threat Models |
| SEI CERT Secure Coding | C: 2016 · C++: 2016 · Java: Wiki-Standard · zusätzlich Perl, Fortran, Android | Standard (community) | https://cmu-sei.github.io/secure-coding-standards/ | sprachspezifische Regeln; Wiki ist die lebende Fassung |
| SLSA | **v1.2** (12.11.2025) | Spezifikation | https://slsa.dev/spec/v1.2/ | Build-/Source-Provenienz; Level nur behaupten, wenn belegt |
| OpenSSF Scorecard | **v5.7.0** (19.11.2026), 18 Checks | **Werkzeug, kein Standard** | https://github.com/ossf/scorecard | Repo-Hygiene; Score ist eine „opinionated" Heuristik, kein Konformitätsnachweis |
| SBOM: SPDX 3.0.1 / CycloneDX 1.7 | s. Framework-Registry | Standard | spdx.dev / cyclonedx.org | Lieferkettennachweis |
| CISA/G7 „SBOM for AI – Minimum Elements" | Mitte 2026, freiwillig (Existenz bestätigt, exaktes Datum UNVERIFIED) | Guideline | cisa.gov | bei KI-Komponenten in der Lieferkette |
| ISO/IEC 27001:2022 | 2022 + Amd 1:2024 | Standard (zertifizierbar) | iso.org | Kontrollrahmen; keine Zertifizierung behaupten |
| ISO/IEC 27701:2025 | 2025 | Standard | iso.org | Privacy-Management (mit Legal-Skill abstimmen) |

## 2. Methoden

| Name | Natur | Quelle | Einsatz |
|---|---|---|---|
| STRIDE | Methodik (kein Versionsschema) | https://learn.microsoft.com/en-us/azure/security/develop/threat-modeling-tool-threats | Threat Model je Vertrauensgrenze: Spoofing, Tampering, Repudiation, Info Disclosure, DoS, Elevation |
| LINDDUN PRO/GO | Methodik | https://linddun.org | Privacy-Bedrohungen (mit `legal-compliance`) |
| Threat Modeling Manifesto | Methodik (2020, CC-BY-4.0) | https://www.threatmodelingmanifesto.org/ | 4 Fragen + Werte; keine Version, nach Jahr zitieren |
| Attack Surface Analysis / Reduction | Methodik | (OWASP) | jede neue Schnittstelle, jeder neue Endpunkt |
| Security by Design / Secure by Default / Defense in Depth / Zero Trust / Least Privilege / Fail Secure | Prinzip | — | Defaults prüfen, Rechte minimieren, Grenzen validieren |
| Shift-Left / Risk-Based Security | Methodik | — | Prüfung früh und risikoproportional |

## 3. Werkzeuge (lokal bevorzugt)

| Zweck | Werkzeug | Grenze |
|---|---|---|
| Secrets | gitleaks (Historie + Arbeitsbaum) | nur Muster, keine Logikfehler |
| Abhängigkeiten (CVE) | osv-scanner, `pnpm audit` | nur bekannte Schwachstellen |
| SBOM | syft, `tools/sbom.mjs` | Metadatenqualität der Pakete |
| SAST/Policy | semgrep, CodeQL (CI), conftest/OPA | False Positives; Regeln müssen gepflegt werden |
| Supply-Chain-Signatur | cosign, SLSA-Provenienz | erst bei Distribution nötig |
| Web-Dynamik | OWASP ZAP (nur gegen autorisierte Testinstanz) | nie gegen fremde Systeme |
| A11y | axe-core (im Repo vorhanden) | prüft nicht alles (z. B. Verständlichkeit) |

## 4. Zuordnung Anforderung → Framework (Kurzmatrix)

| Anforderung | Primärquelle | Ergänzend |
|---|---|---|
| Authentifizierung/Session | ASVS 5.0.0 Kap. Authentifizierung/Session | CodeGuard `authentication-mfa`, `session-management-and-cookies` |
| Zugriffskontrolle | ASVS 5.0.0 + CWE-284/639/862 | API Top 10 (BOLA/BFLA) |
| Eingabevalidierung/Injection | ASVS + CWE-20/79/89/78 | CodeGuard `input-validation-injection` |
| Datei-Upload/Handling | ASVS + CWE-22/434 | CodeGuard `file-handling-and-uploads` |
| Kryptografie | ASVS Kap. Krypto + CWE-327/328/330 | CodeGuard `crypto-algorithms`, `additional-cryptography` |
| Secrets | CWE-798 | CodeGuard `hardcoded-credentials`, gitleaks |
| Logging/Monitoring | ASVS Kap. Logging + CWE-532 | CodeGuard `logging` |
| Lieferkette | SSDF PS/SCVS + SLSA + CWE-1395 | osv-scanner, SBOM, `supply-chain-security` |
| KI/Agent-Flächen | OWASP GenAI + ASVS | CodeGuard `mcp-security`, `privacy-data-protection` |
| Privacy | DSGVO + LINDDUN | `legal-compliance` |

Keine dieser Zeilen ist ein Zertifizierungsnachweis. Ein erfülltes Control
bedeutet: Anforderung identifiziert, Maßnahme umgesetzt, Beleg vorhanden.
