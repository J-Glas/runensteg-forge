# Frameworks and standards used here

Only what answers a question this skill actually asks. Formal standards are separated from
conventions and from tool behaviour, and nothing here justifies a compliance claim.

## Git and version management

| Framework | Source | Used for | Not used for |
|---|---|---|---|
| Conventional Commits 1.0.0 | conventionalcommits.org | message shape enforced in code | judging change quality |
| Semantic Versioning 2.0.0 | semver.org | `release-check` increment hint | publishing versions |
| Keep a Changelog 1.1.0 | keepachangelog.com | changelog expectations in release-check | editing the changelog |
| Conventional Changelog | conventional-changelog.github.io | changelog structure awareness | generating releases |
| Atomic commits (practice) | — | plan grouping rules | mandate |
| GitHub Flow / GitFlow / trunk-based | — | strategy *detection*, never imposition | forcing a model |

## Security and supply chain

| Framework | Used for |
|---|---|
| Project CodeGuard (`codeguard` skill) | coding rules that already apply at write time — referenced, never duplicated |
| OWASP ASVS / Top 10 / CWE | citation for a finding's weakness class |
| NIST SSDF (SP 800-218) | expectation that publication is gated, not implicit |
| SLSA 1.0 | provenance expectations when a build artefact is in scope |
| OpenSSF Best Practices / Scorecard | repository hygiene signals, advisory only |
| CycloneDX / SPDX | SBOM formats the audit engine already produces; not regenerated here |
| Least privilege / secure by default / defense in depth | design rules for the gates themselves |

## Quality and process

| Framework | Used for |
|---|---|
| `engineering-health-audit` | secret scan, critical findings, gate vocabulary (`PASS`/`FAIL`/`NOT APPLICABLE`/`NOT VERIFIED`) |
| `ai-council` | escalation for contested publication and release decisions (level 0–2) |
| Risk-based testing | which test command must pass before a push |
| DORA (informational) | vocabulary for delivery state; no metric is fabricated |

## Repository conventions override frameworks

Before applying any of the above, read the repository: existing commit subjects, branch
names, `CONTRIBUTING.md`, PR templates, hook scripts, CI configuration. A convention the
repository already follows and enforces beats any framework recommended here. This skill
proposes; the repository decides.

## Version note

The standards above are citable via their canonical sites. The tool versions this skill
was verified against are recorded in `~/.agents/verification/` and printed by
`gpc doctor`: git 2.56.1, gitleaks 8.30.1, engineering-health-audit 1.0. No version is
asserted for a tool that was not executed.
