# Quality Framework Registry — Standards für Code, Architektur, Tests

Stand: 2026-11-25 · Versionen gegen offizielle Quellen geprüft, wo angegeben;
`UNVERIFIED` heißt: vor Zitierung prüfen, nicht als Fakt verwenden.
Natur je Eintrag: **Standard** (normativ/zertifizierbar) · **Guideline**
(etablierte Praxis eines Herausgebers) · **Methodik** (Vorgehensmodell) ·
**Prinzip** (Heuristik, keine Anforderung) · **Werkzeug**.

## 1. Produktqualität und Bewertung

| Name | Version/Stand | Natur | Quelle | Konfidenz | Nutzung im Council |
|---|---|---|---|---|---|
| ISO/IEC 25010 (Produktqualitätsmodell) | **ISO/IEC 25010:2023** (Ed. 2, Nov 2023, **9** Merkmale); 2011 zurückgezogen | Standard | https://www.iso.org/standard/78176.html | hoch | Qualitätsmerkmale als Prüfdimensionen. Quality-in-use ist **ausgelagert** nach ISO/IEC 25019:2023 — nicht mehr in 25010 zitieren |
| ISO/IEC 25000 (SQuaRE Guide) | **25000:2014** (Ed. 2), 2026 bestätigt — **keine** 2024er-Neuauflage | Standard | https://www.iso.org/standard/64764.html | hoch | Rahmen; nur bei Audit-Bedarf zitieren |
| ISO/IEC 25040 (Evaluierungsprozess) | **25040:2024** (Ed. 2); 2011 zurückgezogen | Standard | https://www.iso.org/standard/83467.html | hoch | deckt ICT-Produkte, Daten und IT-Services; im Alltag selten nötig |
| Google Engineering Practices (Code Review) | fortlaufend, **CC-BY-3.0** | Guideline | https://google.github.io/eng-practices/review/ | hoch | Review-Maßstab: kleine CLs, „why" im Kommentar, Nit vs. Blocker |
| Clean Code / Clean Architecture | Buchwerke, keine Norm | Prinzip | — | — | Heuristik, nie als Anforderung zitieren |
| Technical Debt Management | Methodik | Methodik | (SonarQube/SEI-Praxis) | mittel | Debt-Register mit Zins/Wartungsaufwand |

## 2. Design- und Architekturprinzipien

