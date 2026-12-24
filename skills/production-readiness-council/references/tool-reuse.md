# Reuse map — what this skill borrows and what it owns

The skill is deliberately thin on infrastructure. Everything below is imported from the canonical
skills at runtime; nothing is copied.

## Imported from `engineering-health-audit`

| Module | Used for |
| --- | --- |
| `scripts/lib/util.mjs` | atomic writes, `lockFile`, `walk`, `run`, `redact`, `sha`, `EhaError`, `AGENTS_HOME` |
| `scripts/lib/stack.mjs` | `detectStack`, `defaultCommands` |
| `scripts/lib/builtin.mjs` | `DEFAULT_IGNORE`, so both skills ignore the same files |
| `scripts/lib/tools.mjs` | `runGitleaks`, `runStep`, `resolveBin`, `toolVersion` |
| `scripts/lib/history.mjs` | project registry (`registry`, `saveRegistry`, `auditSlug`) |

Relative ESM imports resolve through the canonical directory, so sibling skills must sit next to
each other. `node ~/.agents/bin/sync.mjs status` verifies that every harness *links* the skills
instead of copying them, which keeps those imports valid everywhere.

## Conventions borrowed from `git-publish-council`

Git fact shape (HEAD, branch, dirty count, redacted remotes), the `<basename>-<hash>` state
directory convention, the lock-file coordination pattern, and the rule that publication is never a
side effect of a review.

## Referenced, never re-implemented

- `ai-council` — expert roles, decision protocol, decision-record format.
- `legal-compliance` — privacy/legal/licensing frameworks and escalation rules.
- `codeguard` — CWE vocabulary for security findings.
- `codebase-insights` — LOC and portfolio numbers; reports point at them instead of counting again.

## Owned here

- the seven readiness areas and their deterministic rules (`scripts/lib/readiness.mjs`);
- readiness gates and area scoring (`scripts/lib/store.mjs`);
- isolated remediation worktrees (`scripts/lib/worktree.mjs`);
- the readiness and portfolio reports (`scripts/lib/report.mjs`);
- run history under `~/.agents/readiness/`.
