# tools/ — lokale Compliance-Skripte (zero dependencies, Node ≥ 20)

Alle Skripte sind offline, read-only gegenüber dem Projekt, ohne Telemetrie.

| Skript | Zweck | Aufruf |
|---|---|---|
| `sbom.mjs` | CycloneDX-1.7-SBOM aus `node_modules`/Workspace (Lizenz, purl, Version) | `node sbom.mjs --dir . --out compliance/sbom.cdx.json` |
| `license-policy.mjs` | Lizenzklassifikation + Gate (allowed/conditional/forbidden/unknown) | `node license-policy.mjs --sbom compliance/sbom.cdx.json --fail-on forbidden` |
| `pii-flow-scan.mjs` | Statische Senken-Inventur: Endpunkte, Storage, Telemetrie, KI-Anbieter, Logs, PII-Feldnamen | `node pii-flow-scan.mjs --dir . --ext .ts,.tsx,.mjs` |

Grenzen (verbindlich, siehe `../references/toolchain.md`): Ergebnisse sind
Zeiger für die Prüfung, keine Befunde. Ein Endpunkt im Code ist kein Beweis
eines Sendens; ein `console.log` ist kein Beweis für PII. Lizenzangaben aus
Paketmetadaten sind Herausgeberangaben.

Exit-Codes: `0` ok, `1` Policy-Verstoß, `2` Bedienfehler.
