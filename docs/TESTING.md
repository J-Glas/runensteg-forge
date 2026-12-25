# Testing and verification

This document describes what the v0.1.0 test suites and release gates actually
cover. It distinguishes tested behaviour from documented limitations; a green
run is evidence for the configured checks, not a proof of complete correctness or
security.

## How We Test

### CI matrix

The GitHub Actions workflow in `.github/workflows/ci.yml` defines ten jobs:

- Nine test jobs cover Ubuntu, macOS, and Windows on Node.js 18, 20, and 22.
  Each job runs `check-repo`, `check-licenses`, the tool tests, the CLI tests, and
  the repository's own `agent-verify` configuration.
- One Ubuntu job runs `gitleaks` over the full Git history. The scanner version
  and downloaded archive are pinned and checksum-verified.

The matrix is configured to fail fast only at the workflow level: individual
matrix jobs continue when another job fails. This document does not claim that
every platform combination was run locally.

### Local suites and gates

Run these commands from the repository root:

```bash
# Portable tool-test suite
node tools/run-tests.mjs tools/tests

# CLI regression and adversarial suite
node tools/run-tests.mjs cli/tests

# Repository, license, and skill-registry gates
node tools/check-repo.mjs
node tools/check-licenses.mjs
node tools/skill-registry.mjs --check --config tools/skill-registry.config.json

# Full repository self-verification, including the commands above
node cli/bin/agent-verify.mjs run --config verification.json --trust-commands
```

`--trust-commands` is required for the last command because the configuration
runs repository-authored test and gate commands. It is not an OS sandbox.

The four secondary skill suites are not part of the CI workflow. Their last
recorded local results and remaining failures are listed in
[`KNOWN-ISSUES.md`](KNOWN-ISSUES.md); they should not be described as fully green.

## Edge Cases Covered

The following scenarios are explicitly represented in committed tests or
validation fixtures. The test file is the evidence source for each row.

| Scenario | What is checked | Evidence |
|---|---|---|
| Truncated Git filter discovery | Inspection fails closed without executing the filter | `cli/tests/p0-git-trust.test.mjs` |
| Git executable hijacking | Repository-local and relative `PATH` Git entries are ignored | `cli/tests/p0-git-trust.test.mjs` |
| Symlinked `.git/index` | The index is rejected instead of trusted | `cli/tests/p0-git-trust.test.mjs` |
| `core.worktree` redirection | Inspection cannot be redirected outside the project root | `cli/tests/p0-git-trust.test.mjs` |
| Clean and process filters | Filters do not execute without `--trust-commands`; trusted execution is tested as a positive control | `cli/tests/clean-filter-noexec.test.mjs` |
| Submodule filters and drift | Dirty, moved, and uninitialized submodules fail closed without running filters; trusted filter execution is also covered | `cli/tests/clean-filter-noexec.test.mjs` |
| Hardlink confinement | An artifact hardlinked to outside-root bytes is rejected without disclosing its digest; ordinary files still pass | `cli/tests/p1-hardlink-redact-process.test.mjs` |
| Redaction scaling | A roughly 1 MiB repeated-token input remains below the test's 50 ms threshold | `cli/tests/p1-hardlink-redact-process.test.mjs` |
| Detached grandchild cleanup | On POSIX, a detached grandchild holding inherited stdio cannot keep a timed-out command open | `cli/tests/p1-hardlink-redact-process.test.mjs` |
| Path and symlink escapes | Traversal, NUL, symlinked parents, and outside-root targets are rejected | `cli/tests/security.test.mjs`, `cli/tests/av07-path-confinement.test.mjs` |
| Shell injection | Command arguments are passed without shell interpretation | `cli/tests/security.test.mjs` |
| Self-granted command trust | Repository-authored `trusted: true` does not execute commands; caller trust does | `cli/tests/av04-self-grant.test.mjs` |
| Policy tampering | Config replacement, required-check removal, and required-to-optional downgrade are detected | `cli/tests/policy-adversarial.test.mjs` |
| Fail-before/pass-after proof | Genuine regression proof passes; load errors, empty output, and operational errors do not become false passes | `cli/tests/regression.test.mjs`, `cli/tests/rf01-04-failure-classes.test.mjs` |
| Mid-run mutation | Tracked mutations and mutate-then-restore sequences fail the state check | `cli/tests/av11-state-consistency.test.mjs`, `cli/tests/devin-f421bb8-blockers.test.mjs` |
| Artifact replacement | A later command cannot replace a verified artifact with different bytes or an escaping symlink | `cli/tests/av11-evidence-integrity.test.mjs`, `cli/tests/rf01-04-failure-classes.test.mjs` |
| Secret redaction | Common credential shapes and several JSON/YAML/header/URL forms are masked | `cli/tests/security.test.mjs`, `cli/tests/devin-f421bb8-blockers.test.mjs` |
| Report forgery | Unicode line separators in a check ID cannot forge an `OVERALL` report line | `cli/tests/devin-f421bb8-blockers.test.mjs` |
| Duplicate JSON keys | Duplicate configuration keys are a configuration error, not last-key-wins | `cli/tests/devin-f421bb8-blockers.test.mjs` |
| Gitignored forbidden files | A present-but-gitignored forbidden file still fails `git-clean` | `cli/tests/devin-f421bb8-blockers.test.mjs` |
| Unicode and case-folded globs | NFD/NFC and case-different forbidden-path patterns still match | `cli/tests/devin-f421bb8-blockers.test.mjs` |
| Large receipts | A valid 500-check receipt larger than `execFileSync`'s default 1 MiB buffer is captured and parsed by the validation harness | `validation/scenarios/env-04-large-receipt/scenario.json` |
| Newline in tracked ignored paths | `check-repo` detects a tracked, gitignored filename containing a newline; skipped on Windows because NTFS forbids it | `tools/tests/check-repo-newline.test.mjs` |

