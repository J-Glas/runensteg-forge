# Architecture, reliability, operations, and cost

Version 1.0 · Methods for assessing architecture and operations. No microservice
mandate, no SLO theatre for local tools.

## 1. Architecture decision (procedure)

1. State the decision question in one sentence, with constraints (budget, team,
   platform, law).
2. **Keep ≥ 2 realistic alternatives + status quo.**
3. Weight quality attributes: functional suitability, security, maintainability,
   simplicity, extensibility, performance, resources, portability, reliability,
   cost, vendor lock-in, migration effort, reversibility.
4. Hard constraints disqualify before scoring (e.g. “must work offline”, “no new
   paid services”).
5. Decide, write an ADR (≤ 1 page: context, options, decision, consequences,
   rollback), implement, and add a fitness function.

**Methods:** ATAM (trade-offs + sensitivity/risk points at L3) · QAW (clarify
unclear NFRs) · Decision Matrix (weighted, disclose weights) · Make-or-Buy (always
compare building with reuse: license, security, maintenance) · FMEA (failure mode →
effect → detection → action) · Cost of Delay · Reversibility Analysis · TCO.

**Documentation:** C4 (context → container → component, only as deep as needed) ·
arc42 (structure for larger systems) · ADRs in the repository · Wardley Map only
for sourcing questions.

**Fitness Functions (verifiable, not decorative):** import direction/cycles
(`import-cycles.mjs`), layer boundaries, forbidden APIs (grep/rule), bundle budget,
query-count budget, latency budget.

## 2. Reliability (SRE practice)

| Concept | Application here |
|---|---|
| SLI/SLO/Error Budget | only for services with a real availability commitment; for local tools: health check + restore test instead of SLO |
| Incident + blameless postmortem | on data loss/misuse: timeline, cause, action, test |
| RTO/RPO | concrete backup concept: time to restore, acceptable data loss |
| Capacity Planning | memory/database growth, log rotation, retention |
| Graceful Degradation | core function remains usable without network/AI/integration |
| Health Checks | local: `/api/health`, startup readiness, database integrity |
| Circuit Breaker / Backoff+Jitter / Bulkhead / Fault Isolation | every external boundary (AI API, cloud, calendar) |
| Idempotency | sync/import/retry paths (a second run must not duplicate) |
| Backpressure | file-size, batch, concurrency limits |
| Chaos/Recovery Tests | network unplug, process kill, backup restore — in a test environment |

**Mandatory check often missing:** a backup exists only after a restore has been
**executed** once. Document the result with its date.

## 3. Observability

Structured logs (JSON, fields: time, level, operation, correlation, duration,
error code) · no secrets/PII in logs · rotation/retention · RED method for requests
(Rate, Errors, Duration) · USE for resources (Utilization, Saturation, Errors) ·
Golden Signals for services. **Local-first:** diagnostic commands (`doctor`,
`status`, `logs --tail`) instead of external telemetry; external telemetry only
after privacy review (`legal-compliance`).

## 4. DevOps & release

CI: fast, deterministic, parallel · CD: every integrated state release-ready ·
GitOps/IaC: configuration in the repository, not in someone's head · Reproducible
Builds (lockfile, pinned tool versions, no time/randomness dependence in artifacts)
· Immutable Artifacts · Feature Flags for risky paths · Canary/Blue-Green only when
real environments exist · SemVer 2.0.0 + changelog from commits · Release-Readiness
Review (criteria in `software-quality` → `quality-gates.md`) · **describe rollback
before release** · DB migrations: additive-first, backward-compatible, in steps,
with backups; destructive steps only after verification. DORA metrics (Deployment
Frequency, Lead Time, Change Failure Rate, MTTR) are process indicators only, never
people KPIs.

## 5. FinOps & cost

| Cost type | Where to check |
|---|---|
| Hosting/infra | instance size, always-on vs. on-demand, egress |
| API/AI | price per 1k tokens, retry cost, cache hits, model choice |
| Database/storage | growth, indexes, retention, backups |
| Maintenance | change frequency × effort (debt interest) |
| Licenses | commercial clauses, copyleft consequences |
| Opportunity cost | what cannot be built in the same time |

**Unit Economics:** cost per successful task (e.g. per synchronized course, per
answered question). **Performance/resource budgets** as gates (bundle size, startup
time, query count). **Agent costs** see `agentic-engineering.md`.

## 6. Local-first engineering

Review points: data sovereignty (where data lives, who can read it) · offline
capability (core function without network) · portability (open formats, export) ·
backup/restore (local, encryptable) · synchronization (conflict strategy) · vendor
lock-in · encryption at rest · long-term readability (SQLite + open formats beat
proprietary clouds).

**CRDT/OT/Event Sourcing** only for real need (multiple concurrent writers). For a
single user with occasional sync, simple last-write-wins or per-record merge with
visible conflicts is usually sufficient and much cheaper.
