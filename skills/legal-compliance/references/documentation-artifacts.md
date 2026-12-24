# Dokumentationsartefakte — Katalog und Erforderlichkeitsprüfung

Version 1.0 · Regel: **nur erstellen, was tatsächlich erforderlich oder
sinnvoll ist**. Kein Artefakt ohne Prüfung der Erforderlichkeit; kein Artefakt
mit Inhalten, die nicht dem realen Softwareverhalten entsprechen.

## 1. Erforderlichkeitsprüfung

| Artefakt | Erforderlich wenn | Nicht erforderlich wenn |
|---|---|---|
| `COMPLIANCE.md` | Projekt mit Außenwirkung (Distribution, Kunden, Behörden, Store) | reines Wegwerf-Experiment |
| `LEGAL-RISK-REGISTER.md` | sobald ein Finding existiert (immer bei Audit) | keine Findings und keine offenen Fragen |
| `PRIVACY.md` / Datenschutzhinweis | personenbezogene Daten verarbeitet und Dritte/Endnutzer betroffen | keine PII, rein interne Verarbeitung ohne Betroffene |
| `SECURITY.md` + Disclosure Policy | Software wird an Dritte abgegeben | rein lokale Einzelplatznutzung ohne Weitergabe |
| `LICENSE` | jede Distribution (sonst keine Nutzungserlaubnis) | nie — Pflicht bei Weitergabe |
| `NOTICE` / `THIRD_PARTY_NOTICES` | Drittkomponenten/Assets mit Attributionspflicht ausgeliefert | nur intern, keine Distribution |
| SBOM (CycloneDX) | Distribution, Kunden-/Behördenanforderung, CRA-Vorbereitung | Prototyp ohne Weitergabe |
| Datenfluss-Inventar | mehr als triviale Datenverarbeitung, mehr als eine Senke | einzelne Datei ohne Netzwerk/Storage |
| Lizenzinventar | mehr als ~5 Abhängigkeiten oder Distribution | ja meist; Dokumentation der Quelle reicht |
| Privacy Threat Model (LINDDUN) | neue Technologie, KI, sensible Daten, viele Senken | Standard-CRUD ohne PII |
| Löschkonzept | personenbezogene Daten mit Aufbewahrung | keine Speicherung |
| TOM-Dokumentation (Art. 32) | Verantwortlicher/Auftragsverarbeiter-Rolle | keine PII |
| Verzeichnis von Verarbeitungstätigkeiten (Art. 30) | Verantwortlicher/Auftragsverarbeiter mit ≥ 250 MA **oder** nicht nur gelegentliche Verarbeitung / besondere Kategorien / Risiko (Art. 30 Abs. 5 beachten) | rein private Nutzung |
| DSFA (Art. 35) | Screening-Kriterium erfüllt (Privacy-Playbook § 2) | Screening negativ (Ergebnis dokumentieren!) |
| `COMPLIANCE-CONTROL-MATRIX` | mehrere Frameworks/Anforderungen zu belegen | einzelne Anforderung |
| Vulnerability Disclosure Policy | öffentlich distribuiert, Sicherheitserwartung von Dritten | interne Tools |

## 2. Mindestinhalte

**`COMPLIANCE.md`** — Scope + Stand, Rollen (Verantwortlicher/Hersteller),
anwendbare Normen mit Version und Status (anwendbar/nicht anwendbar +
Begründung), Control-Matrix (Anforderung → Beleg → Status → Restrisiko),
automatisierte Gates (Werkzeug + Version + Ergebnis), offene Punkte,
juristische Prüferfordernisse, Änderungsverlauf.

**`LEGAL-RISK-REGISTER.md`** — Tabelle nach
`references/risk-classification.md` (14 Pflichtfelder), sortiert nach Stufe,
mit Gate-Entscheidung je Finding.

**`PRIVACY.md`** — Datenkategorien, Zwecke, Rechtsgrundlagen, Empfänger,
Transfers + Grundlage, Retention, Betroffenenrechte (wie technisch umgesetzt),
Default-Verhalten, Abschaltpfade, KI-Grenzflächen. Muss mit dem Code
übereinstimmen; Abweichung = Finding.

**TOM-Dokument** — SDM-Gewährleistungsziele + konkrete Maßnahme + Beleg je
Ziel; keine Behauptungen ohne technische Entsprechung.

**DSFA** — strukturiert nach Art. 35 Abs. 7: systematische Beschreibung,
Notwendigkeit/Verhältnismäßigkeit, Risikobewertung für Rechte/Freiheiten,
Abhilfemaßnahmen, Restrisiko, Ergebnis. Die DSFA ist ein **Entwurf** des
Ingenieurs, nicht die behördlich anerkannte Bewertung.

## 3. Qualitätsregeln

- Sprache und Adressat an die tatsächliche Zielgruppe anpassen (Endnutzer vs.
  Audit vs. Behörde).
- Keine erfundenen Verantwortlichen, Firmen, Adressen, Verträge,
  Einwilligungen, Prüfungen, Zertifikate.
- Version/Datum jedes Artefakts, Quelle jeder externen Aussage.
- Diskrepanz zwischen Doku und Code: Code gewinnt, Doku wird korrigiert oder
  Code geändert — nie Doku beschönigen.
- Artefakte versioniert im Repo (nicht als Chat-Anhang), damit sie die Session
  überleben.