The redaction scaling test covers one repeated-token input. It is not a proof that
every regular expression is safe against catastrophic backtracking; see AV-25 in
[`KNOWN-LIMITATIONS.md`](KNOWN-LIMITATIONS.md).

## What Works Today (v0.1.0)

- **Deterministic verdicts.** The CLI maps configured checks to `PASS`, `FAIL`,
  `ERROR`, `SKIPPED`, or `UNVERIFIED`; the overall verdict is `PASS`, `FAIL`, or
  `ERROR`.
- **Fail-closed defaults.** Required checks that are skipped, unexecuted, or
  unverified cannot produce `PASS`. Repository commands and filters require
  explicit caller trust.
- **Revision-bound evidence.** Reports include the evaluated Git revision and a
  clean-tree stamp, and the regression suite checks stale/dirty evidence signals.
- **Policy and trust checks.** SHA-pinned policies detect config replacement,
  removed checks, and weakened requirements. Git inspection is hardened against
  local hooks, filters, fsmonitor configuration, and executable hijacking.
- **Regression evidence.** A supported regression check can distinguish a real
  fail-before/pass-after test from operational failures and unsupported output.
- **CI coverage.** The workflow defines the ten-job matrix described above,
  including full-history secret scanning.
- **Output hygiene and process handling.** Focused tests cover common secret
  shapes, a large redaction input, hardlink rejection, and POSIX detached-process
  timeout cleanup.

These statements describe implemented behaviour and committed tests. They do not
claim that all CI platform combinations were executed in the current workspace.

## What Does Not Work / Known Limitations (v0.1.0)

- **Windows newline-path test skip.** NTFS forbids newline characters in
  filenames, so `tools/tests/check-repo-newline.test.mjs` skips that case on
  Windows. It remains covered on Linux and macOS.
- **No implicit repository machinery.** Repo scripts, Git filters, and similar
  commands do not run without `--trust-commands` (or an explicitly pinned policy
  grant). This is deliberate fail-closed behaviour.
- **No OS sandbox.** `--trust-commands` runs commands with the caller's
  privileges. Run untrusted repositories inside a container, VM, or similarly
  locked-down boundary.
- **CI is a self-test.** The bundled workflow evaluates its own checkout. True
  independent enforcement requires a protected out-of-tree verifier and policy;
  see AV-24.
- **Synchronous work is not fully bounded.** Large file reads, content regexes,
  and pathological glob patterns can consume significant time inside the
  verifier process. Child-process timeouts do not bound this work; see AV-25.
- **`git-clean` can false-fail content transforms.** CRLF conversion, `ident`,
  sparse checkout, tracked symlinks, submodules, Git LFS, and custom smudge
  filters can make clean worktree bytes differ from HEAD blobs.
- **Redaction is best-effort.** Complex or unusual formats can still leak, and
  some untrusted output can be over-masked. Do not treat redaction as a guarantee.
- **Receipts are not signed.** Obtain receipts over a trusted channel and
  re-verify their inputs rather than trusting a file written by the evaluated
  agent.
- **Secondary skill suites are not fully green.** Their documented residual
  failures and environment conditions are in [`KNOWN-ISSUES.md`](KNOWN-ISSUES.md).

The complete details and evidence references are in
[`KNOWN-LIMITATIONS.md`](KNOWN-LIMITATIONS.md) and
[`KNOWN-ISSUES.md`](KNOWN-ISSUES.md).

## How `runensteg-forge` (`agent-verify`) Differs From Other Tools

`runensteg-forge` provides the `agent-verify` CLI. Its focus is a deterministic,
fail-closed verdict against real repository state, not code generation or an
agent's own summary.

| Tool category | Typical focus | `agent-verify` distinction |
|---|---|---|
| Coding agents / IDE loops | Write code and summarize what changed | Re-runs configured acceptance checks and binds the verdict to repository state |
| Prompting / rule packs (`AGENTS.md`, “make no mistakes”) | Influence model behaviour through instructions | Enforces checks outside the LLM context and fails closed when required evidence is missing |
| Standard CI runners | Run jobs from a trusted repository definition | Adds pre-trust checks, policy-drift detection, trust gating, and revision-bound receipts |
| Agent telemetry / tracing | Record calls, tokens, latency, and tool use | Produces deterministic `PASS`/`FAIL`/`ERROR` receipts for configured engineering criteria |
| Full OS sandboxes / VMs | Provide strong isolation for untrusted execution | Provides a lightweight verification gate; explicitly not a VM or sandbox replacement |

A fuller source-level comparison with specific projects is in
[`COMPARISON.md`](COMPARISON.md). `agent-verify` is complementary to sandboxes and
CI: it checks acceptance evidence, while the surrounding system supplies
isolation and protected enforcement.
