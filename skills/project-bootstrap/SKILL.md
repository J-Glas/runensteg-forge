---
name: project-bootstrap
description: "Global project initialization for the AI engineering organization. Load when a new project starts or the owner says to bootstrap/scaffold a new project. One command creates the governed project state: lifecycle state machine (DISCOVERY_REQUIRED), locked-spec skeleton, requirements traceability matrix, task ledger, discovery questionnaire, engineering/security/testing baselines, ADR setup and the AGENTS.md entry point. Never registers the project for commits and never authorizes spending — both are explicit owner actions."
metadata:
  version: "1.0"
  spec: agentskills.io
  policy: "lifecycle/organization.json (project.artifacts, bootstrap)"
---

# Project Bootstrap — globaler Einstiegspunkt

One command takes a new project into the governed state:

```bash
node ~/.agents/skills/project-bootstrap/scripts/init-project.mjs <target-dir> --name "Project name"
```

The script is idempotent (refuses to overwrite), reversible (delete the created files),
and works on every platform with Node 18+. It creates:

| Artifact | Purpose | CLI |
|---|---|---|
| `.agents/state.json` | lifecycle state, starts at DISCOVERY_REQUIRED | `elc state show` |
| `docs/SPEC.json` | product specification, DRAFT until approved | `elc spec validate` |
| `.agents/requirements.json` | requirements traceability matrix | `elc rtm validate` |
| `.agents/tasks.json` | task ledger, every task references a requirement | `elc tasks next` |
| `docs/DISCOVERY-QUESTIONNAIRE.md` | Grill-Me discovery | skill `product-discovery` |
| `docs/*-BASELINE.md` (3) | engineering, security/privacy, testing/release baselines | — |
| `docs/AI-COUNCIL-METHOD.md` + `docs/ADR/` | decision records | — |
| `AGENTS.md` | project entry point for every harness | — |

## What happens after bootstrap

1. **Discovery** (AI CPO): work through `docs/DISCOVERY-QUESTIONNAIRE.md` one question
   at a time (skill `product-discovery`). Record answers as requirements with stable
   IDs in `docs/SPEC.json`. Classify every open point: A executive / B technical / C
   prohibited (`elc org decide`).
2. **Approval** (owner): `elc spec approve --statement "…" --invoked` (write-gated) — recorded verbatim, only
   after the owner actually approved. Then `elc state advance SPECIFICATION_APPROVED`.
3. **Technical planning** (AI CTO): architecture, task decomposition into
   `.agents/tasks.json` (every task references its parent requirement), dependency
   order, ADRs for significant decisions, `elc rtm init` to seed the traceability matrix.
4. **Implementation → verification → review**: per requirement, evidence recorded in
   `.agents/requirements.json` along the ladder; independent review per skill
   `independent-verification`; remediation loop until no actionable findings remain.
5. **Blockers**: recorded with `elc state block --category <CATEGORY> --action "…"`,
   never hidden; a blocked task blocks only itself and its dependents. Resolution is
   audited: `elc state unblock --requirement R --note "what resolved it"` (mandatory
   note; resolvedBlockers history kept).

## Hard boundaries

- Bootstrap never registers the project in the lifecycle repository registry
  (`lifecycle/repositories.json`). Unregistered means: no commits authorized. Registering
  a repository is an explicit owner action.
- Bootstrap never authorizes spending. Category C (no purchases, subscriptions, billing
  changes) applies from the first command; the pre-tool hook denies matching commands.
- Bootstrap never invents requirements: `docs/SPEC.json` starts empty. The questionnaire
  exists because the owner's answers, not agent guesses, are the requirements.

## Existing projects

Do not bootstrap a project that already has `AGENTS.md`, `docs/SPEC.json` or
`.agents/state.json` (the script refuses). To adopt an existing unmanaged project,
agree with the owner first, then bootstrap into the existing tree — the script only
creates files that do not exist.
