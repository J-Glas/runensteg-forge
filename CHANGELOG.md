# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-12-18

First public release candidate.

### Added

- **`agent-verify` CLI** — a standalone, zero-dependency, no-LLM tool that
  independently verifies engineering acceptance criteria. Commands: `init`,
  `run` (with `--json`, `--config`, `--baseline`, `--trust-commands`,
  `--policy`), `doctor`, `--help`, `--version`.
  - Eight check types: `command`, `file-exists`, `file-absent`, `artifact`,
    `git-clean`, `git-changed`, `regression`, `dependency`.
  - Five-state status model (`PASS`, `FAIL`, `ERROR`, `SKIPPED`, `UNVERIFIED`);
    a missing, skipped, or unexecuted required check never yields overall
    `PASS`.
  - External, SHA-pinned acceptance policy (`--policy`) that the evaluated
    repository cannot override; a removed or downgraded required check is
    reported as "acceptance policy was modified".
  - Untrusted-by-default command execution, argv-only spawning (no shell),
    path/symlink validation, reduced child environment, secret redaction,
    bounded execution and output.
  - Stable machine-readable JSON contract (`cli/docs/json-schema.md`) and
    meaningful process exit codes for CI.
  - 242 passing CLI tests covering adversarial regression scenarios
    (`cli/tests/REPORT.md`).
- **Exported skills** (15 total: 14 first-party + CodeGuard CC-BY-4.0 third-party-modified): AI council, autonomous excellence
  sprint, brand-naming clearance, codebase insights, CodeGuard (CC-BY-4.0),
  engineering health audit, git publish council, git worktree integration,
  independent verification, legal compliance, product discovery, product
  engineering, production-readiness council, project bootstrap, software
  quality.
- **Deterministic tools**: skill registry with drift check, repository release
  gate, pinned third-party installer — with tests.
- **Provenance and licensing**: classified inventory of all 121 source skills,
  69 pinned+licensed third-party references, SBOM / dependency inventory,
  third-party notices.
- **CI**: least-privilege GitHub Actions workflow running the gate, tool and
  CLI tests across Linux/macOS/Windows on Node 18/20/22, plus a gitleaks scan
  of the release history.

[Unreleased]: https://github.com/J-Glas/runensteg-forge/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/J-Glas/runensteg-forge/releases/tag/v0.1.0
