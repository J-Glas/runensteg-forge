# COMPLIANCE — <Projekt>

Stand: <YYYY-MM-DD> · Verantwortlich: <Rolle/Person oder „nicht benannt">
· Geltungsbereich: <Repo/Artefakt/Distributionsweg>

> Ingenieurs-Bewertung, **keine Rechtsberatung**. Offene Rechtsfragen siehe
> „Juristische Prüfung erforderlich".

## 1. Rollen und Anwendbarkeit

| Frage | Antwort | Beleg/Quelle |
|---|---|---|
| Rolle DSGVO (Verantwortlicher/Auftragsverarbeiter/keine) | | |
| Hersteller i. S. d. CRA / ProdHaftG | | |
| Anbieter/Betreiber eines KI-Systems (AI Act) | | |
| Verbraucherprodukt/-dienst (BFSG, §§ 327 ff. BGB) | | |
| Distributionswege (Store, npm, Direktdownload, SaaS) | | |
| Jurisdiktionen der Nutzer | | |

## 2. Anwendbare Normen und Standards

| Norm/Standard | Version/Jahr | Status (anwendbar / nicht anwendbar / bevorstehend) | Begründung |
|---|---|---|---|
| DSGVO (VO (EU) 2016/679) | 2016/679 | | |
| TDDDG § 25 | Fassung 2026 | | |
| CRA (VO (EU) 2024/2847) | anwendbar ab 11.12.2027 | | |
| AI Act (VO (EU) 2024/1689) | gestaffelt | | |
| BFSG | seit 28.06.2025 | | |
| OWASP ASVS | 5.0.0 | | |
| ISO/IEC 27001 | 2022+Amd 1:2024 | | |
| WCAG / EN 301 549 | 2.2 AA / V4.1.1 | | |
| … | | | |

## 3. Control-Matrix

| ID | Anforderung | Quelle (Norm/Framework + Version) | Beleg (Datei/Test/Scan) | Status | Restrisiko |
|---|---|---|---|---|---|
| C-01 | | | | erfüllt / teilweise / offen | |

## 4. Automatisierte Gates

| Gate | Werkzeug + Version | Umfang | Ergebnis | Datum |
|---|---|---|---|---|
| Secrets | gitleaks 8.30.1 | Repo + Historie | | |
| Abhängigkeiten (CVE) | osv-scanner 2.7.1 | Lockfile | | |
| Lizenzen | license-policy.mjs | SBOM | | |
| SBOM | sbom.mjs (CycloneDX 1.7) | node_modules | | |
| Kennzeichnung | reuse 3.3 | Baum | | |
| Barrierefreiheit | axe-core | UI-Tests | | |
| Policies | conftest/OPA | Konfigurationen | | |

Ein grünes Gate belegt automatisierbare Anforderungen (Policy § 10), nicht
Rechtskonformität insgesamt.

## 5. Offene Punkte / juristische Prüfung erforderlich

| ID | Frage | Warum juristisch | Empfohlener Adressat |
|---|---|---|---|
| | | | |

## 6. Änderungsverlauf

| Datum | Änderung | Auslöser (Trigger) |
|---|---|---|
