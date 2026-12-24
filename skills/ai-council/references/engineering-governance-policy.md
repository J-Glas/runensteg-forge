# Engineering Governance Policy — AI Council (kanonisch)

Version 1.0 · Gültig ab 2026-11-25 · Kanonischer Ort:
`~/.agents/skills/ai-council/references/engineering-governance-policy.md`

Gilt global für alle Softwareentwicklungsaufgaben, Projekte, Repositories,
Branches, Worktrees, Sessions und Subagenten in Vibe, Oh My Pi, Pi und jedem
kompatiblen Harness. Operative Umsetzung: `skill://software-quality`,
`skill://codeguard`, `skill://legal-compliance`. **Supplementär:** hebt keine
System-, Sicherheits-, Projekt- oder Genehmigungsregeln auf.

## 1. Grundsätze

1. **Evidenz vor Behauptung.** Kein „fertig", „behoben", „sicher", „schneller"
   ohne Lauf, Test, Messung oder Diff. Werkzeugname ohne Version ist unvollständig.
2. **Risikoproportional.** Aufwand folgt Schaden × Wahrscheinlichkeit, nicht
   Gewohnheit. Triviale Änderungen bleiben trivial.
3. **Einfachheit gewinnt.** KISS/YAGNI schlagen Musterkonformität. Eine
   Abstraktion ohne zweiten Nutzer ist ein Finding, keine Tugend.
4. **Sicherheit von Anfang an.** CodeGuard-Regeln gelten beim *Schreiben*,
   nicht als Nachscan. Sicherer Default, minimale Rechte, jede Grenze validiert.
5. **Rechtstreue ist Teil der Qualität.** Lizenz, Datenschutz, Drittlandbezug
   werden vor Distribution geprüft (Legal-Policy), nicht danach.
6. **Keine Scheinnachweise.** Grüne Scans beweisen die automatisierbare
   Teilmenge. Zertifizierungen werden nie behauptet.
7. **Kein Vandalismus.** Bestehendes Verhalten und öffentliche Schnittstellen
   bleiben erhalten, solange keine begründete Änderung nötig ist. Fremde
   ungespeicherte Arbeit wird nicht überschrieben.
8. **Governance muss sich selbst rechtfertigen.** Jede Regel, jeder Skill,
   jeder Hook kostet Kontext und Aufmerksamkeit. Wird der Nutzen nicht belegt,
   wird die Komponente konsolidiert oder entfernt (§8).

## 2. Prüftiefe (L1/L2/L3)

L1 Routine · L2 Significant · L3 High Risk — Definition und Pflichtprüfungen:
`skill://software-quality` → `references/quality-gates.md`.
Pflicht-Eskalation: Sicherheitsfläche → mindestens L2; Auth, Krypto,
Migration, Release, Architektur → L3. Blast-Radius oder Irreversibilität
erhöhen die Stufe unabhängig von der Code-Menge.

## 3. Rollen

Bestehende Linsen (`references/expert-roles.md`) plus:
`legal-compliance` → `references/legal-council-roles.md` (Recht/Privacy/Lizenz)
und `software-quality` → siehe SKILL.md (Qualität/Security/Reliability/Test).
Product-, UX-, Architektur-, SRE-, FinOps- und Agentic-Perspektiven:
`skill://product-engineering`. Rollen sind Linsen, keine Prozesse; keine
Rolle ohne Einfluss auf die Entscheidung.

## 4. Engineering-Lifecycle (kompakt)

Discover → Assess → Specify (nur bei L2+) → Design (Alternativen) → Plan →
Isolate (Branch/Worktree) → Implement (klein) → Test → Review (Quality,
Security, Legal, UX) → Evaluate (Ziel erreicht?) → Integrate (Commit/Push) →
Release → Observe → Improve.

Bei L1 werden die Phasen zusammengefasst. Keine Prozessschritte ohne Nutzen;
keine Zeremonie für einen einzelnen Entwickler.

## 5. Gates

Klassen (Blocking/High/Non-blocking/Informational/Accepted/False-positive/
Unknown), Baseline-Ratchet, Suppressionsregeln und Release-Kriterien:
`skill://software-quality` → `references/quality-gates.md`.
Verbindlich: Blocking blockiert Integration/Release des betroffenen Ziels;
Unbekanntes wird als unbekannt berichtet; Suppression nur mit Begründung.

