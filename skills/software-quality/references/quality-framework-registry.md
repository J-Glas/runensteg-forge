# Quality Framework Registry — standards for code, architecture, and tests

Status: 2026-11-25 · Versions checked against official sources where stated;
`UNVERIFIED` means check before citing, not usable as a fact.
Nature of each entry: **Standard** (normative/certifiable) · **Guideline**
(established publisher practice) · **Methodology** (procedure) · **Principle**
(heuristic, not a requirement) · **Tool**.

## 1. Product quality and evaluation

| Name | Version/status | Nature | Source | Confidence | Council use |
|---|---|---|---|---|---|
| ISO/IEC 25010 (product quality model) | **ISO/IEC 25010:2023** (Ed. 2, Nov 2023, **9** characteristics); 2011 withdrawn | Standard | https://www.iso.org/standard/78176.html | high | quality characteristics as review dimensions. Quality in use is **moved** to ISO/IEC 25019:2023 — no longer cite it in 25010 |
| ISO/IEC 25000 (SQuaRE Guide) | **25000:2014** (Ed. 2), confirmed in 2026 — **no** 2024 revision | Standard | https://www.iso.org/standard/64764.html | high | framework; cite only when audit needs require it |
| ISO/IEC 25040 (evaluation process) | **25040:2024** (Ed. 2); 2011 withdrawn | Standard | https://www.iso.org/standard/83467.html | high | covers ICT products, data, and IT services; rarely needed day to day |
| Google Engineering Practices (Code Review) | ongoing, **CC-BY-3.0** | Guideline | https://google.github.io/eng-practices/review/ | high | review benchmark: small CLs, “why” in comments, nit vs. blocker |
| Clean Code / Clean Architecture | books, not a standard | Principle | — | — | heuristic, never cite as a requirement |
| Technical Debt Management | methodology | Methodology | (SonarQube/SEI practice) | medium | debt register with interest/maintenance cost |

## 2. Design and architecture principles

SOLID · DRY · KISS · YAGNI · GRASP · Separation of Concerns · Single Source of
Truth · Clean/Hexagonal Architecture · DDD · Modular Architecture · High
Cohesion/Low Coupling · Design by Contract · Fail Fast · Least Astonishment ·
Twelve-Factor App (https://12factor.net, guideline).

**Binding application rule (anti-dogma):** these principles are heuristics, not
requirements. Treat them as violated only when a *demonstrable* disadvantage
exists (duplicate change obligation, error-proneness, harder testing). An
abstraction without a second user, an interface without a variant, or a layer
without a purpose is a finding, not a virtue.

| Construct | When useful | When overengineered |
|---|---|---|
| Interface/port + adapter | ≥ 2 implementations or testability at a system boundary | one implementation, no testing need |
| Domain layer | nontrivial rules, multiple entry points | CRUD with one route |
| Event-driven | real decoupling, multiple consumers | one consumer, synchronous is sufficient |
| Microservices | independent scaling/deployment teams | one team, one deployment (prefer a monolith) |
| Design pattern | nameable problem, known pattern | pattern for its own sake |

## 3. Architecture documentation and decisions

| Name | Status | Nature | Source | Use |
|---|---|---|---|---|
| C4 Model | ongoing | Methodology | https://c4model.com | context/container/component diagrams, only as deep as needed |
| arc42 | 2.x | Methodology/template | https://arc42.org | documentation structure for larger systems |
| ADR (Architecture Decision Record) | practice | Methodology | (Nygard format) | `ai-council` → `references/decision-record-template.md`; one ADR per material decision, ≤ 1 page |
| ATAM (Architecture Tradeoff Analysis) | SEI | Methodology | https://www.sei.cmu.edu | L3 architecture decisions: make quality attributes and trade-offs explicit |
| Quality Attribute Workshop | SEI | Methodology | sei.cmu.edu | clarify requirements when NFRs are unclear |
| Wardley Mapping | ongoing | Methodology | https://learnwardleymapping.com | make-or-buy, sourcing decisions |
| Evolutionary Architecture / Fitness Functions | ongoing | Methodology | (Ford/Parsons/Kua) | architecture rules as automated tests (e.g. import boundaries) |
| Reversibility / TCO analysis | methodology | Methodology | — | mandatory for irreversible decisions |

## 4. Testing and quality assurance

| Name | Status | Nature | Source | Use |
|---|---|---|---|---|
| Test Pyramid | practice | Methodology | (Cohn; Google Testing Blog) | many fast unit tests, few E2E; inverted pyramid = finding |
| TDD (Red-Green-Refactor) | practice | Methodology | — | clear requirements and rule-based logic |
| BDD / Gherkin | practice | Methodology | https://cucumber.io/docs/gherkin/ | domain-language alignment, not every unit test |
| Property-Based Testing | tool class | Tool | fast-check (JS), Hypothesis (Py) | parsers, serializers, invariants, boundaries |
| Mutation Testing | tool class | Tool | Stryker (JS), PIT (Java), mutmut (Py) | proves test strength; expensive → target core modules |
| Contract Testing | tool class | Tool | Pact | separate consumer/provider teams |
| Risk-Based Testing | methodology | Methodology | — | review depth by harm × probability |
| Test Smells (assertion-free, mock abuse, flaky) | practice | Methodology | — | review criteria |

**Binding:** coverage is not a quality measure. A test without assertions, a test
that checks only mocks, or a disabled test is a finding. Evidence of test strength:
at least one test turns red when a defect is introduced (mutation or manual fault
injection).

## 5. Reliability & operations

| Name | Status | Nature | Source | Use |
|---|---|---|---|---|
| Google SRE (SLI/SLO/Error Budget, Blameless Postmortem) | books | Methodology | https://sre.google | services with availability commitments; for local tools: health check + recoverability instead of SLO theatre |
| Resilience Patterns (Timeout, Retry+Backoff+Jitter, Circuit Breaker, Bulkhead, Idempotency, Backpressure) | practice | Principle | — | every external boundary (network, DB, process) needs a timeout |
| Chaos/Recovery Tests | methodology | Methodology | — | actually test backup restore once, do not assume it |
| Observability: OpenTelemetry, structured logs, RED/USE, Golden Signals | OTel Spec | Standard/tool | https://opentelemetry.io | local-first: structured local logs + diagnostic commands, no external telemetry without privacy review |

## 6. DevOps & delivery

| Name | Status | Nature | Source | Use |
|---|---|---|---|---|
| DORA metrics (4 Keys) | ongoing | Methodology | https://dora.dev | process improvement, never a performance KPI for people |
| Continuous Delivery / Trunk-Based | practice | Methodology | — | small, integrated steps |
| SemVer 2.0.0 | 2.0.0 | Standard | https://semver.org | release versioning |
| Conventional Commits 1.0.0 | 1.0.0 | Standard | https://www.conventionalcommits.org | commit format (project convention takes precedence) |
| Reproducible Builds | practice | Principle | https://reproducible-builds.org | lockfile + deterministic artifacts |
| SLSA | **v1.2** (released 12.11.2025; v1.0 withdrawn) | Specification (OpenSSF) | https://slsa.dev/spec/v1.2/ | build/source integrity; claim a level only when evidenced |

## 7. Documentation

Diátaxis (tutorials / how-to / reference / explanation, https://diataxis.fr) ·
Docs as Code · OpenAPI 3.1 · AsyncAPI 3 · JSON Schema 2020-12 · API contract
tests. Rule: documentation that contradicts code is a finding; code wins and the
documentation is corrected — never the reverse.
