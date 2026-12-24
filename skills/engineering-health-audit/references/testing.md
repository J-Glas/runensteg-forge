# Testing audit

The question is not "how much is covered" but **"which failure would reach production
undetected, and why"**.

## 1. Reading the suite

For each test file, check four things:

1. **Does it assert behaviour** the user or caller can observe — or does it assert that
   a function exists?
2. **Can it fail?** A test with a mock of the unit under test, or with
   `expect(true).toBe(true)`, cannot.
3. **Is it isolated?** Shared state, real network, real clock, real filesystem in a temp
   path that is never cleaned, order dependence.
4. **Is it still running?** `.only`, `.skip`, `xfail`, `@pytest.mark.skip`, a suite
   excluded from CI.

The engine flags `builtin.testing.focused-test`, `no-assertion`, `trivial-assertion`,
`skipped`, and the absence of any test in a project with source code.

## 2. Risk-based coverage, not percentage

Rank the code by consequence of failure: authentication, authorization, payment,
data migration, sync/merge, import/export, anything that deletes. Then ask whether each
has (a) a happy-path test, (b) a failure-path test, (c) a boundary test.

A project at 40% coverage with tests around its risky paths is healthier than one at
90% that tests getters.

## 3. The layers that matter here

| Layer | Value | Typical gap |
|---|---|---|
| Unit | fast regression signal for logic | tests the mock, not the logic |
| Integration | catches wiring, serialisation, schema drift | missing entirely |
| Contract | catches API/schema breakage between parts | absent in most repos |
| End-to-end | proves the user journey | flaky, so it gets `.skip`ped |
| Property-based | invariants over input space (Hypothesis, fast-check) | parsing, normalisation, sorting |
| Mutation | proves the tests can fail (Stryker, PIT, mutmut) | the honest answer to "is the suite real?" |
| Fuzz | parsers, protocol handling, binary input | any file/format handler |

Recommend mutation testing for a *critical module*, not for a whole repository — it is
slow and its value is concentrated.

## 4. Honesty requirements

- Report only the test commands actually executed, with their exit code.
- A suite that fails for environmental reasons (missing devDependency, no browser) is
  `NOT VERIFIED`, not `FAIL` of the code under test — say which.
- A skipped test is a coverage gap, not a passing test.
- Never write a test that cannot fail to make a gate green.
- If you add tests during a fix, they must fail before the fix and pass after.

## 5. Adding tests (only when authorised)

Order of preference: reproduction test for the confirmed defect → then the smallest
test that guards the invariant → then the boundary cases. Place tests where the project
already keeps them; do not introduce a second framework or a new layout. Match the
existing assertion style.

## 6. Commands

The engine reads `commands.test`, `commands.typecheck`, `commands.lint` from
`.eha/config.json`, otherwise from the manifest (`pnpm run test`, `npm run test`,
`pytest -q`, `cargo test`, `go test ./...`). Only commands that actually exist are run;
the rest are `NOT APPLICABLE` with the reason.
