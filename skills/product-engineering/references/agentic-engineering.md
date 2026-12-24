# Agentic Engineering — Muster, Kontext, Evaluation, Kosten

Version 1.0 · Betrifft die eigene Arbeitsweise (Harness, Prompts, Skills,
Delegation, Modellwahl). Grundlage: Anthropic „Building Effective Agents"
(https://www.anthropic.com/research/building-effective-agents), Praktiken aus
Context-/Harness-Engineering. Alles hier ist **Methodik**, keine Norm.

## 1. Wann überhaupt ein Agent?

| Aufgabe | Werkzeug |
|---|---|
| deterministisch, wiederholbar, prüfbar | **Skript/CI** (kein Agent) |
| Urteil nötig, Kontext muss gelesen werden | **Agent** |
| viele unabhängige Teilaufgaben | **parallele Subagenten** |
| eine Aufgabe, lange Kette | **ein Agent mit Plan** |

Regel: Ein Agent, der ein Skript ersetzen würde, ist eine Fehlerquelle mit
Tokenkosten. Umgekehrt: ein Skript, das Urteilsvermögen braucht, scheitert
still.

## 2. Muster

| Muster | Einsatz | Kosten/Risiko |
|---|---|---|
| **Prompt-Chaining** (feste Schritte) | klare Teilaufgaben, Validierung je Schritt | starr bei unerwartetem Verlauf |
| **Routing** | Klassifikation vor Bearbeitung (z. B. „Security-Review" vs. „Feature") | Fehlroute → falsche Werkzeuge |
| **Parallelization** (Sectioning/Voting) | unabhängige Prüfungen, Gegenprüfung | Token × n, aber echte Unabhängigkeit |
| **Orchestrator–Worker** | Teilaufgaben mit Isolation | Koordinationsaufwand, Kontextverlust |
| **Evaluator–Optimizer** | Qualität iterativ erhöhen (Code→Review→Fix) | Schleifenrisiko ohne Abbruchkriterium |
| **Plan-and-Execute** | mehrstufige Änderungen | Plan veraltet bei neuen Befunden |
| **Reflection** | Selbstkritik vor Abgabe | Selbstbestätigung statt Kritik, wenn unstrukturiert |
| **Progressive Disclosure** | Skills/Referenzen nur bei Bedarf laden | falsche Trigger → falsche Regeln |

## 3. Context-Engineering

- Kontext ist Budget: nur laden, was die Entscheidung braucht
  (SKILL.md → Referenzdatei → Detaildatei).
- Struktur vor Masse: Ziel, Constraints, Belege, offene Fragen — nicht
  Romanform.
- Verweise statt Kopien: eine kanonische Quelle, andere Stellen zeigen darauf.
- Kompression nach Abschluss eines Abschnitts: Ergebnisse als Datei
  (Plan/Findings), nicht als Chatverlauf.
- Nach Compaction: Artefakte (Register, Pläne) sind das Gedächtnis, nicht die
  Konversation.

## 4. Tool- und Harness-Engineering

- Werkzeuge klein und zweckgebunden; Ausgabe maschinenlesbar (`--json`), wenn
  ein Agent sie weiterverarbeitet.
- Fehlermeldungen enthält den nächsten Schritt (kein Stacktrace als UX).
- Deterministische Werkzeuge für Reproduzierbarkeit; Agenten für Urteil.
- Berechtigungen minimal; keine Auto-Approve-Erweiterung ohne Notwendigkeit.
- Hooks/Extensions nur, wenn sie eine Regel durchsetzen, die sonst vergessen
  wird — und dann idempotent und schnell.

## 5. Delegation

Delegieren, wenn: Teilaufgabe unabhängig, Ergebnis knapp (nur Antwort nötig),
Kontext des Hauptagenten sonst überliefe, oder eine echte Gegenprüfung gewünscht
ist. Nicht delegieren, wenn: die Aufgabe Verständnis des Gesamtkontexts
braucht, das Ergebnis nur aus einem Satz besteht, oder Koordination teurer ist
als die Arbeit. Jeder Subagent bekommt: Ziel, Inputs, Erfolgskriterien,
Rückgabeformat. Nie „mach das mal".

## 6. Evaluation (reproduzierbar, nicht behauptet)

1. **Aufgaben-Set** aus echten Projekttypen: Bugfix, Feature, Refactoring,
   Architekturentscheidung, Security-Review, Quality-Review, Git-Operation,
   Merge-Konflikt, Skill-Discovery, Test-Generierung, Doku, Recovery.
2. **Pro Aufgabe:** Akzeptanzkriterien, Startzustand (fixture), Bewertung
   durch **Test/Skript**, nicht durch Selbstauskunft des Agenten.
3. **Metriken:** Erfolgsquote (Kriterien erfüllt), Tests grün, Regressionen,
   Sicherheitsbefunde, Laufzeit, Token, Kosten, Anzahl Interventionen,
   fehlgeschlagene Versuche.
4. **Fairness:** gleiche Fixtures, gleiche Zeit-/Tokenlimits, keine
   Lösungs-Hinweise im Prompt, Bewertungsskript für den Agenten unveränderbar.
5. **Ergebnis:** Vergleich von Konfigurationen (Modell, Denktiefe, Skills) mit
   Zahlen; keine Behauptung von Verbesserung ohne Messung.
6. Öffentliche Benchmarks nur als Orientierung, nie als Entscheidungsgrundlage.

## 7. Modell- und Kosten-Routing

- Denktiefe nach Aufgabenrisiko: trivial/mechanisch → niedrig; Architektur,
  Security, Recht → hoch.
- Teures Modell für Urteil und Planung, günstiges für mechanische Umsetzung —
  aber nur, wenn die Qualität gemessen wurde (billigeres Modell, das zweimal
  nacharbeitet, ist teurer).
- Token sparen: Hashes/Caches statt Neuanalyse, inkrementelle Prüfungen,
  gezielte Greps statt Vollrepo-Lesen, Ausgabe filtern (`head`, `--json` +
  Selektion).
- Kosten pro validiertem Feature / behobenem Bug erfassen, nicht Token pro
  Antwort.
- Keine kostenpflichtigen Abos/Provider-Änderungen ohne ausdrückliche
  Entscheidung des Eigentümers.

## 8. Anti-Muster (in dieser Infrastruktur beobachtet oder vermieden)

Unnötige Council-Runden für triviale Aufgaben · zwei Frameworks über derselben
Entscheidung · Regeln in drei Kopien · Agenten, die Skripte ersetzen ·
Behauptungen ohne Lauf · Aufgabenabbruch nach Teilimplementierung ·
Wiederholung des gleichen fehlgeschlagenen Ansatzes · Kontext ohne
Struktur · Telemetrie/Netzaufrufe ohne Notwendigkeit · endlose
Optimierungsschleifen ohne Abbruchkriterium.
