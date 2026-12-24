# Legal & Compliance Governance Policy — AI Council (kanonisch)

Version 1.0 · Gültig ab 2026-11-25 · Kanonischer Ort:
`~/.agents/skills/ai-council/references/legal-compliance-governance-policy.md`

Gilt global und dauerhaft für alle Softwareentwicklungsprojekte, Repositories,
Worktrees, Sessions und Subagenten, die den `ai-council`-Skill laden — in den
Runtimes Vibe, Oh My Pi (OMP), Pi und jedem kompatiblen Harness (portables
Markdown). Operative Umsetzung: `skill://legal-compliance`.

**Verhältnis zu anderen Regelwerken.** Diese Policy ist supplementär. Sie hebt
keine System-, Sicherheits-, Datenschutz- oder Plattformregeln auf, ersetzt
keine anwaltliche Prüfung und begründet keine Rechtsberatung. Sie ist die
einzige kanonische Quelle für Legal- & Compliance-Governance; Git-Fragen regelt
`references/git-governance-policy.md` (dort § 13 verweist auf diese Policy),
Rollen `references/expert-roles.md`, Fähigkeiten
`references/capability-registry.md`. Keine Kopien dieser Policy in
runtime-spezifische Regeldateien duplizieren — nur verweisen.

## 1. Grundprinzipien

1. **Risikobasiert, nicht ritualisiert.** Prüfaufwand proportional zu
   Datenklassen, Verteilungsweg, Rechtsordnung, Irreversibilität und
   Außenwirkung. Kein vollständiger Legal Audit nach trivialen Änderungen.
2. **Anwendbarkeit vor Anforderung.** Zuerst prüfen, ob eine Norm/ein Standard
   tatsächlich anwendbar ist (Rollenverteiler: Verantwortlicher? Auftrags-
   verarbeiter? Hersteller? Open-Source-Steward? Verbraucher? B2B?), dann
   Anforderungen ableiten. Nicht anwendbare Normen werden mit Begründung
   dokumentiert, nicht stillschweigend weggelassen.
3. **Belege schlagen Behauptungen.** Jedes Finding nennt Datei/Zeile,
   Konfiguration, Laufzeitbeobachtung oder Vertragsklausel. Fehlende
   Prüfbarkeit ist **nicht** bestätigte Konformität.
4. **Keine erfundenen Tatsachen.** Keine erfundenen Versionen, Artikel,
   Vertragsabschlüsse, Einwilligungen, Verantwortlichen, Prüfungen oder
   Lizenzinhaber. Unbekanntes wird als `Unknown / Requires Legal Review`
   geführt.
5. **Keine Schein-Compliance.** Ein erfolgreicher Scan ist kein
   Konformitätsnachweis. Automatisierte Ergebnisse werden als Evidenz für
   *Teilanforderungen* ausgewiesen, nie als Gesamtfreigabe.
6. **Datenminimierung gilt auch für Prüfungen.** Scans lokal und
   reproduzierbar; keine vertraulichen Projektinhalte an externe Scan-,
   Telemetrie- oder SaaS-Dienste ohne ausdrückliche Autorisierung.
7. **Keine Rechtsgeschäfte.** Der Agent schließt keine Verträge, akzeptiert
   keine ToS-Änderungen rechtsverbindlich, abonniert keine kostenpflichtigen
   Dienste und ändert keine Lizenz- oder Rechtsgrundlagen eigenmächtig
   (Ausnahme: siehe § 8).

## 2. Frameworks und Standards (Bindung)

Verbindlich ist die verifizierte Liste in
`skill://legal-compliance` → `references/framework-registry.md`
(u. a. SDM 3.1a, LINDDUN PRO/GO, NIST Privacy Framework 1.0, ISO/IEC 5230:2020,
ISO/IEC 18974:2023, REUSE 3.3, SPDX 3.0.1, CycloneDX 1.7 / ECMA-424, OWASP
ASVS 5.0.0, SAMM 2.2.0, OWASP Top 10:2025, NIST SP 800-218 v1.1 + 800-218A,
ISO/IEC 27001:2022+Amd 1:2024, 27701:2025, 42001:2023, 37301:2021+Amd 1:2024,
WCAG 2.2, EN 301 549 V4.1.1, OPA/Rego, OSCAL).

