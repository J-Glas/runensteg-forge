# Architektur, Reliability, Betrieb und Kosten

Version 1.0 · Methoden zur Bewertung von Architektur und Betrieb. Kein
Microservice-Zwang, kein SLO-Theater für lokale Tools.

## 1. Architekturentscheidung (Vorgehen)

1. Entscheidungsfrage als Satz, mit Constraints (Budget, Team, Plattform, Recht).
2. **≥ 2 realistische Alternativen + Status quo beibehalten.**
3. Qualitätsattribute gewichten: funktionale Eignung, Sicherheit, Wartbarkeit,
   Einfachheit, Erweiterbarkeit, Performance, Ressourcen, Portabilität,
   Zuverlässigkeit, Kosten, Vendor-Lock-in, Migrationsaufwand, Reversibilität.
4. Harte Constraints disqualifizieren vor dem Scoring (z. B. „muss offline
   laufen", „keine neuen kostenpflichtigen Dienste").
5. Entscheiden, ADR schreiben (≤ 1 Seite: Kontext, Optionen, Entscheidung,
   Konsequenzen, Rückweg), umsetzen, Fitness Function ergänzen.

**Methoden:** ATAM (Trade-offs + Sensitivitäts-/Risikopunkte bei L3) · QAW
(unklare NFRs klären) · Decision Matrix (gewichtet, gewichtungsoffen legen) ·
Make-or-Buy (Eigenentwicklung immer gegen Wiederverwendung prüfen: Lizenz,
Sicherheit, Wartung) · FMEA (Fehlerart → Folge → Entdeckung → Maßnahme) ·
Cost of Delay · Reversibility Analysis · TCO.

**Dokumentation:** C4 (Kontext → Container → Komponente, nur so tief wie
nötig) · arc42 (Struktur für größere Systeme) · ADRs im Repo · Wardley Map nur
bei Sourcing-Fragen.

**Fitness Functions (prüfbar, nicht dekorativ):** Import-Richtung/Zyklen
(`import-cycles.mjs`), Schichtgrenzen, verbotene APIs (grep/Regel), Bundle-
Budget, Query-Count-Budget, Latenz-Budget.

## 2. Reliability (SRE-Praxis)

| Konzept | Anwendung hier |
|---|---|
| SLI/SLO/Error Budget | nur bei Diensten mit echter Verfügbarkeitszusage; für lokale Tools: Health-Check + Restore-Test statt SLO |
| Incident + blameless Postmortem | bei Datenverlust/Fehlbedienung: Zeitlinie, Ursache, Maßnahme, Test |
| RTO/RPO | Backup-Konzept konkret: wie lange bis Wiederherstellung, wie viel Datenverlust akzeptabel |
| Capacity Planning | Speicher-/DB-Wachstum, Log-Rotation, Retention |
| Graceful Degradation | Kernfunktion ohne Netz/KI/Integration weiter nutzbar |
| Health Checks | lokal: `/api/health`, Startbereitschaft, DB-Integrität |
| Circuit Breaker / Backoff+Jitter / Bulkhead / Fault Isolation | jede externe Grenze (KI-API, Cloud, Kalender) |
| Idempotenz | Sync-, Import-, Retry-Pfade (zweiter Lauf darf nicht duplizieren) |
| Backpressure | Limits für Dateigröße, Batch, Parallelität |
| Chaos/Recovery-Tests | Netzkabel, Prozess-Kill, Restore aus Backup — in Testumgebung |

**Pflichtprüfung, die oft fehlt:** Ein Backup gilt erst als vorhanden, wenn ein
Restore einmal **ausgeführt** wurde. Ergebnis mit Datum dokumentieren.

## 3. Observability

Strukturierte Logs (JSON, Felder: Zeit, Ebene, Vorgang, Korrelation, Dauer,
Fehlercode) · keine Secrets/PII in Logs · Rotation/Retention · RED-Methode für
Anfragen (Rate, Errors, Duration) · USE für Ressourcen (Utilization,
Saturation, Errors) · Golden Signals bei Diensten. **Local-first:**
Diagnosebefehle (`doctor`, `status`, `logs --tail`) statt externer Telemetrie;
externe Telemetrie nur mit Datenschutzprüfung (`legal-compliance`).

## 4. DevOps & Release

CI: schnell, deterministisch, parallel · CD: jeder integrierte Stand
releasefähig · GitOps/IaC: Konfiguration im Repo, nicht im Kopf · Reproducible
Builds (Lockfile, feste Toolversionen, keine Zeit-/Zufallsabhängigkeit im
Artefakt) · Immutable Artifacts · Feature Flags für risikoreiche Pfade ·
Canary/Blue-Green nur wenn echte Umgebungen existieren · SemVer 2.0.0 +
Changelog aus Commits · Release-Readiness-Review (Kriterien in
`software-quality` → `quality-gates.md`) · **Rollback vor dem Release
beschreiben** · DB-Migrationen: additiv-first, rückwärtskompatibel, in
Schritten, mit Sicherung; destruktive Schritte erst nach Verifikation.
DORA-Metriken (Deployment Frequency, Lead Time, Change Failure Rate, MTTR) nur
als Prozessindikator, nie als Personen-KPI.

## 5. FinOps & Kosten

| Kostenart | Wo prüfen |
|---|---|
| Hosting/Infra | Instanzgröße, Always-on vs. on-demand, Egress |
| API/KI | Preis pro 1k Tokens, Retry-Kosten, Cache-Treffer, Modellwahl |
| Datenbank/Speicher | Wachstum, Indizes, Retention, Backups |
| Wartung | Änderungshäufigkeit × Aufwand (Debt-Zins) |
| Lizenzen | kommerzielle Klauseln, Copyleft-Folgen |
| Opportunitätskosten | was in derselben Zeit nicht gebaut wird |

**Unit Economics:** Kosten pro erfolgreicher Aufgabe (z. B. pro synchronisiertem
Kurs, pro beantworteter Frage). **Performance-/Ressourcenbudgets** als Gate
(Bundle-Größe, Startzeit, Query-Anzahl). **Agent-Kosten** siehe
`agentic-engineering.md`.

## 6. Local-first Engineering

Prüfpunkte: Datenhoheit (wo liegen Daten, wer kann sie lesen) · Offline-Fähigkeit
(Kernfunktion ohne Netz) · Portabilität (offene Formate, Export) · Backup/
Restore (lokal, verschlüsselbar) · Synchronisation (Konfliktstrategie) ·
Vendor-Lock-in · Verschlüsselung ruhender Daten · langfristige Lesbarkeit
(SQLite + offene Formate schlagen proprietäre Clouds).

**CRDT/OT/Event Sourcing** nur bei echtem Bedarf (mehrere gleichzeitige
Schreiber). Für Einzelnutzer mit gelegentlichem Sync ist eine einfache
Last-Write-Wins- oder Merge-per-Datensatz-Strategie mit sichtbarem Konflikt
meist ausreichend und deutlich billiger.
