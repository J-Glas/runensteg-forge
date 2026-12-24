# Invocation per harness

The skill is harness-independent: one canonical directory
(`~/.agents/skills/engineering-health-audit`), bound into each runtime by the
synchronisation engine (`~/.agents/bin/sync.mjs`), plus one portable launcher that works
everywhere (`~/.agents/bin/eha`, `~/.agents/bin/eha.cmd`).

Nothing here requires a second copy of the skill, and nothing here activates it by itself.

| Harness | Discovery | Manual invocation | Status |
|---|---|---|---|
| Mistral Vibe | `~/.vibe/skills` (junction) | explicit request naming the skill; `eha` in a shell tool call | **verified** — a fresh headless session lists `engineering-health-audit` |
| Pi Coding Agent | shared skills root (junction) | `pi skills list` shows it; explicit request | **verified** — deterministic listing |
| Oh My Pi | `~/.omp/agent/skills` (junction) | explicit request; `--skills=engineering-health-audit` filters to it | discovery verified by junction + documented flag; model-level activation untested |
| Claude Code | `~/.claude/skills` (junction) | `/engineering-health-audit` custom command (below) | adapter written, harness not installed here → **untested** |
| OpenCode / Codex / Cline / Antigravity | adapter paths exist in `sync/config.json`, disabled | `eha` launcher | **not installed** → not claimed |

## Mistral Vibe

No user-defined slash commands exist in this runtime, so the interface is an explicit
request plus the launcher:

```
User: "run a deep engineering health audit on <path>"
Agent: node ~/.agents/bin/eha scan --project <path> --mode deep --invoked
```

## Pi

```
pi skills list                 # engineering-health-audit is present
```

## Oh My Pi

```
omp --skills=engineering-health-audit      # restrict discovery to this skill
```

## Claude Code

`~/.claude/commands/engineering-health-audit.md` is a native custom command: it expands
the user's `/engineering-health-audit <args>` into the audit instruction, including the
mode mapping and the `--invoked` guard. It contains no rules of its own — it points at
`SKILL.md`, so it cannot drift.

## Anything else

The engine is a plain Node CLI with no network dependency for `--offline` runs. Any agent
that can run a command can invoke it:

```bash
~/.agents/bin/eha scan --project . --mode standard --invoked
```

## Guard behaviour (identical everywhere)

| Command | Token required |
|---|---|
| `scan`, `verify`, `fix`, `all-projects`, `add-findings` | yes → exits 3 without `--invoked` / `EHA_INVOKED=1` |
| `doctor`, `guard`, `discover`, `report`, `history`, `projects` | no (read-only) |

The guard is the deterministic part of "manual only": a model that decides on its own to
audit still cannot complete the run without the token.
