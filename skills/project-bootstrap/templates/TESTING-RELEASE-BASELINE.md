# Testing & Release Baseline (universal)

## Testing layers (each has a reason; none is decorative)
1. **Unit** — pure logic incl. parsing/merge/policy functions; fast, no network.
2. **Integration** — real services on loopback (HTTP server, real SQLite/file I/O),
   synthetic fixtures only, temp dirs only.
3. **Architecture/contract tests** — source-level guards pinning wiring the type
   system cannot express (e.g. "the primary workflow calls the real client, not the
   fallback"), dependency-manifest honesty, allowlisted outbound origins.
4. **E2E** — real browser/app against a real local deployment with a network gate;
   canary privacy assertions; clean-profile isolation runs.
5. **Smoke in production shape** — a headless launch that proves boot + health of the
   real artifact (must be cross-platform: no POSIX-only syntax in scripts).

## Gates (all must be green; failing is information, never an obstacle to route around)
- Full suite + typecheck + build + the capability-matrix checker.
- Do not weaken tests for green; do not delete failing tests; do not report an
  unexecuted test as passed; distinguish mock vs live verification explicitly.
- Restore paths are TESTED, not just backup creation.

## Release discipline
- Version artifacts from verified source revisions; artifact ↔ commit ↔ deployment
  traceability recorded (`/health` build info or equivalent).
- Staging first: isolated environment (own data, credentials, reset command that
  cannot touch production), post-deploy smoke, then authorized production deploy.
- Rollback: previous artifacts retained, restore procedure documented AND drilled.
- Publishing (stores, registries, DNS, public releases) requires explicit owner
  authorization — the agent prepares everything up to that line.
- External blockers never fake a green status: BLOCKED with the exact missing step
  beats a manufactured PASS.