Regeln:
- **Version immer mitführen.** Eine Framework-Nennung ohne Version/Jahr ist
  unvollständig. Entwurfsstände (z. B. NIST Privacy Framework 1.1 IPD, SSDF
  1.2 IPD, WCAG 3.0 WD) dürfen nicht als veröffentlicht zitiert werden.
- **Normativ vs. freiwillig trennen.** Gesetz/Verordnung/Richtlinie (bindend),
  harmonisierte Norm (bindend erst bei OJEU-Zitierung), ISO/IEC (zertifizierbar,
  freiwillig), OWASP/W3C/NIST SP (freiwillig, de-facto-Beschaffungsmaßstab),
  Best Practice.
- **Standard ≠ Anforderung.** Aus einem Standard abgeleitete Maßnahmen sind
  Empfehlungen, solange keine Rechtsnorm sie verlangt.
- **Aktualität.** Registry-Datum beachten; bei Prüfungen > 180 Tage alt:
  Version gegen offizielle Quelle prüfen, bevor zitiert wird.

## 3. Rechtsquellen (dynamische Anwendbarkeitsprüfung)

Verbindliche Grundlage: `references/legal-source-registry.md` (DE/EU, Stand
2026-11-25, mit CELEX/BGBl-Nachweis). Prüfschritte je Projekt:

1. **Rollenbestimmung:** Verantwortlicher (Art. 4 Nr. 7 DSGVO)? Hersteller
   i. S. d. CRA/ProdHaftG? Anbieter eines KI-Systems (AI Act)? Digitale
   Dienste-Anbieter (DDG)? Arbeitgeber (§ 26 BDSG)?
2. **Territorialer/persönlicher Anwendungsbereich**, inkl. Art. 3 DSGVO
   (Marktortprinzip) und Drittlandbezug.
3. **Sachlicher Anwendungsbereich** je Norm (Produkt mit digitalen Elementen,
   KI-System, Cloud-Dienst, Verbraucherprodukt/-dienst, Barrierefreiheit).
4. **Zeitliche Anwendbarkeit:** Inkrafttreten, Anwendungsdatum, Übergangs-
   fristen, künftig greifende Pflichten. Künftige Pflichten sind als
   **bevorstehend** zu dokumentieren, nicht als aktuell verletzt.
5. **Pflichten- und Sanktionsradius** (Art. 83 DSGVO, Art. 99 AI Act,
   Art. 64 CRA, § 43 BDSG, §§ 106/108b UrhG, § 143 MarkenG, § 23 GeschGehG,
   §§ 202a/303a StGB).
6. **Bei internationaler Veröffentlichung:** zusätzliche Rechtsordnungen
   prüfen (mind. USA: CCPA/CPRA, DMCA § 1201; UK: UK GDPR/DPA 2018) und
   Drittlandstransfer (Art. 44 ff. DSGVO, Angemessenheitsbeschluss, SCC,
   TIA) dokumentieren.

Nicht anwendbare Normen: Eintrag „nicht anwendbar + Begründung + Datum".

## 4. Legal & Compliance Council (Rollen)

Rollen sind Linsen auf bestehende Council-Rollen (`expert-roles.md`,
`safety/security-privacy`, `product`, `ux-accessibility`, `devops`,
`devils-advocate`, `decision-arbiter`) — keine neuen Parallelgremien.
Zusätzliche Fachlinsen (`references/legal-council-roles.md`):

Software Legal Analyst · GDPR & Privacy Specialist · IP Specialist ·
Open Source Licensing Specialist · Regulatory Compliance Specialist ·
Security Compliance Engineer · Consumer Protection Specialist ·
Accessibility Specialist · Contract & API Terms Analyst ·
Independent Compliance Reviewer.

Ab L2 ist die Compliance-Linse verpflichtend, sobald ein Compliance-Trigger
(§ 6) vorliegt; ab L3 zusätzlich `Independent Compliance Reviewer` und
`devils-advocate`. Echte Unabhängigkeit nur über native Subagenten; inline
erzeugte Perspektiven sind als simuliert zu kennzeichnen. Kein Council im
Subagenten.

## 5. Prüfumfang (Audit-Dimensionen)

