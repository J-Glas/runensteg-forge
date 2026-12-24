# Council review — the judgement layer

The engine decides what is measurable. Everything else is a decision, and decisions belong to the
existing `ai-council` skill. This skill never runs the Council and never fabricates its outcome.

## When a decision is required

| Situation | Roles to convene |
| --- | --- |
| Licence compatibility, or a suspected copyleft dependency in a proprietary product | Software Architect, Legal & Compliance Reviewer, Maintainer |
| Privacy adequacy: policy content, retention, telemetry justification | Privacy/Legal Reviewer, Application Security Engineer |
| Residual risk accepted on a `high` finding (e.g. an updater that cannot be signed yet) | Principal Engineer, Security Engineer, Maintainer |
| Distribution strategy: which artefact ships where, what a store sees | Product Manager, Release Engineer, Security Engineer |
| A readiness finding is believed to be a false positive | the area owner plus one independent reviewer |

## How to record it

1. Frame a decision, not a task: "May we ship an updater without signature verification for the
   next release?"
2. Gather evidence from this run's report — ids, files, gate statuses. Do not re-run scanners.
3. Run the Council through its own protocol (`ai-council` decision protocol) with those roles.
4. Record the outcome in the run's "Council review" section and in the Council's own decision log.
5. A Council decision may accept a residual risk. It cannot turn a `FAIL` gate into `PASS`, cannot
   authorise a push, and cannot override an explicit user restriction.

## What stays out of the Council

Deterministic facts need remediation, not deliberation: a missing LICENSE file, an absent lockfile,
a credential match in shipped code.
