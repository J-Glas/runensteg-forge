# Toolchain — Qualität & Security (Stand 2026-11-25)

Alle genannten Werkzeuge sind lokal, read-only gegenüber dem Projekt, ohne
Telemetrie. Die Tabelle nennt auch, was **nicht** funktioniert — das ist Teil
des Ergebnisses.

## 1. Installiert und wirksam (verifiziert)

| Werkzeug | Version | Zweck | Grenze |
|---|---|---|---|
| `tsc` (`pnpm typecheck`) | Projekt | Typen, Build-Vertrag | keine Logikfehler |
| `vitest` | Projekt | Unit-/Integrationstests | Qualität hängt an den Assertions |
| `axe-core` + Playwright | Projekt | Barrierefreiheit, UI-Flows | prüft nicht Verständlichkeit |
| `gitleaks` | 8.30.1 | Secrets in History + Baum | Musterbasiert |
| `osv-scanner` | 2.7.1 | bekannte CVEs | nur bekannte |
| `knip` | 6.48.0 | ungenutzte Dateien/Exports/Dependencies | **braucht Entry-Point-Konfiguration**, sonst False Positives (Manifest-Entry-Points, CLI-Skripte) |
| `jscpd` | 5.4.3 | Codeduplikation | Token-Schwelle subjektiv |
| `import-cycles.mjs` (eigenes, zero-dep) | 1.0 | zyklische relative Importe, Self-Imports | löst keine Alias-/Paket-Importe |
| `opengrep`/`semgrep` | nicht installierbar (Py 3.15: `ruamel.yaml.clib` kein Wheel) | SAST | über CI-Action oder Python 3.12 nutzen |
| `dependency-cruiser` | 18.9.0 global | Architekturregeln | **wirkungslos global** (0 Module ohne lokale TS-Auflösung) → nur als devDependency + Config |

## 2. Bewusst nicht installiert (Begründung)

| Werkzeug | Grund |
|---|---|
| SonarQube | Server + DB, für lokale Einzelprojekte unverhältnismäßig |
| CodeQL | nur in GitHub-CI sinnvoll (Lizenz/Setup), lokal nicht praktikabel |
| Trivy/Grype | redundant zu osv-scanner + syft (keine Container im Repo) |
| Stryker (Mutation) | teuer; gezielt einsetzen, nicht global |
| ESLint/Biome | Projekt hat keine Lint-Konfiguration; ein Neuaufsetzen erzeugt hunderte Findings ohne Baseline → separater, geplanter Schritt statt Nebenwirkung |
| Lighthouse/k6 | nur bei Web-Performance-/Lastzielen sinnvoll |

## 3. Aufrufe

```bash
# Typen + Tests + Audit (Projektstandard)
pnpm typecheck && pnpm test:vitest
# Dead code / ungenutzte Abhängigkeiten (nach knip.json-Konfiguration)
knip --no-progress
# Duplikation
jscpd --min-lines 12 --min-tokens 90 --reporters console --ignore "**/node_modules/**,**/dist/**" packages scripts
# Import-Zyklen
node ~/.agents/skills/software-quality/tools/import-cycles.mjs packages/*/src
# Secrets + CVEs (siehe legal-compliance)
gitleaks git . --redact ; osv-scanner scan source --lockfile=pnpm-lock.yaml
```

## 4. Was ein grüner Lauf beweist

Nur die automatisierbare Teilmenge: Typen, bekannte CVEs, Muster,
Kennzeichnung, Importzyklen, Duplikation. **Nicht** bewiesen: Korrektheit der
Fachlogik, Sicherheit gegen unbekannte Angriffe, Verständlichkeit, UX,
Performance unter realer Last. Diese Punkte brauchen Review, Test, Messung.
