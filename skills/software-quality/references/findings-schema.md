# Findings-Schema (Evidence-Based Engineering)

Version 1.0 · Jedes Finding, unabhängig von Werkzeug oder Framework.

| Feld | Pflicht | Inhalt |
|---|---|---|
| `ID` | ja | stabil, projektweit eindeutig, z. B. `Q-007` / `S-012` |
| `Kategorie` | ja | Quality, Security, Reliability, Performance, Architecture, Test, Docs, DX, Cost |
| `Schweregrad` | ja | Blocking / High / Non-blocking / Informational / Unknown |
| `Repo`, `Branch/Worktree` | ja | z. B. `example-service @ feat/some-change` |
| `Datei:Zeile` | ja | konkrete Position (bei mehreren: Liste) |
| `Beschreibung` | ja | was ist technisch der Fall, ohne Wertung |
| `Reproduktion` | ja | Befehl/Test/Schritt, der den Befund zeigt; bei statischer Analyse: Regel + Lauf |
| `Framework-Referenz` | ja | Norm + **Version** (z. B. „OWASP ASVS 5.0.0 §…", „ISO/IEC 25010:2011 Merkmal Wartbarkeit") |
| `CWE` | bei Security | z. B. CWE-89 |
| `CVE`/`GHSA` | bei Dependencies | z. B. GHSA-g3hv-75wg-m249 |
| `Risiko` | ja | Eintrittswahrscheinlichkeit × Auswirkung, mit Begründung |
| `Konfidenz` | ja | hoch / mittel / niedrig + Grund |
| `Empfohlene Lösung` | ja | minimal-invasiv, prüfbar |
| `Durchgeführte Änderung` | nach Umsetzung | Datei/Diff-Kurzbeschreibung |
| `Validierung` | nach Umsetzung | Test/Scan/Messung mit Ergebnis |
| `Restrisiko` | ja | auch „kein erkennbares" begründen |

## Trennung der Gewissheit

- **Bestätigt**: durch Lauf, Test, Messung oder Code-Lesen belegt.
- **Verdacht**: plausibel, nicht reproduziert → `Unknown`, nie als Blocking
  geltend machen, aber auch nicht stillschweigend verwerfen.
- **Nicht prüfbar**: Werkzeug fehlt, Umgebung fehlt → Grund nennen.

## Verboten

Erfundene Zeilennummern, Benchmarks, Testergebnisse, CVE-IDs, Framework-
Klauseln. Werkzeugnamen ohne Version. „Behoben" ohne erneuten Lauf.
