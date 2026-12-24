# Quality & Security Gates

Version 1.0 · Gate-Stufen, Baseline, Suppression, Release-Kriterien.

## 1. Finding-Klassen (verbindlich)

| Klasse | Bedeutung | Wirkung |
|---|---|---|
| **Blocking** | Ausnutzbare Schwachstelle, Datenverlust/-korruption, Secret im Repo, Build/Test rot, Lizenz-/Rechtsverstoß | Commit auf Integrationsbranch nein; Release/Push öffentlich nein |
| **High** | Bestätigter Defekt mit erheblichem Risiko, fehlende Autorisierung an einer Grenze, instabile Kernfunktion | Vor Integration beheben oder mit Datum + Owner dokumentieren |
| **Non-blocking** | Qualitäts-/Wartbarkeitsmangel, keine akute Fehlerwirkung | Backlog mit Priorität |
| **Informational** | Beobachtung, Stilfrage, Messwert | nicht handeln, dokumentieren |
| **Accepted risk** | Bewusst getragen | Begründung + Owner + Datum + Bedingung der Neubewertung |
| **False positive** | Nach Prüfung kein Problem | Begründung im Code/Konfig (z. B. `# nosemgrep: rule -- reason`) |
| **Unknown / Not verified** | Nicht prüfbar | explizit benennen, nicht als „grün" zählen |

## 2. Gate-Stufen

| Stufe | Auslöser | Pflichtprüfungen |
|---|---|---|
| **L1 Routine** | kleiner Bugfix, Doku, Formatierung | Build/Typen, betroffene Tests, CodeGuard always-apply-Regeln, Secrets-Diff |
| **L2 Significant** | Feature, größeres Refactoring, neue Dependency | + Spec/Akzeptanzkriterien, Lint/statische Analyse, gezieltes Threat Model der berührten Grenzen, Dependency-Check (CVE/Lizenz), Review |
| **L3 High Risk** | Auth/Krypto/Migration/Release/Architektur | + vollständiges Threat Model, ASVS-Zuordnung, unabhängige Gegenprüfung, Regressionstests, Recovery-/Rollback-Nachweis, Performance-Messung |

Aufwand proportional zum Risiko. Kein L3-Ritual für einen Tippfehler.

## 3. Baseline und neue Schulden

- Bestehende Findings werden als **Baseline** festgehalten (Datei + Regel + ID).
- Neue Verstöße derselben Regel sind **blockierend**, auch wenn Altverstöße
  toleriert werden (Ratchet-Prinzip, wie der i18n-Ratchet im Repo).
- Baseline darf nur sinken, nicht wachsen — außer mit dokumentierter
  Begründung.

## 4. Suppression

Zulässig nur mit: Regel-ID, Begründung, warum kein echtes Risiko, Owner, Datum.
Nicht zulässig: pauschale Lint-Off-Schalter, `@ts-ignore` ohne Grund,
`continue-on-error` für Security-Jobs, deaktivierte Tests.

## 5. Release-Kriterien

1. Build, Typecheck, Tests grün (echt ausgeführt, Ergebnis genannt).
2. Keine Blocking-Findings; High-Findings entweder behoben oder mit Datum
   akzeptiert.
3. Keine Secrets in Historie/Diff.
4. SBOM + Lizenz-Gate aktuell (bei Distribution).
5. Rollback beschrieben (Version, Migration rückwärts, Daten-Backup).
6. Doku deckungsgleich mit dem Verhalten (mindestens Nutzer-sichtbare Flows).
7. Legal-Gate erfüllt (kein offenes Critical/High) — `legal-compliance`.

Ein Release ist **nicht** sicher, weil Scanner nichts gefunden haben. Diese
Aussage ist zu wiederholen, wo sie fehlt.