SOLID · DRY · KISS · YAGNI · GRASP · Separation of Concerns · Single Source of
Truth · Clean/Hexagonal Architecture · DDD · Modular Architecture · High
Cohesion/Low Coupling · Design by Contract · Fail Fast · Least Astonishment ·
Twelve-Factor App (https://12factor.net, Guideline).

**Verbindliche Anwendungsregel (Anti-Dogma):** Diese Prinzipien sind
Heuristiken, keine Anforderungen. Sie gelten als verletzt, wenn ein *belegbarer*
Nachteil entsteht (doppelte Änderungspflicht, Fehleranfälligkeit, erschwerte
Testbarkeit). Eine Abstraktion ohne zweiten Nutzer, ein Interface ohne
Variante oder eine Schicht ohne Aufgabe ist ein Finding, keine Tugend.

| Baustein | Wann sinnvoll | Wann Überengineering |
|---|---|---|
| Interface/Port + Adapter | ≥ 2 Implementierungen oder Testbarkeit an Systemgrenze | eine Implementierung, kein Testbedarf |
| Domain-Schicht | nichttriviale Regeln, mehrere Einstiegspunkte | CRUD mit einer Route |
| Event-getrieben | echte Entkopplung, mehrere Verbraucher | ein Konsument, synchron ausreichend |
| Microservices | unabhängige Skalierung/Deployment-Teams | ein Team, ein Deployment (Monolith bevorzugen) |
| Design Pattern | benennbares Problem, bekanntes Muster | Muster als Selbstzweck |

## 3. Architekturdokumentation und Entscheidungen

| Name | Stand | Natur | Quelle | Nutzung |
|---|---|---|---|---|
| C4 Model | fortlaufend | Methodik | https://c4model.com | Kontext/Container/Component-Diagramme, nur so tief wie nötig |
| arc42 | 2.x | Methodik/Template | https://arc42.org | Dokumentationsstruktur für größere Systeme |
| ADR (Architecture Decision Record) | Praxis | Methodik | (Nygard-Format) | `ai-council` → `references/decision-record-template.md`; ein ADR pro wesentlicher Entscheidung, ≤ 1 Seite |
| ATAM (Architecture Tradeoff Analysis) | SEI | Methodik | https://www.sei.cmu.edu | bei L3-Architekturentscheidungen: Qualitätsattribute + Trade-offs explizit |
| Quality Attribute Workshop | SEI | Methodik | sei.cmu.edu | Anforderungsklärung bei unklaren NFRs |
| Wardley Mapping | fortlaufend | Methodik | https://learnwardleymapping.com | Make-or-Buy, Sourcing-Entscheidungen |
| Evolutionary Architecture / Fitness Functions | fortlaufend | Methodik | (Ford/Parsons/Kua) | Architekturregeln als automatisierte Tests (z. B. Import-Grenzen) |
| Reversibility / TCO-Analyse | Methodik | Methodik | — | Pflicht bei irreversiblen Entscheidungen |

## 4. Test- und Qualitätssicherung

| Name | Stand | Natur | Quelle | Nutzung |
|---|---|---|---|---|
| Test Pyramid | Praxis | Methodik | (Cohn; Google Testing Blog) | viele schnelle Unit-Tests, wenige E2E; invertierte Pyramide = Finding |
| TDD (Red-Green-Refactor) | Praxis | Methodik | — | bei klaren Anforderungen und Logik mit Regeln |
| BDD / Gherkin | Praxis | Methodik | https://cucumber.io/docs/gherkin/ | bei Fachsprache/Abstimmung, nicht für jede Unit |
| Property-Based Testing | Werkzeugklasse | Werkzeug | fast-check (JS), Hypothesis (Py) | Parser, Serializer, Invarianten, Grenzwerte |
| Mutation Testing | Werkzeugklasse | Werkzeug | Stryker (JS), PIT (Java), mutmut (Py) | beweist Teststärke; teuer → gezielt auf Kernmodulen |
| Contract Testing | Werkzeugklasse | Werkzeug | Pact | bei getrennten Consumer/Provider-Teams |
| Risk-Based Testing | Methodik | Methodik | — | Prüftiefe nach Schaden × Wahrscheinlichkeit |
| Test Smells (Assertion-free, Mock-Abuse, Flaky) | Praxis | Methodik | — | Review-Kriterien |

**Verbindlich:** Coverage ist kein Qualitätsmaß. Ein Test ohne Assertion, ein
Test der nur Mocks prüft, oder ein deaktivierter Test ist ein Finding. Beweis
der Teststärke: mindestens ein Test, der bei eingebautem Fehler rot wird
(Mutation oder manuelle Fehlerinjektion).

## 5. Reliability & Betrieb

| Name | Stand | Natur | Quelle | Nutzung |
|---|---|---|---|---|
| Google SRE (SLI/SLO/Error Budget, Blameless Postmortem) | Buchwerke | Methodik | https://sre.google | bei Diensten mit Verfügbarkeitszusage; für lokale Tools: Health-Check + Wiederherstellbarkeit statt SLO-Theater |
| Resilience Patterns (Timeout, Retry+Backoff+Jitter, Circuit Breaker, Bulkhead, Idempotenz, Backpressure) | Praxis | Prinzip | — | jede externe Grenze (Netz, DB, Prozess) braucht Timeout |
| Chaos/Recovery-Tests | Methodik | Methodik | — | Backup-Restore einmal echt testen, nicht annehmen |
| Observability: OpenTelemetry, strukturierte Logs, RED/USE, Golden Signals | OTel Spec | Standard/Werkzeug | https://opentelemetry.io | local-first: strukturierte lokale Logs + Diagnosebefehle, keine externe Telemetrie ohne Datenschutzprüfung |

## 6. DevOps & Lieferung

| Name | Stand | Natur | Quelle | Nutzung |
|---|---|---|---|---|
| DORA-Metriken (4 Keys) | fortlaufend | Methodik | https://dora.dev | Prozessverbesserung, nie als Leistungs-KPI für Personen |
| Continuous Delivery / Trunk-Based | Praxis | Methodik | — | kleine, integrierte Schritte |
| SemVer 2.0.0 | 2.0.0 | Standard | https://semver.org | Versionierung von Releases |
| Conventional Commits 1.0.0 | 1.0.0 | Standard | https://www.conventionalcommits.org | Commit-Format (Projektkonvention geht vor) |
| Reproducible Builds | Praxis | Prinzip | https://reproducible-builds.org | Lockfile + deterministische Artefakte |
| SLSA | **v1.2** (freigegeben 12.11.2025; v1.0 zurückgezogen) | Spezifikation (OpenSSF) | https://slsa.dev/spec/v1.2/ | Build-/Source-Integrität; Level nur behaupten, wenn belegt |

## 7. Dokumentation

Diátaxis (Tutorials / How-to / Reference / Explanation, https://diataxis.fr) ·
Docs as Code · OpenAPI 3.1 · AsyncAPI 3 · JSON Schema 2020-12 · API-Contract-
Tests. Regel: Dokumentation, die dem Code widerspricht, ist ein Finding; Code
gewinnt, Doku wird korrigiert — nie umgekehrt.
