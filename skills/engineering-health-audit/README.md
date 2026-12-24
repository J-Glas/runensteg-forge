# engineering-health-audit — usage

Evidence-based engineering audit for one repository or a portfolio. Deterministic engine
(`scripts/eha.mjs`, Node ≥ 20, no dependencies) plus a documented judgement workflow.

**Manual invocation only.** Nothing runs because a diff looked risky, because a session
started, or because another skill asked. `scan`, `verify`, `fix` and `all-projects`
require an explicit token (`--invoked` or `EHA_INVOKED=1`) and exit **3** without it.

## Quick start

```bash
alias eha="$HOME/.agents/bin/eha"          # or ~/.agents/bin/eha.cmd on Windows

eha doctor                                  # what is available on this machine
eha scan --project ~/code/app --invoked      # standard audit
eha report --project ~/code/app             # re-render the last report
eha history --project ~/code/app            # score/severity trend
```

Modes: `quick` (changed files, built-ins + secrets), `standard` (default: scanners +
project commands), `deep`, `security`, `stability`, `quality`, `performance`,
`architecture`, `release`, plus `all-projects`, `fix`, `verify`.

## What a run produces

```
~/.agents/audits/<project>-<hash>/
  runs/<runId>/run.json      full record (findings, gates, scores, tools, limits)
  runs/<runId>/report.json   same record, stable for diffing
  runs/<runId>/report.md     the 19-section report
  cache.json                 scanner results keyed by tree + tool versions
```

`--out <dir>` additionally writes `audit-<runId>.{md,json}` into that directory (useful
for committing a report next to the code).

## Exit codes

| Code | Meaning |
|---|---|
| 0 | no blocking gate failed |
| 1 | a blocking gate failed (or a confirmed critical exists) |
| 2 | usage error (bad mode, bad path, home/drive refused) |
| 3 | invocation guard refused, or `fix` reached the approval boundary |
| 4 | internal error (lock held, IO, unsafe argument) |

## Configuration (optional, per project)

```json
// .eha/config.json
{
  "commands": {
    "build": "pnpm build",
    "typecheck": "pnpm typecheck",
    "test": "pnpm test",
    "lint": "pnpm lint",
    "performance": "node bench/run.mjs"
  }
}
```

`.eha/ignore` accepts one path/name per line (same semantics as the built-in ignore list;
`node_modules`, `dist`, `.git` and friends are always skipped).

Project registry for `all-projects`:

```bash
eha projects add ~/code/app
eha projects list
eha all-projects --mode standard --invoked
```

## Adding semantic findings

The engine finds patterns; you add what needs reading. Write a JSON file in the shape of
`templates/finding.md` and merge it into the last run:

```bash
eha add-findings --project ~/code/app --file findings.json --invoked
```

IDs are assigned by the engine (`EHA-<CAT>-<hash8>`), so the same defect keeps one
identity across runs and shows up as `recurring` rather than `new`.

## Fix and verify

```bash
eha fix --project ~/code/app --invoked    # ordered plan, exit 3 — never edits code
# … apply the changes yourself or with the agent, in small batches …
eha scan --project ~/code/app --invoked   # or: eha verify --project ~/code/app --invoked
```

`verify` is the same engine with the comparison front and centre: new / recurring /
resolved counts and the score delta against the previous run.

## Tests

```bash
node tests/run-tests.mjs        # 65 assertions, isolated AGENTS_HOME, no network
```

Fixtures: `tests/fixtures/vuln-js` (seeded security, stability, quality and testing
defects) and `tests/fixtures/clean-js` (the false-positive control).

## Design constraints

- Read-only by default; `fix` prints a plan and stops at the approval boundary.
- Four gate statuses, and `NOT VERIFIED` is never a pass.
- Scores only where something was measured; a confirmed critical caps the overall score.
- Scanner output is parsed deterministically and never piped into the model context.
- Secrets are redacted before anything is written or printed.
- Sequential portfolio runs; no parallel scanner storms.

See `SKILL.md` for the workflow and `references/` for the detail (frameworks, security,
quality, stability, performance, testing, architecture, tool selection, scoring).
