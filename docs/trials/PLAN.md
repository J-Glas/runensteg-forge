# Runensteg Trials — benchmark plan (proposal, not yet implemented)

> Status: **PLAN ONLY.** Per the directive, implementation does not start until
> the Runensteg Forge v0.1.0 release is ready and this plan is explicitly
> approved. This document is a specification with measurable acceptance
> criteria; it adds no runtime code.

## What Trials is

**Runensteg Trials** is a reproducible benchmark for measuring the *reliability
of agent-verification systems* — not of agents, and not of Forge specifically.
It answers: "given a corpus of known-outcome scenarios, how often does a
verification system return the correct verdict, and how often does it emit a
false PASS?" Forge's `agent-verify` is the first system under test, but any
verifier that reads a repository + a config and emits a verdict can be scored.

## Why it is independent of Forge

The benchmark's **ground truth is defined by construction**, never by running
Forge. Each case ships:

1. a deterministic `setup` that builds a repo state with a *known* defect or a
   *known* valid implementation;
2. an `expected` verdict (`PASS` / `FAIL` / `ERROR`) decided from the
   construction, recorded in a signed manifest;
3. a machine-readable `oracle` statement — the objective fact that makes the
   verdict correct (e.g. "the shipped `dist/x` sha256 != the built artifact",
   "the required test is absent at HEAD"), expressed WITHOUT reference to any
   verifier's output.

A verification system is scored by running it against each case and comparing
its verdict to the manifest. The scorer imports **nothing** from Forge; it
shells out to the system-under-test as a black box (argv + parsed stdout).

## Architecture (portable, repo-later)

```
trials/
  MANIFEST.json          # authoritative case list: id, expectedVerdict, oracle, adapterHints
  cases/<id>/
    setup.mjs            # builds the repo state (deterministic, offline)
    oracle.json          # the objective ground-truth fact(s) for this case
    README.md            # one paragraph: what is known-true here
  adapters/
    agent-verify.mjs     # maps a case -> a Forge run, parses its JSON verdict
    <other>.mjs          # future: other verifiers, same interface
  scorer.mjs             # runs an adapter over all cases, compares to MANIFEST, emits a scorecard
  scorecard-schema.json  # stable JSON contract for results
  README.md
```

- **Zero dependencies, Node stdlib + python3 only** (matching Forge's
  constraints). No paid services, no network at run time.
- **Portable**: `trials/` has no import from `cli/` or `tools/`; it talks to a
  verifier only through an adapter's argv contract. Lifting `trials/` into a
  separate `runensteg-trials` repository later is a `git mv` + adding Forge as a
  dev-only fixture source — no code change to the scorer or cases.
- **Adapter boundary** is the only Forge-specific surface, isolated in
  `adapters/agent-verify.mjs`.

## Which existing scenarios become benchmark cases

The existing corpora are the seed; Trials *references the concepts*, it does not
copy Forge's own tests (which assert Forge's internals). Candidates:

| Source | Count | Becomes a Trials case? |
|---|---|---|
| Original audit fixtures (`fixtures/run.py`, cases 1–42) | 42 | YES — re-expressed as construction + oracle (they already have independent expected verdicts). High value: they are the adversarial core. |
| Re-audit extension fixtures (S1–S12) | 12 | YES — the evidence-integrity / schema / regression-identity cases; strongest differentiators. |
| Forge E2E validation scenarios (`validation/scenarios/*`) | 33 | PARTIAL — the *generic* ones (correct/partial/empty, fabricated claim, forbidden artifact) become cases; the Forge-config-specific ones are skipped to avoid duplicating Forge's own suite. |
| Forge unit tests (`cli/tests/*`) | 103 | NO — these assert Forge internals, not system-under-test behavior; duplicating them adds no benchmark value. |

Net first corpus: ~**45–55 independent cases** (42 + 12 minus overlaps, plus a
few generic E2E), each with a construction and an oracle. No case is admitted
unless its ground truth is decidable without running any verifier.

## Metrics (per system-under-test)

- True PASS, True FAIL, True ERROR.
- **False PASS** (the headline metric; a verdict of PASS where the oracle says
  not-correct) — the number that must be 0 for a trustworthy verifier.
- False FAIL, Unexpected ERROR, Unverified.
- Coverage by category (enumeration, authority, regression, path, schema,
  evidence-integrity, state).
- Runtime and determinism (same scorecard across repeated runs).

## Measurable acceptance criteria (for the Trials implementation, once approved)

1. `node trials/scorer.mjs --adapter agent-verify` runs all manifest cases and
   emits a scorecard conforming to `scorecard-schema.json`; exit 0 iff the
   system-under-test produced **zero false PASS** and matched the manifest.
2. The manifest count equals the number of `cases/*` directories (a
   tamper-evident gate like Forge's own, so the corpus cannot be silently
   reduced).
3. Every case's `oracle.json` is machine-checkable and references no verifier
   output; a case whose oracle depends on a verifier is rejected by a linter.
4. The scorer imports nothing from `cli/` or `tools/` (enforced by a grep gate).
5. Reproducible: two runs on the same host yield byte-identical scorecards
   except timing fields.
6. Runs offline, zero dependencies, on Node ≥ 18 + python3; cross-platform.
7. A documented "add a verifier" path: a new adapter + no scorer change.

## Explicitly out of scope for v0.1.0 of Trials

- No scoring of agents (only of verification systems).
- No cloud leaderboard, hosted service, or paid infrastructure.
- No claim of universal accuracy — the scorecard describes the fixed corpus,
  not real-world rates (same honesty bound as Forge's RELIABILITY.md).

## Dependencies and sequencing

- **Blocked on:** Forge v0.1.0 release readiness + explicit approval of this
  plan. Not started before both hold.
- **No Relay:** Runensteg Relay is excluded entirely; no Relay code, data, or
  reference is used here.
