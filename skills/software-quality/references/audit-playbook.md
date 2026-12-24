# Audit-Playbook — Prüfdimensionen und Vorgehen

Version 1.0 · Reihenfolge = Ertrag pro Aufwand. Jede Dimension endet mit
Belegen (Datei:Zeile, Lauf, Messung) oder mit „nicht geprüft + Grund".

## 0. Vorbereitung

1. Repos/Branches/Worktrees inventarisieren, Duplikate über Hashing erkennen
   (`git rev-parse HEAD`, gleiche Dateistände nicht doppelt prüfen).
2. Uncommittete Änderungen und fremde Agentenstände **nicht** anfassen.
3. Baseline erfassen: Build, Typen, Tests, Audit laufen lassen und Ergebnis
   notieren (das ist die Vorher-Messung).

## 1. Bestätigte Fehler zuerst (nicht Stil)

- Build/Typen/Test-Failures, Crash-Pfade, unhandled rejections.
- Fehlerbehandlung: zu breite `catch`, verschluckte Fehler, fehlender Timeout
  an Netz-/DB-/Prozessgrenzen, nicht-idempotente Retries.
- Datenintegrität: nicht-atomare Schreibvorgänge, fehlende Transaktionen,
  Migrationen ohne Rückweg, Race Conditions bei gleichzeitigen Läufen.
- Zustand: inkonsistente Caches, doppelte Wahrheiten, Sync ohne Konfliktpfad.

## 2. Sicherheit (risikobasiert, CodeGuard zuerst)

- Vertrauensgrenzen auflisten (HTTP-Routen mit `Origin`/Token, MCP-Tools,
  Extension-Messaging, Dateisystem, Subprozesse, Netzwerk).
- Je Grenze: Authentisierung, Autorisierung, Eingabevalidierung,
  Ausgabekodierung, Rate/Size-Limits, Fehlerverhalten.
- Secrets: `gitleaks`, Konfigdateien, `.env`, Logs, Test-Fixtures.
- Abhängigkeiten: `osv-scanner`, Lockfile-Pinning, Install-Skripte.
- KI/Agent-Flächen: was wird gesendet, was kann ein Tool, welche Rechte hat
  der Agent, Prompt-Injection-Pfade (Dokumentinhalt → Prompt).

## 3. Architektur

- Modulgrenzen: Import-Richtung, Zyklen (`import-cycles.mjs`), Schicht-
  verletzungen (UI → DB direkt), geteilte Contracts.
- Kopplung an Framework/Provider (ist ein Wechsel vorgesehen und möglich?).
- Single Points of Failure, Zustandsverantwortung, Fehlerdomänen.
- Überengineering-Suche: Abstraktion ohne zweiten Nutzer, Konfiguration ohne
  Variation, Event-Bus für einen Konsumenten.

## 4. KI-generierter Code (spezifische Muster)

| Muster | Prüfung |
|---|---|
| Halluzinierte API/Bibliothek | Import existiert? Signatur stimmt? Version im Lockfile? |
| Platzhalter/Scheinfunktion | Route/Button tatsächlich verdrahtet? Test, der den Pfad ausübt? |
| Unbehandelte Edge Cases | leere/große/ungültige Eingabe, Offline, Timeout |
| `any`/`@ts-ignore`/Lint-off als Lösung | Suche + Begründung vorhanden? |
| Tests ohne Assertion / Mock-only | Mutation oder Fehlerinjektion |
| Veraltete Doku | Doku-Aussage gegen Code prüfen |
| Redundante Features/Dependencies | `knip`, Feature-Matrix |
| Breite Exception-Handler | `catch` ohne Ne-throw/Log/Klassifizierung |

## 5. Performance (messen, nicht raten)

Startup, Bundle-Größe, Query-Anzahl je Request (N+1), fehlende Indizes,
Polling-Intervalle, unnötige Serialisierung, Event-Loop-Blocks (synchrone
Datei-/CPU-Arbeit im Request-Pfad). Vorher/Nachher mit gleichem Messaufbau.

## 6. Testing-Governance

Deckt die Suite kritische Pfade, Fehlerfälle, Grenzwerte, Berechtigungen,
Migrationen? Flaky-Tests? Tests, die bei Fehlerinjektion grün bleiben?
Coverage nur als Kontext, nie als Kriterium.

## 7. Wartbarkeit und Schulden

Debt-Liste mit Zins (Änderungshäufigkeit × Reibung): `git log --since` auf
Dateien, Duplikate (`jscpd`), Datei-/Funktionsgröße, tote Exporte, veraltete
Konfiguration. Priorisierung: Sicherheit > Fehlerrisiko > Wartung > Stil.

## 8. Dokumentation und DX

Installations-/Startbefehle wirklich ausführen; README-Anweisungen prüfen;
Recovery dokumentiert? Umgebungsvariablen vollständig? Ein Befehl pro
wiederkehrender Aufgabe?

## 9. Abschluss

- Findings nach `findings-schema.md`, sortiert nach Schwere.
- Behoben: nur was verifiziert wurde.
- Nicht behoben: Grund, Aufwand, Risiko, Empfehlung.
- Nicht prüfbar: Werkzeug/Umgebung nennen.
