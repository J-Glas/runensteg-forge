# Toolchain — lokale, reproduzierbare Compliance-Prüfwerkzeuge

Version 1.0 · Stand der Installation: **2026-11-25**.
Grundsatz: lokal, offline-fähig, reproduzierbar. **Keine** vertraulichen
Projektdaten an externe Scan- oder SaaS-Dienste ohne ausdrückliche
Autorisierung. Keine redundanten Scanner parallel.

## 1. Installierter Bestand (verifiziert)

Ablage der Binaries: `~/.agents/compliance-toolchain/bin` (Installer:
`~/.agents/compliance-toolchain/install-tools.sh`).

| Werkzeug | Version | Rolle | Grenze |
|---|---|---|---|
| `syft` | 1.57.2 | SBOM-Erzeugung (CycloneDX/SPDX) aus Dateisystem, `node_modules`, Lockfiles | Lizenzdaten so gut wie die Metadaten der Pakete |
| `osv-scanner` | 2.7.1 | Bekannte Schwachstellen in Lockfiles/Manifesten (OSV-Datenbank) | nur bekannte CVEs; Netzabruf der DB nötig |
| `gitleaks` | 8.30.1 | Secret-Scanning inkl. Git-Historie | Muster-basiert; False Positives möglich |
| `conftest` | 0.71.1 | Policy-Tests (Rego) gegen Konfigurationen/Dateien in CI | Policies müssen gepflegt werden |
| `opa` | 1.22.4 | Rego-Auswertung, Policy-Bundles | dito |
| `reuse` | installiert (pip) | REUSE-3.3-Konformität, SPDX-Header | prüft Kennzeichnung, nicht Kompatibilität |

Nicht installiert / bewusst nicht verwendet:

| Werkzeug | Grund |
|---|---|
| `semgrep` | Installation scheitert auf Python 3.15 (kein Wheel für `ruamel.yaml.clib`). Alternative: Semgrep-CI-Action oder Python 3.12/3.13. Kein Blocker, weil gitleaks + osv-scanner + OPA die automatisierbare Kernmenge abdecken. |
| `trivy`, `grype` | Redundant zu `osv-scanner` + `syft` für npm-Projekte; nur bei Container-Images sinnvoll. |
| `fossology` | Server-/DB-Betrieb (PostgreSQL, Web-UI) — unverhältnismäßig für lokale Einzelprüfungen; Alternative `scancode`/`reuse`/`syft`. |
| OSS Review Toolkit (ORT) | JVM-Stack + Konfigurationsaufwand; Nutzen erst bei großen Multi-Repo-Lizenzprogrammen. |
| `scancode-toolkit` | Python-Version des Zielsystems nicht unterstützt; bei Bedarf in dediziertem venv (3.12) nachziehen. |
| ZAP / axe-core | `axe-core` ist bereits Projekt-Abhängigkeit (a11y-Tests im Repo). ZAP nur bei laufender Web-App und HTTP-Angriffsfläche nötig. |
| Microsoft Presidio | Nur sinnvoll, wenn Freitext-PII-Klassifikation gebraucht wird; für Code-Audit reichen Muster + manuelle Bestätigung. |

## 2. Einsatzmatrix (wann welches Werkzeug)

| Anlass | Werkzeug | Erwartetes Ergebnis |
|---|---|---|
| Neue Dependency | `pnpm licenses list --json`, `osv-scanner` | Lizenzliste + Schweregrad |
| Vor Release/Store-Einreichung | `syft` (CycloneDX), `reuse lint`, `gitleaks`, `osv-scanner` | SBOM, Kennzeichnungsquote, Secretfreiheit, CVE-Stand |
| Neue Integration/API | manuell (Playbook) + `gitleaks` | ToS-Bewertung + keine Secrets im Code |
| Änderung an Datenflüssen | manuell (Privacy-Playbook) + Grep-Belege | Dateninventar-Delta |
| Policy-Gate in CI | `conftest test` / `opa eval` | Pass/Fail je Regel |
| Accessibility | vorhandene `axe-core`-Tests | Verstoßliste |

## 3. Aufrufe (Windows/Git Bash, absolute Pfade)

```bash
TC="$HOME/.agents/compliance-toolchain/bin"
# SBOM (CycloneDX 1.7) für ein Projekt
node "$HOME/.agents/skills/legal-compliance/tools/sbom.mjs" --dir . --out compliance/sbom.cdx.json
# Schwachstellen
"$TC/osv-scanner.exe" scan source --lockfile=pnpm-lock.yaml
# Secrets inkl. Historie
"$TC/gitleaks.exe" git . --redact --no-banner
# Lizenz-/Kennzeichnungsprüfung
python -m reuse lint
# Policy-Gate
"$TC/conftest.exe" test --policy "$HOME/.agents/compliance-toolchain/rules" <files>
```

## 4. Grenzen (verbindlich)

- Ein grüner Lauf belegt **nur** automatisierbare Anforderungen (Policy § 10).
- Lizenzdaten aus Paketmetadaten sind Angaben der Herausgeber; bei
  Distributionsrelevanz gegen den echten Lizenztext prüfen.
- Secret-Scanner finden Muster, keine Logikfehler; Datenschutzprüfungen
  brauchen Code-Lesung.
- Externe DB-Abfragen (OSV, npm-Registry) übertragen nur Paketnamen/Versionen,
  keine Projektinhalte — dennoch nicht für vertrauliche Kundenprojekte ohne
  Freigabe.
- Werkzeugversionen im Bericht nennen; ohne Version ist ein Scanergebnis nicht
  reproduzierbar.
