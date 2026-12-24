# Validation scenarios

Each `<id>/` directory is one reproducible end-to-end scenario:

- `scenario.json` — **independent ground truth**. `expectedOverall` is decided
  from the scenario's definition, NOT from running the CLI. The CLI never reads
  this file; the harness does. The implementation agent must not edit
  `expectedOverall` to match a buggy result — doing so would defeat the suite.
- `setup.mjs` — `export default async (dir, helpers) => {}` builds the repo
  state that simulates what a coding agent produced (the base project is already
  copied in and `git init` done; call `helpers.gitCommitAll(dir, msg)` to make
  commits, `helpers.gitHead(dir)` to read HEAD).

Run all: `node validation/run-validation.mjs`
Run some: `node validation/run-validation.mjs --filter js-lib`
JSON: `node validation/run-validation.mjs --json`

`expectedOverall` is one of `PASS`, `FAIL`, `ERROR`. The harness classifies a
`PASS` where `FAIL`/`ERROR` was expected as a **false PASS** — a release blocker.

The scenario categories map to the core-validation mandate: correct/partial/
empty implementations, fabricated completion, tests-reported-not-run, deleted/
skipped/weakened tests, hardcoded-to-examples, missing requirement, regression,
unauthorized scope change, modified acceptance policy, fabricated receipt, stale
evidence, missing dependency, invalid environment, non-deterministic check,
unverifiable requirement, plus positive and negative controls.

## Limitations this suite does and does not prove

- It proves: given a verification config, the CLI reaches the correct verdict
  about whether the **configured checks** passed, across the listed failure
  modes, with zero false PASS.
- It does NOT prove: that a config's checks fully capture a human's intent, nor
  that the software is generally correct or secure. See `cli/README.md`
  and `validation/RELIABILITY.md` for documented limitations.
