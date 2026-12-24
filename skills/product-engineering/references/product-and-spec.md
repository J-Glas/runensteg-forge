# Product, Priorisierung & Spezifikation

Version 1.0 · Alles hier ist **Methodik**, kein Standard. Anwendung adaptiv;
keine Zeremonie ohne Entscheidungswirkung. Zahlen ohne Nutzerdaten sind
Annahmen und werden als solche gekennzeichnet.

## 1. Problemklärung (vor jeder Lösung)

| Frage | Warum |
|---|---|
| Welches konkrete Problem, in welcher Situation? | verhindert Lösungsfixierung |
| Wer hat es, wie oft, wie schmerzhaft? | Häufigkeit × Schmerz = Wert |
| Was tut die Person heute stattdessen? | Alternativen sind der Maßstab |
| Woran erkennt man Erfolg (beobachtbar)? | sonst kein „fertig" |
| Was passiert, wenn wir es **nicht** bauen? | Nicht-Bauen ist eine Option |

**Jobs to Be Done**: „Wenn ich \<Situation\> bin, will ich \<Motivation\>, damit
\<erwartetes Ergebnis\>." Ein Job, keine Persona-Fiktion.

## 2. Priorisierung (Werkzeugkasten, nicht Dogma)

| Methode | Wann | Fallstrick |
|---|---|---|
| **RICE** (Reach × Impact × Confidence / Effort) | viele Kandidaten vergleichen | Confidence ist Schätzung → kennzeichnen |
| **WSJF** (Cost of Delay / Job Size) | wenn Verzögerung Geld kostet | CoD ohne Daten = Annahme |
| **MoSCoW** | Scope-Verhandlung in einem Release | „Could" wird zur Wunschliste |
| **Kano** | Zufriedenheitswirkung verstehen | braucht echte Nutzerbefragung |
| **Impact/Effort-Matrix** | schnelle Triage | verleitet zu „quick wins" ohne Strategie |
| **Cost of Delay / CD3** | Reihenfolge bei knapper Zeit | Zahlen nur mit Belegen |
| **Pareto** | Fokus auf die 20 % Wirkung | Rest nicht ignorieren, wenn er Risiko trägt |
| **Opportunity Solution Tree** | Discovery-Struktur (Ziel → Chancen → Lösungen → Tests) | Baum ohne Tests ist Meinung |
| **Double Diamond** | Problemraum vor Lösungsraum | nicht als Phasen-Theater |
| **Value Proposition Canvas** | Fit Problem ↔ Lösung | Canvas ersetzt kein Gespräch |
| **Lean Startup / Build–Measure–Learn** | Unsicherheit hoch, billige Tests möglich | „MVP" ≠ unfertiges Produkt |
| **ODI** | wenn Kundenwünsche oberflächlich sind | aufwändig, nur bei großen Entscheidungen |
| **Story Mapping** | Release-Schnitt in Nutzerfluss | Karten ohne Akzeptanzkriterien sind Dekoration |

**Bewertungsdimensionen (immer gemeinsam):** Nutzen (Häufigkeit × Schmerz ×
Reichweite) · Aufwand (Bau **+** Wartung **+** Betrieb) · Risiko (Security,
Privacy, Recht, Zuverlässigkeit) · Strategie (passt es zum Produkt?) ·
Alternativen (gibt es Wiederverwendung/Nicht-Bauen?).

## 3. Feature-Bloat-Erkennung

Ein Feature ist verdächtig, wenn: es eine zweite Variante eines bestehenden
Elements ist · es nur „vollständig" wirkt · niemand es beschrieben hat, bevor es
gebaut wurde · es Konfiguration ohne Variation erzeugt · es dauerhaft Daten
oder Aufmerksamkeit kostet · es keinen beobachtbaren Erfolg hat.
Konsequenz: verkleinern, zusammenlegen, entfernen — nicht ausbauen.
Bestehende, vom Eigentümer gewünschte Funktionen werden **nicht** allein
aufgrund eines Scores entfernt; Vorschlag + Begründung genügt.

## 4. Specification-Driven Development

### Systemwahl (Entscheidung, nicht Menü)

| Option | Stand | Eignung |
|---|---|---|
| **Bestehende Projektkonvention** (z. B. `docs/ANFORDERUNGEN.md` als Single Source of Truth) | projektintern | **erste Wahl**, wenn vorhanden — kein zweites System daneben |
| **GitHub Spec Kit** (`github/spec-kit`, MIT, aktiv gepflegt) | verifiziert 2026-11-25 | gut für neue Projekte, CLI-getrieben (`/specify`, `/plan`, `/tasks`) |
| **OpenSpec** (`Fission-AI/OpenSpec`, MIT, aktiv gepflegt) | verifiziert 2026-11-25 | gut für Änderungs-Specs („change proposals") in bestehenden Repos |
| Gherkin/BDD | Werkzeug | bei Fachsprache und Abnahmetests, nicht für jede Story |
| ADR | Praxis | Architekturentscheidungen, je ≤ 1 Seite |

**Regel:** genau ein Spezifikationssystem pro Projekt. Ein zweites wird nur
eingeführt, wenn das erste nachweislich nicht trägt — und dann wird das erste
abgelöst, nicht ergänzt.

### Mindestinhalt einer Spezifikation (ab L2)

Problem · Ziel · Nutzerbedürfnis (Annahme kennzeichnen) · funktionale
Anforderungen · nichtfunktionale Anforderungen (Performance, Security,
Privacy, A11y) · Akzeptanzkriterien (prüfbar, nicht „benutzerfreundlich") ·
Edge Cases · **Nicht-Ziele** · Abhängigkeiten · Architekturentscheidung
(Verweis auf ADR) · Teststrategie · Rollback · Definition of Done.

Bei L1 genügt: ein Satz Ziel + 2–4 prüfbare Kriterien im Commit/Task.

### Traceability (leichtgewichtig)

Anforderungs-ID → implementierende Datei/Route → Test → Doku-Abschnitt.
Prüfung nach Implementierung: erfüllt der Code die Kriterien **nachweislich**
(Test/Lauf), oder nur scheinbar (Vorhandensein von Code)?

## 5. Definition of Ready / Done

**Ready** (L2+): Problem und Ziel klar, Akzeptanzkriterien prüfbar, Risiken
benannt, Abhängigkeiten bekannt, Aufwand grob geschätzt, Spezifikation
vorhanden (oder bewusst auf L1 verzichtet).

**Done:** Kriterien per Test/Lauf belegt · Gate-Status berichtet · Doku aktuell
· Rollback bekannt · keine neuen Blocking-Findings · Commit(s) atomar.
