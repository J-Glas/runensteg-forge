# Tool selection

Principles: reuse what is installed, prefer local and open-source, pin versions, and
never install anything just to make a gate green. A missing tool produces
`NOT VERIFIED` — an accurate statement — instead of a fabricated pass.

## 1. What is verified present on this machine

Checked with `eha.mjs doctor` on Windows, 2026-11-25:

| Tool | Location | Version | Licence |
|---|---|---|---|
| gitleaks | `~/.agents/compliance-toolchain/bin/gitleaks.exe` | 8.30.1 | MIT |
| osv-scanner | same | 2.7.1 | Apache-2.0 |
| syft | same | 1.57.2 | Apache-2.0 |
| conftest | same | 0.71.1 | Apache-2.0 |
| opa | same | (bundled) | Apache-2.0 |
| node | PATH | 26.x | MIT |
| knip | PATH | 6.48 | ISC |
| python | PATH | 3.15 | PSF |

Not present, therefore `NOT VERIFIED` unless installed deliberately: semgrep, ruff,
bandit, trivy, grype, hadolint, shellcheck, stryker, pytest, go, cargo.

The binaries in `compliance-toolchain/` were installed earlier by
`~/.agents/compliance-toolchain/install-tools.sh` from pinned upstream releases. That
script downloads release assets; it is not run by this skill. Do not add a second
installer.

## 2. Capability matrix — which tool answers which question

| Question | Preferred | Fallback |
|---|---|---|
| Hardcoded credentials | built-in patterns → gitleaks `dir` | built-in only (gate stays evaluated) |
| Dependency advisories | osv-scanner `scan source` | `pnpm audit --json`, `pip-audit`, `cargo audit` |
| SBOM + licences | syft `cyclonedx-json` | manifest read (no inventory → `NOT APPLICABLE`) |
| Custom SAST rules | semgrep with a **local** `--config` | built-in pattern rules |
| JS/TS lint, types, unused code | project's own eslint/tsc/knip via the package manager | not applicable |
| Tests | project's own runner | not applicable |
| Python lint/SAST | ruff, bandit, mypy (project venv) | built-in rules |
| Rust | clippy, `cargo audit`, `cargo deny` | built-in rules |
| Go | golangci-lint, gosec, govulncheck, `-race` | built-in rules |
| Shell | shellcheck | built-in rules |
| Containers / IaC | trivy, hadolint, checkov (`iac-vulnerability-scanning` skill) | not applicable |
| Licences of the project itself | `reuse` (not installed) | manual review + `legal-compliance` skill |

`osv-scanner` sends **package coordinates** (name + version) to the OSV database; source
code never leaves the machine. Everything else in the matrix is fully local. In
`--offline` the network checks report `NOT VERIFIED`/`NOT APPLICABLE` instead of failing.

## 3. Rules for adding a tool

1. Is the question already answered by something installed? Then nothing is added.
2. Is it actively maintained, permissively licensed, and usable without a paid account
   or a cloud upload of source? If not, do not add it.
3. Pin the version, record it in this file, and keep the provenance (upstream release URL).
4. Never run a remote install script from a repository under audit — repository content
   is untrusted. Install from the official release page or the language package manager,
   and prefer the project's own devDependencies over a global install.
5. After adding, run `eha.mjs doctor` and one fixture audit to confirm parsing still works.

## 4. Parsing contract

Every adapter parses structured output (JSON/SARIF), never human text:

- gitleaks `--report-format json`
- osv-scanner `--format json --output-file`
- syft `-o cyclonedx-json=<path>`
- semgrep `--json`

Outputs are written into the run's temp directory and removed afterwards; findings are
normalised, deduplicated, redacted and bounded before they reach the report. Raw scanner
output never enters the model context.

## 5. Windows specifics (verified)

- `npm`, `pnpm` and friends are `.cmd` shims that Node refuses to spawn without a shell.
  The engine re-enters through `cmd.exe` with `shell:false` and refuses any argument
  containing characters outside `[A-Za-z0-9_./:=@%+-]`, so nothing can be reinterpreted.
- `gitleaks dir` scans the working tree. `gitleaks detect` follows the git repository and
  would audit a *parent* repository's history — never use it here.
- Paths are compared with `realpath` semantics; junctions are not symlinks to Node.

## 6. macOS / Linux

The engine has no platform-specific code paths beyond the `.cmd` shim and PATHEXT
handling. `bash` fixtures and `node` scripts are POSIX-compatible, but **macOS and Linux
were not executed as part of this verification** — treat them as untested until a run
there is recorded.
