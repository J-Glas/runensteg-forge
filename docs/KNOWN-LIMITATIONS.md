# Known limitations — deferred, documented

Two limitations identified in independent acceptance (AV-24, AV-25) are
**deferred** for this v0.1.0 release candidate: they are understood, bounded,
and documented here rather than fixed now. Neither is a false-PASS defect in the
verification engine — the independent adversarial corpus runs at zero false
PASS (see [`validation/RELIABILITY.md`](../validation/RELIABILITY.md)). They
describe the trust boundary a consumer must own, and the README and
[`SECURITY.md`](../SECURITY.md) already scope the guarantees accordingly.

For the environment-sensitive secondary skill suites, see
[`KNOWN-ISSUES.md`](KNOWN-ISSUES.md).

## AV-24 — CI evaluates its own checkout (treat as a self-test)

**Limitation.** The bundled GitHub Actions workflow
([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)) runs the verifier,
the policy, the tests and the gates **from the same tree it is evaluating**. The
checkout is the acceptance authority for itself. A tree that changes the
verifier or the policy also changes what "green" means, so a green run on the
candidate tree proves the checks pass *as that tree defines them* — it is a
**self-test**, not independent enforcement.

What the workflow already does to limit this: it checks out with
`persist-credentials: false` (a build step inherits no push token), pins every
action to a full commit SHA, and verifies the downloaded gitleaks bytes against
a published SHA-256 before running the scan.

**Why deferred.** Independent enforcement requires a runner the evaluated tree
cannot modify: the verifier binary, the acceptance policy and the gate
definitions must come from a **protected source** (a separate, access-controlled
repository or a pinned, signed release), with the candidate supplied only as
input. That is a CI/infrastructure change, out of scope for a code-only release
candidate under the current feature freeze.

**How to get independent enforcement now (consumer-side).** Run `agent-verify`
on a protected runner with:

- the verifier installed from a **pinned, out-of-tree** source (for example the
  published `agent-verify-0.1.0.tgz`, not `cli/bin` from the evaluated checkout);
- a **reviewer-held SHA-pinned policy** passed with `--policy`, stored outside
  the candidate repository;
- the JSON receipt collected as a **CI artifact**, re-verified over a trusted
  channel — never trusting a report file the evaluated agent wrote.

**Status:** deferred. Documented. No release claim of independent/hosted CI
enforcement is made; the README describes CI as a ready, adaptable self-test.

## AV-25 — child time limits do not bound all work

**Limitation.** `command` and `regression` checks run as child processes with a
time limit, and a POSIX timeout terminates them promptly (validation scenario
`cli-tool-05-timeout`). But the verifier's **own** in-process work — whole-file
reads and regular-expression matching for `artifact`/`file-exists` content
checks (`contains`, `matches`) — is **synchronous and not bounded by the child
time limit**. A pathological input (a very large file, or a regex with
catastrophic backtracking against adversarial content) can make a check run long
even though the child-process timeout would not fire, because no child process
is involved. On Windows the implementation terminates the child process tree
directly rather than via the same POSIX signal path.

**Why deferred.** Bounding synchronous engine work needs either streaming/size
caps on reads and a bounded (or time-sliced) regex evaluator, or moving content
evaluation into a separately time-limited worker. That is a non-trivial engine
change with cross-platform behaviour to re-validate, out of scope for this
release candidate.

**Mitigations available now.** Because command checks already run with the
caller's privileges and no OS sandbox (see the README and `SECURITY.md`), a
consumer evaluating untrusted repositories should run the whole tool inside
their own isolation boundary (a container or a locked-down CI runner) with
wall-clock and memory limits imposed by that boundary. Keep `contains`/`matches`
patterns simple and anchored, and prefer `sha256`/`minBytes`/`maxBytes`
constraints (bounded work) over open-ended regex on large artifacts.

**Status:** deferred. Documented. The README does not claim resource-exhaustion
safety or an OS sandbox; the time-limit guarantee is stated only for child
processes.

### AV-25 extension — glob backtracking (same family)

