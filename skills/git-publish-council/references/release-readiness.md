# Release readiness

`release-check` answers one question: **if a release were cut from this state, what would
break?** It changes nothing. Version bumps, tags, changelog commits, package publishes,
GitHub releases and deployments are separate, explicitly authorised actions.

## 1. What the mode computes (deterministically)

| Input | Derived from |
|---|---|
| change types | planned commit types + the `type` of created commits |
| breaking change | `!` in a subject, or `BREAKING CHANGE:` in a body |
| public surface touched | paths matching `api|public|sdk|contracts|schema`, `*.d.ts`, `*.graphql`, `*.proto`, `openapi.y*ml` |
| migration present | paths under `migrations/`, `alembic/`, `db/migrate/` |
| changelog in change set | `CHANGELOG.md`, `CHANGES.md`, `HISTORY.md` |

SemVer hint:

```
breaking            → MAJOR
feat | api | migration → MINOR
otherwise           → PATCH
```

The hint is a **recommendation with its reasoning attached**, not a version number. It
appears in the report together with the inputs that produced it, so a reader can disagree
with the reasoning rather than with a bare verdict.

## 2. What it explicitly does not verify

- **CI status** → `NOT VERIFIED` (no provider API). A push proves a ref moved.
- **Branch protection** → `NOT VERIFIED`.
- **Reproducible builds / artefacts** → not attempted; needs the project's own pipeline.
- **Published package contents** → not inspected; `npm pack --dry-run` or equivalent is a
  separate step.
- **Deployment** → never triggered, never claimed.

## 3. Checklist for a release decision (human + Council)

1. Gates: are `secrets-*`, `tests`, `typecheck`, `dependencies` green? Any `NOT VERIFIED`
   blocking gate must be resolved or consciously accepted.
2. Change set: does the accumulated history since the last tag contain a breaking change
   that the version does not reflect?
3. Changelog: does it describe what actually changed, or is it a copy of the commit list?
4. Migrations: forward path, rollback path, and a tested backup restore.
5. Supply chain: dependency advisories, licence obligations for new dependencies.
6. Documentation: install/upgrade instructions still true after the change.
7. Rollback: is the previous artefact reachable, and does the rollback procedure exist?

SemVer, Keep a Changelog and Conventional Changelog describe *what a good artifact looks
like*; the skill reports against them and never edits the version itself.

## 4. When to escalate to the Council

- a breaking change with no migration path
- a MAJOR hint that the change set does not obviously justify
- release-blocking findings that someone wants to accept
- disagreement between the deterministic hint and the project's own convention

Council level 2 with the publication report as input. The Council's conclusion is a
recommendation; the release decision and its authorisation remain the user's.

## 5. Definition of done for a release (advisory)

- green blocking gates, or accepted risks with an owner
- version bump consistent with the change set
- changelog entry describing user-visible change
- tag created deliberately (`git tag -s` if the repository signs), never by this skill
- release notes reference the moved ref, not a summary of intentions
- rollback path known and, ideally, rehearsed