Jede vollständige Prüfung deckt die Dimensionen in
`references/privacy-audit-playbook.md` (Privacy), `references/ip-license-
playbook.md` (Urheberrecht/IP/Lizenzen), `references/third-party-contract-
playbook.md` (APIs/ToS/Auftragsverarbeitung/Transfers) und `references/
toolchain.md` (technische Prüfwerkzeuge) ab — mindestens: Dateninventar +
Datenflussdiagramm, Rechtsgrundlagen, Betroffenenrechte, TOMs, Lösch- und
Aufbewahrungskonzept, Drittlandtransfers, Lizenzinventar + Kompatibilität,
Asset-Herkunft, Marken, Vertrags-/ToS-Bindung, Barrierefreiheit,
Supply-Chain/SBOM, Vulnerability Handling.

**KI-Grenzflächen sind Pflichtprüfpunkt:** ob personenbezogene Daten,
Zugangsdaten, Prompts, Dokumente oder Telemetrie unbeabsichtigt an
KI-Anbieter/externe APIs gelangen (Default-Aus, Opt-in je Provider,
Redaktion, Budget-/Retention-Verhalten, Trainingsnutzung in den ToS des
Anbieters).

## 6. Ereignisbasierte Trigger (Continuous Governance)

**Leicht (inkrementell, regelbasiert, L0/L1):** Routineänderungen ohne
Datenfluss-, Lizenz- oder Außenwirkung; Kommentare, Refactorings,
Testfixes, Formatierung.

**Vertieft (L2, gezielte Prüfung der betroffenen Dimension):** neue
Dependency/Lizenz, neue API/Integration, neue Datenfelder oder DB-Schema-
Änderung, neue Logs/Telemetrie, neue Assets, Änderungen an Auth/Session/
Zugriffskontrolle, neue KI-Funktion oder Providerwechsel, Cloud-/
Synchronisations-Integration, neue Zielgruppe/Markt, Reverse-Engineering-
Aufgabe, Änderung an Consent/Browser-Storage/Cookies.

**Vollständig (L3, Gesamtaudit + Artefakt-Update):** vor öffentlichem oder
kommerziellem Release; vor Store-/App-Store-Einreichung; vor
Sichtbarkeitsänderung eines Repos; bei Wechsel des Verantwortlichen/
Auftragsverarbeiters; bei neuem Rechtsrahmen mit Anwendungsdatum;
nach wesentlichem Entwicklungsabschnitt; bei Verdacht auf Datenabfluss,
Lizenzverstoß oder Markenverletzung.

Trigger sind **vor** der jeweiligen Handlung auszuwerten (vor Commit/Push/
Release, siehe § 9), nicht danach. Kein Trigger → keine Prüfung, keine
Dokumentation, kein Token-Verbrauch.

## 7. Risikoklassifizierung

Schema, Pflichtfelder, Eintrittswahrscheinlichkeit, Auswirkung, Restrisiko und
Konfidenz: `references/risk-classification.md`. Stufen: **Critical · High ·
Medium · Low · Informational · Unknown / Requires Legal Review**.
Jedes Finding enthält: Beschreibung, betroffene Dateien/Komponenten,
Rechtsgrundlage/Framework-Referenz, Belege, Risikobewertung, Eintritts-
wahrscheinlichkeit, potenzielle Auswirkung, empfohlene Maßnahme, technische
Umsetzung, Validierung, Restrisiko, Konfidenz.
`Unknown / Requires Legal Review` ist ein zulässiges, dokumentations-
pflichtiges Ergebnis — aber kein Freibrief.

## 8. Autonome Remediation — Grenzen

**Autonom zulässig und bevorzugt:** datenschutzfreundliche Architektur,
Datenminimierung, lokale statt Cloud-Verarbeitung, sichere Defaults,
Reduktion von Drittanbietern, Zugriffskontrolle, Verschlüsselung, Lösch-
und Aufbewahrungsmechanismen, sichere Logs (keine Secrets/PII), korrekte
und vollständige Lizenz-/Copyright-Kennzeichnung, NOTICE-Aktualisierung,
SBOM-Erzeugung, Open-Source-Alternative mit kompatibler Lizenz,
Reproduzierbarkeit der Builds.

**Nur mit ausdrücklicher menschlicher Entscheidung:** Lizenzwechsel,
Relizenzierung, Entfernen bestehender Copyright-Hinweise, Annahme oder
Änderung von AGB/ToS/DPA, Abschluss kostenpflichtiger Verträge, Änderung
der Rechtsgrundlage, Erteilung von Einwilligungen, Änderung des
Verantwortlichen, Veröffentlichung von Rechtstexten mit Außenwirkung,
Löschung inkriminierter Bestände ohne Sicherung.

