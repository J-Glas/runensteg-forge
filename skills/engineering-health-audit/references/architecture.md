# Architecture audit

An architecture finding must answer: **what will this cost the next person who changes
it?** Diagram critique is not an audit output.

## 1. Describe what exists, briefly

- Module map from imports (not from the README): entry points, core/domain modules,
  infrastructure adapters, shared utilities.
- Dependency direction: does anything point "upwards" (domain → transport, core → UI)?
- Boundary enforcement: is there a test, lint rule or tool that keeps the direction?
  If nothing enforces it, the boundary is a comment.
- Runtime topology: process, thread, worker, queue, IPC, file, network — and which of
  these crosses a trust boundary.

## 2. Signals worth reporting

| Signal | Why it costs | Evidence needed |
|---|---|---|
| Cycles between modules | unwritable tests, unclear ownership | import graph (dependency-cruiser / madge / manual) |
| Domain importing infrastructure | logic untestable without I/O | import line |
| Shared "utils" imported by everything | hidden coupling, change blast radius | import count |
| God module/object | merge conflicts, cognitive load | size + change frequency (git log) |
| Layer that only forwards calls | pure indirection | review of the file |
| Two abstractions for one concept | inconsistency, double maintenance | both definitions |
| Feature folder reaching into another's internals | boundaries defeated | import path |
| Global mutable state | order dependence, untestable | declaration |
| Config read from five places | unpredictable behaviour | call sites |
| Divergent patterns from successive agents | review fatigue, bugs | comparison |

## 3. Judgement rules

- **Complexity must earn itself.** A plugin system with one plugin, an event bus with
  two handlers, an interface with one implementation: report as `low` "unnecessary
  abstraction", with the removal cost.
- **Small apps stay small.** Never recommend microservices, DDD tactical patterns or a
  message broker for a local tool. Recommend the *opposite* when the code shows a
  single-user local app wearing enterprise structure.
- **Reversibility decides severity.** A boundary you can move in an afternoon is not a
  `high`; a persistence format choice that locks in data is.
- **Duplication of concept beats duplication of code.** Two ways to represent an
  invoice is worse than two similar loops.

## 4. Decisions and records

When the audit recommends a structural change, record the decision, not just the
finding: context, options considered (including "leave it"), consequences, and the
condition that would make you revisit. One short ADR per real decision; the
`ai-council` skill holds the decision protocol, `product-engineering` the trade-off
framing. Do not write an ADR for a rename.

## 5. Fitness functions

Prefer an enforced boundary to a documented one. Cheap and durable:

- an import-rule test (dependency-cruiser, `eslint-plugin-boundaries`, ArchUnit);
- a schema test for a public contract (JSON Schema, OpenAPI validation in CI);
- a "no new dependency without an entry in the registry" check;
- a size/complexity budget that fails the build when exceeded.

If a rule cannot be enforced, say so; a documented convention that nothing checks is a
known risk, not a control.

## 6. What not to do

- Do not produce a full arc42/C4 documentation set as an audit deliverable.
- Do not propose a rewrite of working code because the structure is unfashionable.
- Do not count "number of layers" as quality.
- Do not report an architecture finding that no evidence in the code supports.
