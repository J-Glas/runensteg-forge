# Toolchain — quality & security (as of 2026-11-25)

All listed tools are local, read-only toward the project, and send no telemetry.
The table also states what **does not** work — that is part of the result.

## 1. Installed and effective (verified)

| Tool | Version | Purpose | Limit |
|---|---|---|---|
| `tsc` (`pnpm typecheck`) | project | types, build contract | no logic errors |
| `vitest` | project | unit/integration tests | quality depends on assertions |
| `axe-core` + Playwright | project | accessibility, UI flows | does not check comprehensibility |
| `gitleaks` | 8.30.1 | secrets in history + tree | pattern-based |
| `osv-scanner` | 2.7.1 | known CVEs | known only |
| `knip` | 6.48.0 | unused files/exports/dependencies | **requires entry-point configuration**, otherwise false positives (manifest entry points, CLI scripts) |
| `jscpd` | 5.4.3 | code duplication | token threshold is subjective |
| `import-cycles.mjs` (own, zero-dependency) | 1.0 | cyclic relative imports, self-imports | does not resolve alias/package imports |
| `opengrep`/`semgrep` | not installable (Py 3.15: no `ruamel.yaml.clib` wheel) | SAST | use CI Action or Python 3.12 |
| `dependency-cruiser` | 18.9.0 global | architecture rules | **ineffective globally** (0 modules without local TS resolution) → only as devDependency + config |

## 2. Deliberately not installed (rationale)

| Tool | Reason |
|---|---|
| SonarQube | server + database, disproportionate for local individual projects |
| CodeQL | practical only in GitHub CI (license/setup), not locally |
| Trivy/Grype | redundant with osv-scanner + syft (no containers in repo) |
| Stryker (mutation) | expensive; use selectively, not globally |
| ESLint/Biome | project has no lint configuration; adding one creates hundreds of findings without a baseline → separate planned step, not a side effect |
| Lighthouse/k6 | useful only for web performance/load targets |

## 3. Invocations

```bash
# Types + tests + audit (project standard)
pnpm typecheck && pnpm test:vitest
# Dead code / unused dependencies (after knip.json configuration)
knip --no-progress
# Duplication
jscpd --min-lines 12 --min-tokens 90 --reporters console --ignore "**/node_modules/**,**/dist/**" packages scripts
# Import cycles
node ~/.agents/skills/software-quality/tools/import-cycles.mjs packages/*/src
# Secrets + CVEs (see legal-compliance)
gitleaks git . --redact ; osv-scanner scan source --lockfile=pnpm-lock.yaml
```

## 4. What a green run proves

Only the automatable subset: types, known CVEs, patterns, marking, import cycles,
duplication. **Not proven:** correctness of domain logic, security against unknown
attacks, comprehensibility, UX, or performance under real load. These require
review, testing, and measurement.
