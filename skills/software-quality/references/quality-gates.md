# Quality & Security Gates

Version 1.0 · Gate levels, baseline, suppression, release criteria.

## 1. Finding classes (binding)

| Class | Meaning | Effect |
|---|---|---|
| **Blocking** | Exploitable vulnerability, data loss/corruption, secret in the repository, red build/test, license/legal violation | no commit to integration branch; no release/public push |
| **High** | Confirmed defect with significant risk, missing authorization at a boundary, unstable core function | fix before integration or document with date + owner |
| **Non-blocking** | Quality/maintainability gap without immediate failure impact | prioritized backlog |
| **Informational** | Observation, style question, measurement | no action, document it |
| **Accepted risk** | consciously carried | rationale + owner + date + reassessment condition |
| **False positive** | no problem after review | rationale in code/config (e.g. `# nosemgrep: rule -- reason`) |
| **Unknown / Not verified** | cannot be checked | state explicitly, do not count as “green” |

## 2. Gate levels

| Level | Trigger | Mandatory checks |
|---|---|---|
| **L1 Routine** | small bugfix, docs, formatting | build/types, affected tests, CodeGuard always-apply rules, secret diff |
| **L2 Significant** | feature, larger refactoring, new dependency | + spec/acceptance criteria, lint/static analysis, targeted threat model of touched boundaries, dependency check (CVE/license), review |
| **L3 High Risk** | auth/crypto/migration/release/architecture | + full threat model, ASVS mapping, independent counter-review, regression tests, recovery/rollback evidence, performance measurement |

Effort proportional to risk. No L3 ritual for a typo.

## 3. Baseline and new debt

- Record existing findings as a **baseline** (file + rule + ID).
- New violations of the same rule are **blocking**, even if old violations are
  tolerated (ratchet principle, like the repository's i18n ratchet).
- The baseline may only shrink, not grow — except with a documented reason.

## 4. Suppression

Allowed only with: rule ID, rationale, why there is no real risk, owner, date.
Not allowed: blanket lint-off switches, `@ts-ignore` without a reason,
`continue-on-error` for security jobs, disabled tests.

## 5. Release criteria

1. Build, typecheck, and tests green (actually run, result stated).
2. No Blocking findings; High findings either fixed or accepted with a date.
3. No secrets in history/diff.
4. Current SBOM + license gate (for distribution).
5. Rollback described (version, reverse migration, data backup).
6. Documentation matches behaviour (at least user-visible flows).
7. Legal gate satisfied (no open Critical/High) — `legal-compliance`.

A release is **not** secure because scanners found nothing. Repeat this statement
where it is missing.
