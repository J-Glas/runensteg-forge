# Toolchain — local, reproducible compliance review tools

Version 1.0 · Installation status: **2026-11-25**.
Principle: local, offline-capable, reproducible. **No** confidential project data
to external scanning or SaaS services without explicit authorization. No redundant
scanners in parallel.

## 1. Installed tools (verified)

Binary location: `~/.agents/compliance-toolchain/bin` (installer:
`~/.agents/compliance-toolchain/install-tools.sh`).

| Tool | Version | Role | Limit |
|---|---|---|---|
| `syft` | 1.57.2 | SBOM generation (CycloneDX/SPDX) from filesystem, `node_modules`, lockfiles | license data is only as good as package metadata |
| `osv-scanner` | 2.7.1 | known vulnerabilities in lockfiles/manifests (OSV database) | known CVEs only; database requires network access |
| `gitleaks` | 8.30.1 | secret scanning including Git history | pattern-based; false positives possible |
| `conftest` | 0.71.1 | policy tests (Rego) against configurations/files in CI | policies require maintenance |
| `opa` | 1.22.4 | Rego evaluation, policy bundles | same |
| `reuse` | installed (pip) | REUSE 3.3 conformance, SPDX headers | checks marking, not compatibility |

Not installed / deliberately unused:

| Tool | Reason |
|---|---|
| `semgrep` | installation fails on Python 3.15 (no wheel for `ruamel.yaml.clib`). Alternative: Semgrep CI Action or Python 3.12/3.13. Not a blocker because gitleaks + osv-scanner + OPA cover the automatable core. |
| `trivy`, `grype` | redundant with `osv-scanner` + `syft` for npm projects; useful mainly for container images. |
| `fossology` | server/database operation (PostgreSQL, web UI) — disproportionate for local individual reviews; alternatives `scancode`/`reuse`/`syft`. |
| OSS Review Toolkit (ORT) | JVM stack + configuration overhead; worthwhile mainly for large multi-repository license programs. |
| `scancode-toolkit` | target system's Python version unsupported; install in a dedicated venv (3.12) if needed. |
| ZAP / axe-core | `axe-core` is already a project dependency (a11y tests in the repo). ZAP is needed only for a running web app with an HTTP attack surface. |
| Microsoft Presidio | useful only when free-text PII classification is needed; patterns + manual confirmation suffice for code audits. |

## 2. Usage matrix (which tool when)

| Occasion | Tool | Expected result |
|---|---|---|
| New dependency | `pnpm licenses list --json`, `osv-scanner` | license list + severity |
| Before release/store submission | `syft` (CycloneDX), `reuse lint`, `gitleaks`, `osv-scanner` | SBOM, marking rate, secret-free result, CVE status |
| New integration/API | manual (playbook) + `gitleaks` | ToS assessment + no secrets in code |
| Data-flow change | manual (privacy playbook) + grep evidence | data inventory delta |
| Policy gate in CI | `conftest test` / `opa eval` | pass/fail per rule |
| Accessibility | existing `axe-core` tests | violation list |

## 3. Invocations (Windows/Git Bash, absolute paths)

```bash
TC="$HOME/.agents/compliance-toolchain/bin"
# SBOM (CycloneDX 1.7) for a project
node "$HOME/.agents/skills/legal-compliance/tools/sbom.mjs" --dir . --out compliance/sbom.cdx.json
# Vulnerabilities
"$TC/osv-scanner.exe" scan source --lockfile=pnpm-lock.yaml
# Secrets including history
"$TC/gitleaks.exe" git . --redact --no-banner
# License/marking check
python -m reuse lint
# Policy gate
"$TC/conftest.exe" test --policy "$HOME/.agents/compliance-toolchain/rules" <files>
```

## 4. Limits (binding)

- A green run evidences **only** automatable requirements (Policy § 10).
- License data from package metadata is provided by publishers; check the actual
  license text when distribution is relevant.
- Secret scanners find patterns, not logic errors; privacy reviews require reading
  code.
- External database queries (OSV, npm registry) transfer only package
  names/versions, not project content — still not for confidential customer
  projects without approval.
- State tool versions in reports; without a version, a scan result is not
  reproducible.
