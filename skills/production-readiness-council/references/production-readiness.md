# Production readiness — rule catalogue

Every rule is deterministic: file existence, a manifest field, or a pattern with a line number.
No rule needs the network and none infers intent from prose. Rules live in
`scripts/lib/readiness.mjs`; ids are stable and appear in reports and history.

## release

| Rule | Severity | Question |
| --- | --- | --- |
| `release.no-version` | high | Can this artefact be identified at all? |
| `release.placeholder-version` | medium | Is the version real, or `0.0.0`? |
| `release.version-drift` | medium | Do package.json, extension manifest and app.json agree? |
| `release.no-changelog` | medium | Can a user see what changed? |
| `release.no-readme` | medium | Can a user install it and get support? |
| `release.no-security-policy` | medium | Is there a private vulnerability channel? (NIST SSDF PW.8, ISO 29147) |
| `release.no-engines` | low | Is the toolchain pinned when a lockfile exists? |

## distribution

`distribution.publishable-root` (medium) · `distribution.no-files-field` (medium) ·
`distribution.no-lockfile` (high) · `distribution.debug-build-in-prod` (high) ·
`distribution.sourcemaps-shipped` (medium) · `distribution.build-artifacts-tracked` (medium) ·
`distribution.unsigned-auto-update` (high) · `distribution.extension-manifest-incomplete` (medium) ·
`distribution.mobile-metadata-incomplete` (medium).

## commercial

`commercial.secret-in-client-bundle` (critical) · `commercial.entitlement-client-side-only`
(medium) · `commercial.no-integrity-boundary` (medium) · `commercial.telemetry-without-disclosure`
(medium).

## security (release hardening only)

The deep security audit belongs to `engineering-health-audit --mode security`. These cover what
only matters at release time: `security.csp-unsafe-directives`, `security.overbroad-permissions`,
`security.debug-endpoint`, `security.stack-trace-to-client`, `security.plaintext-remote-endpoint`
(identifiers such as a DOCTYPE or an XML namespace and generated SBOMs are excluded),
`security.no-security-headers`.

Documentation artefacts (`SECURITY.md`, `CHANGELOG.md`, `TERMS.md`, `PRIVACY*.md`) are accepted at
the repository root **or** under `docs/`, because both layouts are normal and neither is a defect.

## privacy

`privacy.no-policy` (escalates to high when the tree looks like it handles personal data),
`privacy.no-retention-statement`, `privacy.pii-in-logs`, `privacy.telemetry-default-on`,
`privacy.undocumented-third-party`. The policy rule never claims a policy is legally adequate —
only that one exists.

## legal

`legal.no-terms`, `legal.no-third-party-notices`, `legal.copyleft-dependency`
(`confidence: suspected` — a name match is a prompt for review, not a verdict),
`legal.no-copyright-holder`.

## licensing

`licensing.no-license-file`, `licensing.no-spdx-field`, `licensing.manifest-file-mismatch`,
`licensing.unlicensed-binary-assets`. For a private product, `UNLICENSED` plus a proprietary
LICENSE file is a legitimate shape: the checks require consistency, not openness.

## Adding a rule

1. Add an entry to `RULES` with a unique `readiness.<area>.<slug>` id.
2. Return hits shaped `{ file, line, evidence }`; never throw for an absent file.
3. Add a fixture that triggers it **and** one that must not (false-positive guard).
4. Add the id to the expectations in `tests/run-tests.mjs`.

A rule that cannot tell a real problem from noise is worse than no rule: it teaches the user to
ignore the report.
