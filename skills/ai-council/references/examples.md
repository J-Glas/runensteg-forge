# Worked Examples

1. **Architecture (L2):** dashboard state management → server state +
   colocated state; avoids new dependency, matches conventions.
2. **Dependency (L1):** two date formats needed → hand-roll with tests rather
   than add a library (bundle + supply-chain cost).
3. **Debugging (L2):** flaky parallel tests → shared mutable fixture isolated
   per test; local repro ruled out CI runner.
4. **Security (L3):** new admin endpoint → behind existing auth guard with
   authorization tests; grants no new permissions.
5. **Prioritization (L1):** three requested features → weighted scoring
   (value vs. effort/risk) picks the high-value/low-risk one first.
6. **Conflict (L2):** event-driven vs. synchronous → synchronous now with an
   interface boundary, so events can be added later without rewrite.