An independent overnight audit (commit `f421bb8`, finding F-06-ext) showed the
in-process `forbiddenPaths`/`requiredPaths` **glob** compiler shares AV-25's
root cause: a config-controlled pattern with many adjacent `**` segments
compiles to adjacent `[\s\S]*` groups and can backtrack exponentially against a
long path, exactly like an adversarial `matches` regex. The ai-deep-test-d
campaign measured this directly: `**/` repeated 4/5/6 times before a literal
suffix costs ~35ms / ~700ms / ~8.9s against a 40-segment path (~12x per `**/`
segment, so 8+ segments stalls a run for hours). This is the **same
synchronous-in-process-work limitation** as AV-25 (a config author's pattern,
not external repo content), and the same mitigations apply: run inside an
isolation boundary with wall-clock limits, and keep glob patterns simple. No
separate fix is made for v0.1.0.

## git-clean — false FAILs under git content transforms (v0.1.0)

**Limitation.** `git-clean`'s integrity pass compares tracked worktree bytes
**byte-for-byte** against HEAD blob bytes (introduced for F-02/F-03/F-07 so a
clean filter, fsmonitor token, or index flag cannot forge a clean PASS). The
ai-deep-test-d campaign confirmed that **every git content transform** makes a
genuinely-clean tree diverge from its blobs and therefore false-FAIL:

- `*.txt text eol=crlf` — CRLF worktree bytes vs LF blob bytes;
- `ident` — `$Id$` smudge expansion differs from the stored `$Id$` blob;
- `core.autocrlf=true` — same CRLF divergence via config;
- `git sparse-checkout` — sparse files carry the skip-worktree flag, which the
  drift check reports as suppressed/missing;
- tracked **symlinks** (file/dir/nested/dangling) and **submodules** — already
  documented as SOAK-07/SOAK-08;
- by the same mechanism, **git-lfs** pointer files and any custom smudge filter
  (under `--trust-commands`/`policy.trustCommands`) would also diverge.

A repo legitimately using any of these transforms cannot pass `git-clean`.

**Why deferred.** Comparing transformed (smudged) worktree bytes to blob bytes
requires running the repo's own filters during inspection — the exact
code-execution surface the check was hardened *against*. The correct fix is
per-file awareness of the transform (compare normalised content, or consult
`git check-attr`/`git hash-object` under the hardened flag set), a non-trivial
engine change tracked for v0.1.1/v0.2.

**Mitigations available now.** Keep `git-clean` for repos without content
transforms; express the constraint as `git-changed` with explicit
`forbiddenPaths`/`requiredPaths` when transforms are in play.

**Status:** deferred (tracked for v0.1.1/v0.2). Documented. Fail-**closed** in
the safe direction — a transform repo sees FAIL, never a false PASS.

## Secondary skill suites — verified 2026-12-24

The four secondary skill suites are not part of the CLI correctness gate and
are not currently enforced by `.github/workflows/ci.yml`. Their verified local
status on macOS is recorded here so the release evidence does not overstate
coverage:

| Suite | Verified result | Condition / note |
| --- | --- | --- |
| `git-publish-council` | **97/97 PASS** | With `GPC_AUDIT_ENGINE` pointed at the bundled `engineering-health-audit` engine. |
| `engineering-health-audit` | **79/81 PASS** | Remaining failures: `T2n` (asserts-nothing fixture classification) and `T2l` (monorepo phantom-dependency fixture). |
| `git-worktree-integration` | **30/31 PASS** | With `TMPDIR=/private/tmp`; remaining failure: `T25` second integration run. |
| `production-readiness-council` | **72/82 PASS** | With `TMPDIR=/private/tmp`; remaining failures are detection-fixture granularity, history listing, and same-second worktree reuse. |

These are known secondary-component limitations, not hidden CLI test failures.
They should be revisited in a follow-up release rather than described as fully
green.

## Redaction — best-effort formats that still leak or over-mask (v0.1.0)

