# Frameworks and standards used by this skill

Formal standards are separated from engineering principles and from tool behaviour.
A framework is applied because it answers a question the audit actually asks — not to
increase coverage numbers.

## Formal standards (citable, verifiable)

| Standard | Version / source | Used for | Not used for |
|---|---|---|---|
| ISO/IEC 25010 | 25010:2023, iso.org | Quality model behind the seven audit dimensions (maintainability, reliability, security, performance efficiency, compatibility, usability, functional suitability) | certification claims |
| OWASP ASVS | 5.0, owasp.org/www-project-application-security-verification-standard | Security requirements per finding (e.g. V6.4.1 secrets, V5.3.4 SQL injection) | compliance certificates |
| OWASP Top 10 / API Top 10 | 2021 / 2023 | Grouping and communication of web/API risk | exhaustive testing |
| OWASP SCVS | 1.0 | Supply-chain controls, SBOM expectations | — |
| CWE | 4.x, cwe.mitre.org | Weakness identifiers attached to findings | severity scoring |
| CVSS | 3.1 / 4.0 | Severity input for dependency vulnerabilities | business impact on its own |
| EPSS | first.org/epss | Exploit-likelihood input when available | guarantees |
| NIST SSDF | SP 800-218 | Secure development practice expectations | attestation |
| SLSA | 1.0 | Build-provenance expectations | claiming a level without evidence |
| CycloneDX | 1.5 | SBOM format (syft `cyclonedx-json`) | — |
| WCAG | 2.2 | UI audits when the scope includes a user interface | — |
| OpenSSF Scorecard / Best Practices | — | Repository hygiene signals when run explicitly | automatic scoring of private repos without tokens |

Never claim compliance with any of these. Cite the requirement that justifies a
finding; the audit is evidence about a repository, not an audit of the organisation.

## Engineering principles (judgement, not checklists)

SOLID, DRY, KISS, YAGNI, Clean Code, Separation of Concerns. Clean / Hexagonal
Architecture and DDD only where the domain justifies the boundaries. Twelve-Factor
for services that are actually deployed as services.

Applied as *tests of the code in front of you*, e.g. "is this abstraction used twice
or once?" — not as a mandate to restructure a 400-line script into layered
architecture.

## Architecture decision material

arc42 and the C4 model for describing what exists (not for inventing documents);
ADRs for decisions that are expensive to reverse; architecture fitness functions when
a boundary is supposed to be enforced and can be tested (import rules, dependency-cruiser,
ArchUnit, custom lint). Evolutionary architecture: prefer the boundary that can be
verified over the diagram that cannot.

## Reliability

Google SRE for the vocabulary (SLI/SLO, error budget, blameless postmortem), FMEA for
prioritising failure modes, and the concrete resilience patterns: timeout,
cancellation, bounded retry with backoff and jitter, circuit breaker, bulkhead,
backpressure, idempotency, graceful degradation, health checks. These appear as
findings only where the code actually has a failure path.

## Security methodology

STRIDE for threat enumeration on new or changed trust boundaries; OWASP ASVS for the
requirement; CWE for the weakness; Project CodeGuard (`codeguard` skill) for coding
rules that are already installed and must not be duplicated here. MITRE ATT&CK only
when a finding's exploitation path needs that vocabulary.

## Testing methodology

Risk-based testing first: what failure would hurt most, and what test would catch it?
Testing pyramid/trophy as a shape check, boundary-value analysis and equivalence
partitioning for input spaces, property-based testing where invariants exist, mutation
testing to test the tests, fuzz testing for parsers and protocol handling. Coverage
percentage is a diagnostic, never a goal.

## Cost and platform

FinOps vocabulary for cloud cost findings, DORA metrics only where a delivery pipeline
exists, Twelve-Factor for deployment hygiene. No framework is applied to a project
whose shape cannot use it — a local script gets local scrutiny.

## Overlap policy

Before adding a framework to a report, check the registry entry in
`ai-council/references/framework-registry.md`. One requirement is verified once. If two
frameworks express the same requirement, cite the more specific one and say no more.