Gemessen wird mit deterministischen Werkzeugen: `engineering-health-audit`
(`~/.agents/bin/eha`) liefert Findings, Gates und Score für ein Repository —
**nur auf ausdrücklichen Aufruf**, nie automatisch, nie als Nebeneffekt einer
Codeänderung. Ohne Messung bleibt ein Gate `NOT VERIFIED`, nicht `PASS`.

## 6. Autonome Behebung — Grenzen

**Autonom:** Fehlerbehandlung, Timeouts, Validierung, Zugriffskontrolle,
Datenminimierung, sichere Defaults, tote Abhängigkeiten entfernen, Duplikate
zusammenführen, Tests ergänzen, Doku an Code angleichen, SBOM/Lizenzhinweise,
Importzyklen auflösen, Logs ohne Secrets.

**Nur mit menschlicher Entscheidung:** öffentliche API-/DB-Schema-Änderung,
Lizenzwechsel, Framework-/Datenbankwechsel, Neuentwicklung funktionierender
Module, Löschen von Features, Kostenpflichtige Dienste, Sicherheitsmodell-
Änderung (Auth-Verfahren), Release/Veröffentlichung mit offenem High-Finding.

**Immer eskalieren:** vermutete Sicherheitslücke im Feld (Disclosure-Pflicht),
Datenschutzverstoß, Patent-/Markenfrage, unklare Anforderung mit Produktfolge.

## 7. Git-Kopplung

Es gilt `references/git-governance-policy.md`. Ergänzend: atomare Commits pro
logischem Abschnitt; Quality-Gate-Ergebnis im Commit-Kontext nennen, wenn es
die Änderung trägt; keine Sammelcommits; kein Push bestätigter schwerwiegender
Sicherheitsprobleme oder Secrets in öffentliche Ziele; Recovery-Checkpoint vor
riskanter Migration; Worktrees nach Integration bereinigen.

## 8. Selbstkonsolidierung (Governance-Overhead)

Nach jeder größeren Erweiterung prüfen und belegen:

| Frage | Maßnahme bei „nein" |
|---|---|
| Deckt ein bestehender Skill/Rule die Anforderung schon? | neue Komponente zurückziehen, Quelle ergänzen |
| Wird die Komponente in echten Sessions geladen? | integrieren oder entfernen — kein toter Ballast |
| Kostet sie Kontext ohne Entscheidungswirkung? | kürzen, in Referenzdatei verschieben |
| Ist sie versioniert und wiederherstellbar? | Provenance/Backup nachziehen |
| Gibt es zwei Quellen für dieselbe Regel? | eine kanonische Quelle, andere wird Zeiger |

Maximiere nicht die Zahl der Frameworks, sondern den belegten Nutzen pro
eingesetztem Kontext.

## 9. Mikro-Anforderungen an jede Antwort mit technischem Anspruch

- Was wurde getan, was ist belegt, was ist offen — in dieser Reihenfolge.
- Zahlen mit Quelle (Lauf, Messung, Version).
- Restrisiko nennen, auch wenn es „kein erkennbares" ist.

## 10. Subagent-Handoff (verifizierte Lücke)

**Befund (2026-11-25, getestet):** Subagenten erben die globalen Rules
(`~/.vibe/AGENTS.md`, `~/.omp/agent/RULES.md`) **nicht**. Ein Subagent sieht
nur Skill-Beschreibungen und seine eigenen Instruktionen. Wer einen Subagenten
startet, muss die geltenden Regeln deshalb **mitgeben** — sonst arbeitet der
Subagent ohne Evidenz-, Security- und Git-Pflichten.

Pflichtblock für jede Delegation (in die Instruktionen kopieren, gekürzt):

```
Geltende Regeln (verbindlich):
- Evidenz vor Behauptung: nichts als "behoben"/"sicher" melden ohne echten Lauf; Ergebnis nennen.
- Sicherheit beim Schreiben: keine Secrets, Eingaben validieren, parametrisierte Queries,
  Ausgaben kodieren, Rechte minimal; CodeGuard-Regeln sinngemäß anwenden.
- Kein Schreiben/Ändern fremder Dateien außerhalb des Auftrags; keine Bestätigung erfinden.
- Kein Git-Commit/Push, außer ausdrücklich beauftragt.
- Am Ende: was getan, was belegt, was offen (in dieser Reihenfolge), plus Restrisiko.
```

Regel: kein rekursiver Council im Subagenten; keine Verdopplung des gesamten
Regelwerks — der Block ist die minimale, entscheidungsrelevante Teilmenge.