**Limitation.** Redaction is defence-in-depth over untrusted output, not a
guarantee. It uses structural and heuristic rules rather than a complete parser
for every input format. The ai-deep-test-d campaign confirmed the documented
leak classes (SOAK-02..05) and these additional **exotic formats still leak**: JSON
unicode-escaped keys (`{"t\u006fken": …}`), single-quoted JSON pairs, secrets
split across `,`/`;` delimiters, heredoc assignments (`SECRET<<EOF`), values
that look like paths/schemes (`~/…`, `./…`, `custom://…`), pure-alpha or
pure-digit long tokens, secrets under ~20-char threshold shapes, and
multi-line continuation values. Residual **over-redaction** in untrusted
command output is possible (e.g. a high-entropy timestamp inside child
stdout/stderr); verifier-owned fields (`startedAt`, exit codes, flags,
filenames in evidence) are now exempt by construction. Untrusted streams are
still masked best-effort — this is deliberate.

### Residual risk classes confirmed during release preparation

The final v0.1.0 candidate keeps heuristic redaction rather than a complete
format parser. During release preparation, experimental adversarial work found
additional residual risk classes in complex combinations such as:

- multiline quoted Flow values that combine assignment-like prose with an
  embedded opaque token;
- neutral comment assignments whose quoted value is itself opaque.

The experimental patch and its standalone regression file were **not** merged
into this release candidate. The final suite therefore does not claim these
combinations are fixed. They remain documented best-effort boundaries, and
consumers must not treat redaction as a guarantee that arbitrary secrets cannot
appear in reports.

**Validation status (2026-12-24).** After the release rebase and the targeted
Windows test-portability fixes, `npm test` in `cli/` ran **242 tests: 242
passed, 0 failed**. This green suite covers the committed regression corpus; it
does not remove the residual best-effort boundary described above.

**Release impact.** These are security-relevant residual risks in the output
scrubber. The reduced child environment remains the primary defence. The public
documentation explicitly scopes redaction as best-effort defence-in-depth.

**Status:** known limitation; experimental follow-up work remains outside the
v0.1.0 release candidate.

## Devin f421bb8 overnight audit — findings resolved at root cause

An independent overnight adversarial audit returned `FAIL_REPRODUCED` on commit
`f421bb8`. Every **blocker/high** finding is now fixed at root cause and locked
by a regression test in
[`cli/tests/devin-f421bb8-blockers.test.mjs`](../cli/tests/devin-f421bb8-blockers.test.mjs):

- **F-01 / F-02 / F-07 (git trust-gate bypass & clean-tree forgery).** Every git
  invocation is hardened (`-c core.fsmonitor=false -c core.hooksPath=/dev/null
  -c diff.external=`), so repo-local config can no longer execute hooks, an
  external diff, or an fsmonitor hook during inspection. The clean-tree verdict
  no longer trusts `git status` porcelain: tracked worktree bytes are compared
  **byte-for-byte to the HEAD blob** (read via `git cat-file`, never through a
  clean filter), so a clean filter, an fsmonitor token, or an
  assume-unchanged/skip-worktree index flag can no longer forge a clean PASS.
- **F-03 (index flags).** `git ls-files -v` is inspected; a lowercase `h`
  (assume-unchanged) or `S` (skip-worktree) on a tracked file is treated as a
  not-clean/drift signal.
- **F-04 / F-14 (regression false PASS).** The assertion-signature matcher is
  narrowed to structured test-runner/assertion output and excludes operational
  errors (connection refused, timeouts, permission denied, panics); a
  trivially-matching `assertFailPattern` (`\s*`, `.*`, `^$`, …) is rejected as
  an ERROR.
- **F-08 (state digest fail-open).** The tracked-state digest is computed from
  bounded per-file blob OIDs, not from capped diff output, so it can no longer
  silently vanish on a large diff — an undeterminable state fails **closed**.
- **F-09 (transient mutation).** Tracked state is snapshotted after every
  command, so a mutate-then-restore sequence is caught even when start and end
  states match.
