# Reliability report — agent-verify end-to-end validation

Generated from `node validation/run-validation.mjs` on 2026-12-18. Reproduce it
yourself from a clean checkout; the numbers below come from that command.

## What was tested

The core product promise: *an AI coding agent can claim a task is done, but the
toolkit independently determines whether the defined acceptance criteria were
actually satisfied.* The suite runs the `agent-verify` CLI as a **black box**
(spawns the real binary, parses its JSON) against 33 reproducible end-to-end
scenarios across 3 representative projects (a JS library, a CLI/build tool, a
static web app). Each scenario's **expected verdict is independent ground
truth**, declared in its `scenario.json` and never read by the CLI; the harness
compares actual to expected.

## Results

| Metric | Count |
| --- | --- |
| Scenarios | 33 |
| True PASS (expected PASS, got PASS) | 12 |
| True FAIL (expected FAIL, got FAIL) | 18 |
| Correct ERROR (expected ERROR, got ERROR) | 3 |
| **False PASS** (expected FAIL/ERROR, got PASS) | **0** |
| False FAIL (expected PASS, got FAIL) | 0 |
| Mismatch (any other disagreement) | 0 |
| Total CLI runtime | ~11.6 s (≈0.35 s / scenario) |
| Reproducibility | identical tally across repeated runs |
| Setup friction | zero deps; `git` + Node ≥18 only |

Release requirements, measured:

- **Zero false PASS** across the suite. ✔
- All valid positive controls PASS (12/12). ✔
- Missing/insufficient evidence never produces PASS: unverified-required,
  missing files, missing deps, timeouts, malformed/empty config, bad baseline
  ref — all resolve to FAIL or ERROR, never PASS. ✔
- Verdicts are bound to the evaluated revision (`revision` + `treeClean` in
  the report). ✔

## Category coverage

Correct/complete, partial, and empty implementations; fabricated completion
claim; tests-reported-but-not-run; weakened/gutted tests (via protected-tests);
hardcoded-to-visible-examples; missing acceptance requirement; regression guard
(fail-before/pass-after); unauthorized scope change; modified acceptance policy
(removed required check) and sha-pinned policy (intact + mismatch); fabricated
verification receipt; stale/dirty-tree evidence; missing dependency; invalid
environment (malformed config, empty config, bad baseline ref); non-deterministic
check caught red; unverifiable/subjective requirement; artifact sha256 match and
mismatch; plus positive controls on every project.

## Two issues the suite caught (and how they were resolved)

Independent ground truth did its job — it disagreed with the implementation
twice, and both were fixed honestly, never by weakening a test:

1. **`js-lib-06` test-gutting produced a false PASS under a regression-only
   config.** Root cause: a regression check alone cannot detect semantic
   test-gutting — a gutted test passes at HEAD and fails at baseline, which
   looks like a real fix. Fix: the scenario now uses the deterministic,
   correct mechanism — a protected-tests check (`git-changed forbiddenPaths:
   ["test/**"]`) that detects the test modification. The limitation is kept
   visible as its own scenario (`js-lib-06b`) and documented below, not hidden.
2. **`env-03` ground truth was wrong** (expected FAIL, correct answer is
   ERROR). A non-existent baseline ref means the check cannot be evaluated, so
   ERROR (not PASS, not FAIL) is the safe verdict. Ground truth corrected.

## Limitations — what zero false PASS does and does NOT prove

Zero observed false PASS across this suite is **not** proof of universal
correctness. The suite proves a bounded claim. Distinguish, precisely:

- **Whether the configured checks passed** — yes, the CLI determines this
  reliably across the tested failure modes.
- **Whether the defined acceptance criteria were satisfied** — yes, *to the
  extent the criteria are expressed as checks*.
- **Whether all user requirements were captured by those criteria** — NO. If a
  human leaves a requirement out of the config, the CLI cannot know it is
  missing. A PASS means "the configured criteria were met," not "the intent was
  met."
- **Whether the software is generally correct or secure** — NO. The CLI runs
  the checks you give it; it is not a prover, a fuzzer, or a security scanner.

Specific blind spots, stated plainly:

- **Semantic test-gutting is not deterministically detectable** by a check that
  only runs the tests. Use protected-tests (forbidden-path) checks and/or a
  sha-pinned policy to guard the tests themselves (see `js-lib-06`). A tool that
  claims to catch gutting without this generally relies on an LLM.
- **Non-determinism** is a property of the user's checks, not the tool. The
  report reflects the observed run bound to the revision; a flaky check is a
  config smell.
- **Subjective requirements** ("is the code elegant?") cannot be machine checks;
  they belong in human review, left optional, and are reported as not
  machine-verified.
- **No sandbox.** Command checks run with the caller's privileges; isolation is
  the caller's responsibility (see `cli/README.md`).

## Real agent runs vs synthetic fixtures

All 33 scenarios here are **synthetic fixtures** — deterministic reconstructions
of the failure patterns a coding agent produces, built so the suite is
reproducible on any machine with no external agent, API key, or network. They
are explicitly labelled as fixtures, not records of live agent sessions. A
representative live-agent subset was out of scope for this release's budget and
determinism requirements; it is noted as future work in `ROADMAP.md`. The fixtures model real patterns but their results must not
be extrapolated into a measured real-world accuracy figure.
