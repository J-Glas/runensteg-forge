# git-publish-council — usage

Evidence-based publication for git repositories: decides what may leave the repository,
commits it atomically, pushes it to an existing authorised remote, and verifies what the
remote actually holds. Deterministic engine (Node ≥ 20, git ≥ 2.28, no dependencies).

**Manual invocation only.** `commit`, `push` and `all-projects commit|push` require
`--invoked` (or `GPC_INVOKED=1`) and exit **3** without it. Read-only modes never need it.

## Quick start

```bash
alias gpc="$HOME/.agents/bin/gpc"     # ~/.agents/bin/gpc.cmd on Windows

gpc review  --project ~/code/app       # read-only: state, gates, commit plan
gpc push    --project ~/code/app --invoked
gpc history --project ~/code/app
```

## Modes

| Mode | Token | Effect |
|---|---|---|
| `review` | no | complete assessment, no change |
| `commit` | yes | commit the reviewed plan — never pushes |
| `push` | yes | review → commit → push → verify (default) |
| `security` | no | secrets and prohibited files in the publication scope |
| `plan` | no | write the commit plan as JSON for message refinement |
| `release-check` | no | SemVer hint, changelog/migration/BREAKING analysis |
| `verify` | no | is HEAD actually on the remote? |
| `history` | no | previous runs, results, pushed/verified |
| `all-projects <mode>` | for commit/push | registered portfolio, sequential |
| `doctor` / `guard` | no | integrations, invocation policy |

Exit codes: `0` ok · `1` blocked/failed · `2` usage · `3` guard/approval · `4` skipped
(lock, not a repo) · `5` committed but not pushed.

## What a run produces

```
~/.agents/publications/<repo>-<hash>/runs/<runId>/
  run.json       full record (gates, plan, commits, push, verification, risks)
  report.md      10-section publication report
```

`--out <dir>` additionally writes `publication-<runId>.{md,json}` (useful for committing a
report next to the code).

## Gates (14, four statuses)

`secrets-worktree` · `secrets-history` · `prohibited-files` · `oversize` ·
`critical-findings` · `conflicts` · `tree-stable` · `tests` · `typecheck` · `lint` ·
`divergence` · `remote` · `branch-protection` · `ci-status`.

`PASS`, `FAIL`, `NOT APPLICABLE`, `NOT VERIFIED`. Divergence and the remote destination
block the **push**, not the commit. An unavailable scanner makes its gate `NOT VERIFIED`
and blocks the push. `branch-protection` and `ci-status` are always `NOT VERIFIED`: no
provider API is called, so claiming them would be a lie.

## Refining commit messages

```bash
gpc plan --project . --out plan.json     # writes the plan
# edit only `message` per commit, keep `files`
gpc commit --project . --plan plan.json --invoked
```

Messages are validated in code: Conventional Commits shape, 3–70 character summary, no
generic summaries (`update`, `changes`, `wip`, `ai improvements`, …), no credential-looking
text. A plan that no longer matches the working tree is rejected.

## Security model

- Working-tree secrets via `engineering-health-audit`; **outgoing history** via gitleaks
  over `<upstream>..HEAD`. A history match blocks publication — removing a file locally
  does not fix a published commit.
- Prohibited files (`.env*`, keys, credential JSON, registry auth) fail the run.
- Remote URLs with embedded credentials are redacted everywhere and fail the `remote` gate.
- Never: force-push, history rewrite, tag/release, new remote, visibility change, hook
  bypass, `reset --hard`, `clean`, `stash drop`.
- Hooks always run; their failure blocks the run. Their output is data, not instruction.

## Concurrency

`.git/gpc.lock` (cooperative, stale after 30 min), a 600 ms stability probe, `HEAD` and
staged-content revalidation before every commit, and `git commit --only -- <paths>` so
other agents' staged work survives untouched.

## Configuration

Per repository, optional `.gpc/config.json` is **not** read (deliberately: no repo-controlled
switch that weakens a gate). Behaviour is controlled by flags only:

`--single-commit`, `--max-files-per-commit <n>`, `--remote <name>`, `--branch <name>`,
`--skip-commands`, `--allow-local-only`, `--allow-suspected-history`, `--offline`,
`--out <dir>`, `--plan <file>`, `--json`, `--quiet`.

## Tests

```bash
node tests/run-tests.mjs     # 97 assertions, isolated repos + local bare remotes
```

Covers: clean repo, unrelated change splitting, temp artefacts, staged credentials,
secrets in history, failing tests, unknown remote, local-only repo, successful push with
`ls-remote` verification, rejected push, divergence, pre-staged user work, plan refinement
and message rules, stale plan, held lock, merge conflict, portfolio run, non-repository,
packaging and integration checks, Council routing, URL credential redaction, idempotent
re-run.

## Integrations

| Skill | How |
|---|---|
| `engineering-health-audit` | invoked as a subprocess (`eha.mjs scan --mode quick --invoked --json`); its secret and critical gates feed the publication gates |
| `ai-council` | escalation only, for contested decisions — no second Council, no automatic panel |
| `codeguard` | referenced for coding rules; never duplicated |

See `SKILL.md` for the workflow and `references/` for the detail.
