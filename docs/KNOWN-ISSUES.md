# Known issues

Honest, current limitations of this release candidate. Most items below are
secondary-component or environment issues. The remaining redaction edge cases
are security-relevant release risks and are documented in
[`KNOWN-LIMITATIONS.md`](KNOWN-LIMITATIONS.md#redaction--best-effort-formats-that-still-leak-or-over-mask-v010).
The independent adversarial corpus remains the evidence source for verification
correctness; it does not eliminate the best-effort redaction boundary.

Two further deferred engine/CI limitations (AV-24 CI self-test; AV-25
unbounded synchronous reads/regex) are documented in
[`KNOWN-LIMITATIONS.md`](KNOWN-LIMITATIONS.md).

## Environment-sensitive skill test suites

Four **secondary** exported skill suites have documented residual failures or
environment-sensitive cases. They are not the verification CLI and do not gate
its correctness:

| Skill | Verified result | Remaining cases / condition |
| --- | --- | --- |
| `git-publish-council` | **97/97 PASS** | With `GPC_AUDIT_ENGINE` pointed at the bundled EHA engine. |
| `production-readiness-council` | **72/82 PASS** | With `TMPDIR=/private/tmp` on macOS; detection-fixture granularity, history listing, and same-second worktree reuse remain. |
| `engineering-health-audit` | **79/81 PASS** | `T2n` asserts-nothing fixture classification and `T2l` monorepo phantom-dependency fixture remain. |
| `git-worktree-integration` | **30/31 PASS** | With `TMPDIR=/private/tmp` on macOS; `T25` second integration run remains. |

**What CI actually runs.** The workflow
([`../.github/workflows/ci.yml`](../.github/workflows/ci.yml)) runs, on each of
Linux/macOS/Windows × Node 18/20/22, exactly these steps: the repository
release gate (`tools/check-repo.mjs`), the license compliance gate
(`tools/check-licenses.mjs`), the tool tests (`tools/tests`), the CLI tests
(`cli/tests`), and the self-verification (`agent-verify run --config
verification.json --trust-commands`); a separate job runs the gitleaks secret
scan. The four secondary skill suites above are **not** part of the CI
workflow — they are run locally and documented here, not enforced by a gate.

**Release gate posture:** the required self-verification
(`verification.json`) runs the flagship CLI suite, the tool suites, the skill
registry drift gate, the license gate, the repo gate, and the
`codebase-insights` skill suite — all passing. None of the four secondary
suites were deleted or weakened to satisfy a gate (see `CONTRIBUTING.md`).

## Flagship CLI — documented limitations (not defects)

- **No OS sandbox.** Command checks run with the caller's privileges; isolation
  is the caller's responsibility. Run untrusted repositories inside your own
  container/VM. (`cli/README.md`, `SECURITY.md`.)
- **Checks, not intent.** A `PASS` means the configured checks passed, not that
  the acceptance criteria capture every requirement, nor that the software is
  correct or secure. (`validation/RELIABILITY.md`.)
- **Semantic test-gutting** is caught only with a protected-tests
  (`git-changed forbiddenPaths`) or sha-pinned policy, not by a regression
  check alone.
- **No receipt signing.** The JSON report is not cryptographically signed; a
  consumer must obtain it over a trusted channel (a CI artifact, not a file the
  evaluated agent wrote) and re-verify the inputs.

## Post-baseline audit findings (2026-12-19; status updated 2026-12-24)

After the audited baseline was frozen, three external stress runs (Soak A,
Soak B, Trials stress — reports archived under
[`audit-response/soak-2026-12-19/`](audit-response/soak-2026-12-19/)) confirmed
additional defects. Current status in this working tree:

- **SOAK-01:** the original trivial-`assertFailPattern` and operational-error
  false-PASS classes are fixed and covered by passing regression tests.
- **SOAK-02…SOAK-05:** the original YAML-block, slash-token, Unicode-key and
  output-cap leak classes are covered by passing tests. Experimental follow-up
  work identified additional complex Flow/comment combinations; that patch was
  not merged and the remaining best-effort boundary is documented in
  [`KNOWN-LIMITATIONS.md`](KNOWN-LIMITATIONS.md#residual-risk-classes-confirmed-during-release-preparation).
- **SOAK-06:** best-effort redaction can still over-mask untrusted output;
  this remains a documented boundary rather than a correctness guarantee.
- **SOAK-07/SOAK-08:** clean tracked symlinks and content transforms can still
  false-FAIL `git-clean`; see the git-clean limitation in
  [`KNOWN-LIMITATIONS.md`](KNOWN-LIMITATIONS.md).
- **TS-UTF8:** UTF-8 code points split across pipe chunks are now decoded with
  `StringDecoder`; the regression test passes.
- **D-1…D-3:** submodule filter/fsmonitor execution hardening, interrupt/timeout
  orphan cleanup and test temp-dir cleanup are present in the rebased release
  commits `9c107bb` and `895635a`; they are no longer “commit pending”.

**Current CLI test status (2026-12-24):** after the release rebase and targeted
Windows test-portability fixes, `npm test` in `cli/` executed **242 tests: 242
passed, 0 failed**. The experimental redaction follow-up patch remains outside
the release candidate and is documented as a best-effort boundary rather than a
failing committed test.
