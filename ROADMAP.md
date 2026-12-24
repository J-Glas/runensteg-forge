# Roadmap

This roadmap is a statement of intent, not a promise of dates. It will change
as the project learns what people actually use. Scope for `0.1.0` is
deliberately narrow: a correct, honest, standalone verifier — not a platform.

## Shipped in 0.1.0

- Standalone `agent-verify` CLI (eight check types, five-state model, stable JSON).
- External SHA-pinned acceptance policy the evaluated repo cannot weaken.
- Adversarial regression fixtures with zero false `PASS`.
- First-party skills, deterministic tools, provenance inventory, CI, secret scan.

## Candidate for next (0.2.x) — subject to real feedback

- **More check types**: HTTP/endpoint liveness, JSON/schema assertions on an
  artifact, test-report parsers (JUnit XML, TAP) so "N tests passed" is checked
  against the actual report, not an exit code alone.
- **Config ergonomics**: a richer `init` that detects the project stack and
  proposes sensible checks; config `extends` for shared base policies.
- **Evidence output**: an optional signed/sealed evidence bundle so a `PASS`
  can be archived and re-checked later (tamper-evident receipts).
- **Integration recipes**: tested, copy-paste jobs for more CI systems and
  coding agents, with each marked "tested" vs "example".

## Under consideration — needs validation first

- Optional OS-level isolation helper for running untrusted command checks
  (today isolation is the caller's responsibility and documented as such).
- A small library API so other tools can embed the verifier.

## Explicitly out of scope

- No SaaS, dashboard, account system, billing, or hosted service.
- No required LLM, API key, cloud dependency, or paid tier for core
  verification.
- No expansion that trades the "zero-dependency, offline, deterministic"
  property for breadth.

Have a use case that should move something up (or a reason something here is a
bad idea)? Open an issue — concrete use cases beat feature lists.