- **F-05 / F-10 / F-11 / F-12 / F-13 / F-17 (redaction).** Value coverage now
  includes single-quote / whitespace / colon-separated values, JSON/YAML
  scalars, `Authorization` headers, URL userinfo, one-letter / digit-leading /
  over-long keys, check id/title (evidence channels) and invocation flags
  (invocation channels); redaction runs **before** output windowing so a
  truncation tail cannot strip its own `KEY=` context; and sha256/revision
  **evidence digests are preserved** (context-aware) rather than over-masked.
- **F-15 (unicode/casefold glob bypass).** `forbiddenPaths`/`requiredPaths`
  matching canonicalizes both pattern and path (NFC + case-fold) so an NFD or
  case-different pattern still matches.
- **F-16 (duplicate JSON keys).** `verification.json` with a duplicate key is a
  config ERROR, not a silent last-wins downgrade.
- **F-18 (report forgery).** The human report strips Unicode line/paragraph
  separators and bidi controls, so an untrusted check id cannot forge a fake
  `OVERALL` line.
- **F-19 (byte cap).** Output caps are now counted in **bytes**, matching the
  documented "64 KB per stream". (The audit's own reproducer is inherently
  flaky because its child does `process.exit(0)` immediately after
  `stdout.write`, which drops buffered output at the OS pipe before any reader
  sees it; when the full output reaches the tool, the byte cap truncates
  correctly.)
- **F-20 (gitignored forbidden bypass).** When `forbiddenPaths` is set, the
  check also tests present-but-gitignored files, so a committed `.gitignore`
  entry can no longer hide a forbidden file (`.env`, `*.pem`) from the check.

**Residual documented limitations:** the glob-backtracking extension of AV-25
(above), the F-19 reproducer flakiness (above), the git-clean transform
false-FAILs (above), and the best-effort redaction boundary (above). The final
v0.1.0 CLI suite is green (242/242), but that does not claim complete coverage
of every heuristic-redaction edge case. See the residual-risk subsection under
“Redaction” for the exact boundary.

## overnight-test-e — fixes and the remaining verbatim boundary (v0.1.0)

A second overnight adversarial campaign on the post-ai-deep-test-d tree
returned three release blockers, all fixed and locked by
[`cli/tests/overnight-e-fixes.test.mjs`](../cli/tests/overnight-e-fixes.test.mjs):

- **B0 (`allowOutsideRoot` outside-root oracle).** The escape hatch let an
  untrusted `verification.json` probe arbitrary host files — existence, exact
  size, `contains`/`matches` content predicates, and the real sha256 emitted
  verbatim into `detail.sha256`. It is now honored only under command trust
  (`--trust-commands` or `policy.trustCommands`, the same bar as running
  repo-authored commands); an untrusted config that sets it is rejected as a
  config error before any check runs, and the check layer ignores the flag
  without trust even if invoked directly.
- **B1 (`--config`/`--policy` JSON.parse file-content leak).** V8's JSON.parse
  error embeds a ~10-char snippet of the raw input, which the verbatim fatal
  channel emitted into `evidence`/`problem`/the human report. Pointing either
  flag at a non-JSON file (e.g. `~/.aws/credentials`) leaked its opening bytes.
  The parse errors are now generic (`config is not valid JSON` / `policy file
  is not valid JSON`) with no file content.
- **M1 (`agent-verify-wt-*` temp-dir leak).** A failed `git worktree add` (e.g.
  an index-lock race under parallel regression runs) left the empty mkdtemp dir
  behind; it is now removed on the failure path.

**Residual boundary.** The fatal channel (`checks[].evidence`,
`remediation[].problem`, report text) still emits `ConfigError`/`PolicyError`
message text verbatim — messages interpolate untrusted field VALUES (check
`type`/`id`, unknown-field names, regex-compile errors), so a secret-shaped
value deliberately placed in one of those positions can appear in output. This
is bounded (no file contents are embedded after the B1 fix; the strings are
config-authored labels, not file bytes) and the same best-effort boundary as
the redaction limitation above. A future hardening could `redact()` the fatal
message; `doctor`'s `[invalid]` line and the bin-level last-resort catch share
this shape.
