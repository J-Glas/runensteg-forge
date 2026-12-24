# production-readiness-council

Deterministic production-readiness and commercial-protection audit of a repository, with blocking
gates, isolated remediation worktrees and persistent history. **Manual invocation only.**

Answers one question: *may this artefact leave the building, and may it be sold?* — from evidence,
not opinion. The deep engineering audit, the publication workflow, the code measurement and the
legal frameworks are reused from the sibling skills, never re-implemented.

## Quick start

```bash
prc audit --project . --invoked                 # read-only, all areas
prc audit --mode privacy --invoked              # one area
prc all-projects --invoked                      # everything in the registry
prc fix --project . --invoked                   # isolated worktree + remediation plan
prc fix --project . --apply plan.json --invoked # apply inside that worktree only
prc verify --worktree <path> --invoked          # re-run and compare
prc history --project .                         # runs and trend
prc guard                                       # invocation policy (no token needed)
```

`audit`, `review`, `all-projects`, `fix` and `verify` exit **3** without `--invoked` (or
`PRC_INVOKED=1`). `doctor`, `guard`, `history`, `report`, `projects` and `fix --list` are read-only
and need no token.

## Guarantees

- Read-only by default: the audit changes nothing in the repository.
- Fix mode only edits inside a **new isolated git worktree** on its own branch; the primary checkout
  is verified unchanged.
- Never pushes, publishes, deploys, releases, tags, changes visibility or uploads to any platform.
- A live lock from the audit or publication skill blocks fix mode.
- Secrets are redacted in every artefact; an unavailable check is `NOT VERIFIED`, never a pass.

## Layout

```
SKILL.md                     entry point and command mapping
references/                  rule catalogue, scoring, worktree isolation, council, reuse map
templates/                   report, plan and portfolio shapes
adapters/invocation.md       how each harness invokes it
scripts/prc.mjs              CLI
scripts/lib/readiness.mjs    39 deterministic rules across seven areas
scripts/lib/store.mjs        gates, area scoring, run history
scripts/lib/worktree.mjs     isolated worktrees, safe plan application
scripts/lib/report.mjs       markdown rendering
tests/run-tests.mjs          67 acceptance checks, fixtures only
```

## Tests

```bash
node tests/run-tests.mjs      # 67 passed, 0 failed
```

The suite uses controlled fixtures (`ready-app`, `unready-app`, `drift-app`) copied into throwaway
git repositories with a temporary `AGENTS_HOME`; it never touches a real project or the real
readiness history.
