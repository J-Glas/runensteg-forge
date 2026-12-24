---
name: legal-compliance
description: "Load this skill for legal, regulatory, privacy, licence, IP or third-party-contract questions in a software project — before new dependencies, APIs, data flows, AI features, auth changes, telemetry, assets, releases or repository visibility changes. Risk-based, framework-verified compliance governance: applicability test first, evidence-backed findings, autonomous remediation within safe limits, explicit escalation of questions that need qualified legal review. Never a substitute for legal advice."
metadata:
  version: "1.0"
  spec: agentskills.io
  policy: "~/.agents/skills/ai-council/references/legal-compliance-governance-policy.md"
---

# Legal & Compliance — operative Umsetzung

Betreibt die kanonische Policy
`skill://ai-council` → `~/.agents/skills/ai-council/references/legal-compliance-governance-policy.md`.
Diese Datei ist der Einstieg; die Policy ist die verbindliche Quelle.

**Grenze, die immer gilt:** KI-generierte Bewertungen sind keine anwaltliche
Prüfung und keine verbindliche Rechtsberatung. Ergebnisse werden als
Ingenieurs-Bewertung mit Belegen und Konfidenz ausgewiesen; rechtlich offene
Fragen werden eskaliert, nicht entschieden.

## Wann laden

Trigger (Policy § 6): neue Dependency/Lizenz · neue API/Integration/ToS ·
neue Datenfelder oder Schemaänderung · neue Logs/Telemetrie/Cookies · neue
Assets (Bilder, Icons, Fonts, Modelle, Testdaten) · Änderungen an Auth,
Session, Zugriffskontrolle · neue KI-Funktion oder Providerwechsel ·
Cloud-/Sync-Integration · neue Zielgruppe/Markt · Reverse Engineering ·
Vor Release, Store-Einreichung, Repo-Sichtbarkeit, kommerzieller Nutzung.

Nicht laden bei reinen Formatierungs-, Kommentar- oder Testfixes ohne
Datenfluss- und Außenwirkung.

## Ablauf

1. **Anwendbarkeit** (`references/legal-source-registry.md`): Rolle
   (Verantwortlicher/Hersteller/Anbieter/Steward), territorial, sachlich,
   zeitlich. Nicht anwendbar ⇒ begründet dokumentieren, fertig.
2. **Umfang** proportional: leicht / vertieft / vollständig (Policy § 6).
3. **Prüfen** mit den Playbooks:
   - `references/privacy-audit-playbook.md` — Dateninventar,
     Datenflussdiagramm, Rechtsgrundlagen, Rechte, Retention, Transfers,
     TOM, DPIA-Screening, KI-Grenzflächen.
   - `references/ip-license-playbook.md` — Codebase, Assets, Dependencies,
     Lizenzkompatibilität, Copyleft, Attribution, Herkunft, Marken, Patente,
     Geschäftsgeheimnisse, KI-generierter Code.
   - `references/third-party-contract-playbook.md` — ToS/API/AUP,
     Automatisierung, Rate Limits, Trainingsnutzung, Subprozessoren,
     DPA, Kosten, Attribution.
   - `references/toolchain.md` — welche lokalen Werkzeuge wann (SBOM,
     Lizenzen, Secrets, SAST, Policies, Barrierefreiheit); keine
     redundanten Scanner, keine externen Scan-Dienste ohne Autorisierung.
4. **Bewerten** nach `references/risk-classification.md` (Critical/High/
   Medium/Low/Informational/Unknown — Requires Legal Review) mit allen
   Pflichtfeldern inkl. Konfidenz.
5. **Beheben**, was eindeutig und technisch lösbar ist (Policy § 8):
   Datenminimierung, sichere Defaults, Local-first, Lizenz-/Copyright-
   Kennzeichnung, NOTICE, SBOM, Zugriffskontrolle, Löschmechanismen.
   Alles andere: eskalieren oder Restrisiko dokumentieren.
6. **Dokumentieren** nach `references/documentation-artifacts.md` — nur
   erforderliche Artefakte, deckungsgleich mit dem realen Verhalten.
   Vorlagen: `templates/`.
7. **Gate** (Policy § 9): offene Critical/High in Lizenz, Datenschutz oder
   Sicherheit blockieren öffentliche Veröffentlichung — nicht die lokale
   Entwicklung.
8. **Verifizieren**: Nachweis je Finding (Datei/Zeile, Scanlauf, Test,
   Vertragsklausel). Ein grüner Scan ist Evidenz für automatisierbare
   Anforderungen, kein Konformitätsnachweis.

## Progressive disclosure

Nur laden, was der Schritt braucht — nie den ganzen Ordner:

| Datei | Zweck |
|---|---|
| `references/framework-registry.md` | verifizierte Standards, Versionen, Stand, Quelle |
| `references/legal-source-registry.md` | DE/EU-Normen, Anwendungsdaten, Software-Relevanz |
| `references/legal-council-roles.md` | zehn Compliance-Linsen, Verdrahtung mit dem Council |
| `references/privacy-audit-playbook.md` | Privacy-Prüfschritte + LINDDUN/SDM-Mapping |
| `references/ip-license-playbook.md` | Urheberrecht, OSS-Lizenzen, Assets, Marken |
| `references/third-party-contract-playbook.md` | ToS/DPA/Transfers/Subprozessoren |
| `references/toolchain.md` | Werkzeugauswahl und Grenzen |
| `references/risk-classification.md` | Stufen, Pflichtfelder, Konfidenz, Beispiele |
| `references/documentation-artifacts.md` | Artefaktkatalog + Erforderlichkeitsprüfung |
| `references/event-trigger-matrix.md` | Trigger → Prüftiefe → Artefakte (Kurzform) |
| `templates/` | COMPLIANCE.md, RISK-REGISTER, PRIVACY-NOTICE-Checkliste, VVT, DSFA-Screening, TOM |
| `tools/` | lokale Skripte (SBOM, Lizenzinventar, Secret-/PII-Muster, Gate) |

## Qualitätsregeln

- Version + Jahr jeder Framework-/Normnennung; Entwurfsstände nicht als final
  zitieren.
- Pflicht vs. freiwillig vs. Empfehlung explizit kennzeichnen.
- Keine generischen Rechtstexte; keine erfundenen Verantwortlichen,
  Verträge, Einwilligungen, Prüfungen.
- Fehlende Lizenzinformation ist **keine** Nutzungserlaubnis.
- Bestehende Copyright-Hinweise nicht ohne nachgewiesene Grundlage entfernen.
- Unlösbare Eigentums-/Herkunftsfragen bleiben offene Risiken mit
  Verantwortlichem „Eigentümer/juristische Prüfung".
- Für alle Runtimes identisch; nichts davon in System-Prompts kopieren.
