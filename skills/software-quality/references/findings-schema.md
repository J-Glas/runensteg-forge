# Findings schema (evidence-based engineering)

Version 1.0 · For every finding, regardless of tool or framework.

| Field | Required | Content |
|---|---|---|
| `ID` | yes | stable, unique across the project, e.g. `Q-007` / `S-012` |
| `Category` | yes | quality, security, reliability, performance, architecture, test, docs, DX, cost |
| `Severity` | yes | Blocking / High / Non-blocking / Informational / Unknown |
| `Repo`, `Branch/Worktree` | yes | e.g. `example-service @ feat/some-change` |
| `File:Line` | yes | exact location (list if multiple) |
| `Description` | yes | technical facts, without judgement |
| `Reproduction` | yes | command/test/step that demonstrates the finding; for static analysis: rule + run |
| `Framework reference` | yes | standard + **version** (e.g. “OWASP ASVS 5.0.0 §…”, “ISO/IEC 25010:2011 maintainability characteristic”) |
| `CWE` | for security | e.g. CWE-89 |
| `CVE`/`GHSA` | for dependencies | e.g. GHSA-g3hv-75wg-m249 |
| `Risk` | yes | likelihood × impact, with rationale |
| `Confidence` | yes | high / medium / low + reason |
| `Recommended solution` | yes | minimally invasive, verifiable |
| `Change made` | after implementation | short file/diff description |
| `Validation` | after implementation | test/scan/measurement with result |
| `Residual risk` | yes | justify even “none identified” |

## Degrees of certainty

- **Confirmed:** evidenced by a run, test, measurement, or code reading.
- **Suspected:** plausible but not reproduced → `Unknown`; never treat as
  Blocking, but do not silently discard it either.
- **Unverifiable:** tool or environment missing → state the reason.

## Prohibited

Invented line numbers, benchmarks, test results, CVE IDs, or framework clauses.
Tool names without versions. “Fixed” without a new run.
