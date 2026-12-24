# Manual invocation across harnesses

The engine is a plain Node script with no dependencies, so every harness invokes the same thing.

| Harness | Invocation |
| --- | --- |
| Mistral Vibe | `/production-readiness-council` or "run a production readiness audit on this repo" → the skill loads, then `prc audit --invoked` |
| Oh My Pi / Pi | same, via the linked skill directory |
| Claude Code / Cline / Cursor | mention the skill name; the adapter is the linked `SKILL.md` |
| Any shell | `node ~/.agents/skills/production-readiness-council/scripts/prc.mjs audit --invoked` |
| Windows | `prc.cmd audit --invoked` |
| macOS / Linux / Git Bash | `prc audit --invoked` |

## Guard

`audit`, `review`, `all-projects`, `fix` and `verify` exit **3** without `--invoked` or
`PRC_INVOKED=1`. Read-only commands (`doctor`, `guard`, `history`, `report`, `projects`) need no
token, so an agent can inspect the skill without being able to act with it.

The guard is enforced in code, not in prose: it runs before any filesystem read of the project.

Nothing in this skill runs on a timer, on session start, from configuration synchronisation, or as
a side effect of another skill.