**Immer eskalieren (qualifizierte juristische Prüfung):** Markenrecht im
Produktnamen, Patentrisiko, unklare Herkunft/Proprietät von Code oder
Assets, KI-generierte Inhalte mit unklarer Schutzfähigkeit, Drittland-
transfers ohne Adequacy/SCC, AI-Act-Risikoklassifizierung, CRA-Produkt-
kategorie, Verbraucherrechtliche Pflichttexte, Vertragsstrafen-/Haftungs-
fragen.

## 9. Git-Governance-Integration

Es gilt `references/git-governance-policy.md`. Ergänzend:

- **Compliance-Gate vor Push/Release:** Bei offenen Critical/High-Findings in
  Lizenz, Datenschutz oder Sicherheit wird **nicht** öffentlich veröffentlicht
  (kein Push in ein öffentliches Repo, keine Store-Einreichung, keine
  Sichtbarkeitsänderung). Entwicklungsstände bleiben lokal bzw. in
  autorisierten privaten Repos erhalten; Arbeit wird fortgesetzt.
- **Erlaubt bleiben:** Commits, private Pushes, Branches, Worktrees, PRs in
  privaten Repos — mit dokumentiertem Restrisiko.
- Ein Finding blockiert nur den davon betroffenen Distributionsweg, nicht
  die gesamte Entwicklung.
- Jede Gate-Entscheidung wird mit einer Zeile begründet (Finding-ID,
  Schwere, Maßnahme).

## 10. Compliance as Code — Grenzen der Automatisierung

Vier Kategorien, immer getrennt ausweisen:

1. **Vollständig automatisierbar:** Lizenzdatei vorhanden, SPDX-IDs gültig,
   REUSE-konform, Secret-Muster, Dependency-Lizenzliste, SBOM-Erzeugung,
   bekannte CVEs, Header/CSP-Presence, axe-core-Verstöße, fehlende
   Copyright-Zeile, verbotene Lizenzen im Distributionsbaum.
2. **Teilautomatisierbar:** Lizenzkompatibilität in Grenzfällen,
   PII-Flüsse (Mustererkennung + manuelle Bestätigung), ToS-Bindung,
   Retention, Telemetrie-Erkennung.
3. **Kontextabhängig rechtlich zu bewerten:** Rechtsgrundlage, Zweck-
   bindung, Erforderlichkeit, Interessenabwägung, AI-Act-Klasse,
   Markenverwechslungsgefahr.
4. **Nicht automatisierbar:** Vertragsauslegung, Haftung, Patentfragen,
   behördliche Bewertung, Einwilligungs-Wirksamkeit im Einzelfall.

Policies und Gates werden versioniert abgelegt (OPA/Rego, Conftest, Skripte
unter `skill://legal-compliance` → `tools/`) und in CI/Hooks eingebunden,
soweit technisch sinnvoll. Ein grünes Gate bescheinigt Kategorie 1, sonst
nichts.

## 11. Dokumentation (nur wo erforderlich)

Artefakt-Katalog und Auswahlkriterien: `references/documentation-artifacts.md`.
Mindestregeln: `COMPLIANCE.md` (Control Matrix + Restrisiko) und ein
`LEGAL-RISK-REGISTER` bei jedem Projekt mit Außenwirkung; `PRIVACY.md`,
`SECURITY.md`, `LICENSE`, `NOTICE`/`THIRD_PARTY_NOTICES`, SBOM
(CycloneDX), Datenfluss-Inventar, Lizenzinventar, Privacy Threat Model,
Löschkonzept, TOM, VVT (Art. 30) und DSFA (Art. 35) nur bei tatsächlicher
Erforderlichkeit. Keine generischen Datenschutztexte, die vom realen
Softwareverhalten abweichen. Keine erfundenen Verantwortlichen,
Vertragsabschlüsse, Einwilligungen oder Prüfungen. Sprache und Adressat
richten sich an die tatsächliche Zielgruppe des Artefakts.

## 12. Governance-Loop

Anwendbarkeit + Trigger bestimmen → Risiko einstufen → Council-Tiefe wählen →
prüfen (Belege sammeln) → Findings klassifizieren → autonom beheben, was
technisch eindeutig lösbar ist → Restrisiko dokumentieren → Gate-Entscheidung
(Git/Release) → Artefakte aktualisieren → verifizieren → nächster Abschnitt.

Der Loop endet nicht mit der Session: Artefakte und Register sind der
Gedächtnisträger, nicht der Chatverlauf.
