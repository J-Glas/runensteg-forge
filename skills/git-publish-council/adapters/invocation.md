# Invocation per harness

One canonical skill directory (`~/.agents/skills/git-publish-council`), bound into each
runtime by the synchronisation engine, plus one portable launcher
(`~/.agents/bin/gpc`, `~/.agents/bin/gpc.cmd`). No duplicate copies, no per-harness rules.

| Harness | Discovery | Manual invocation | Status |
|---|---|---|---|
| Mistral Vibe | `~/.vibe/skills` (junction) | explicit request naming the skill; `gpc` in a shell tool call | **verified** — a fresh headless session lists `git-publish-council` |
| Pi Coding Agent | shared skills root (junction) | `pi skills list` shows it; explicit request | **verified** — deterministic listing |
| Oh My Pi | `~/.omp/agent/skills` (junction) | explicit request; `--skills=git-publish-council` filters discovery | discovery verified by junction + documented flag; model-level activation untested |
| Claude Code | `~/.claude/skills` (junction) | `/git-publish-council` custom command | adapter written, harness not installed here → **untested** |
| OpenCode / Codex / Cline / Antigravity | adapter paths in `sync/config.json`, disabled | `gpc` launcher | **not installed** → not claimed |

## Mistral Vibe

No user-defined slash commands in this runtime, so the interface is an explicit request
plus the launcher:

```
User: "publish what we changed in <repo>"
Agent: node ~/.agents/bin/gpc push --project <repo> --invoked
```

## Pi

```
pi skills list                  # git-publish-council is present
```

## Oh My Pi

```
omp --skills=git-publish-council
```

## Claude Code

`~/.claude/commands/git-publish-council.md` expands `/git-publish-council <args>` into the
audit-then-publish instruction, including the `--invoked` guard. It contains no rules of
its own — it points at `SKILL.md`, so it cannot drift.

## Anything else

```bash
~/.agents/bin/gpc review --project .            # read-only, no token
~/.agents/bin/gpc push   --project . --invoked   # publish
```

## Guard behaviour (identical everywhere)

| Mode | Token required |
|---|---|
| `review`, `security`, `plan`, `verify`, `history`, `doctor`, `guard` | no (read-only) |
| `commit`, `push`, `all-projects commit\|push` | yes → exit 3 without `--invoked` / `GPC_INVOKED=1` |

The guard is the deterministic half of "manual only": a model that decides on its own to
publish still cannot complete the run without the token, and the token only ever authorises
*ordinary* commits and pushes — never force-push, history rewrite, tags, releases, new
remotes or protected-branch overrides.

## Model independence

The engine calls no model and no provider. Every decision it makes is deterministic, so a
weaker or different model changes only the quality of the commit messages and the review
prose — never the gates, never the security checks, never what may be pushed.
