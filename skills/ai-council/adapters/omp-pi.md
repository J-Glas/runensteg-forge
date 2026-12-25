# Adapter: Oh My Pi & Pi Coding Agent — shared infrastructure

This adapter maps the canonical Vibe components to their equivalents in the
Oh My Pi (OMP, `can1357/oh-my-pi`) and Pi Coding Agent (`badlogic/pi-mono`)
runtimes so all three use the same canonical infrastructure without duplicate
or contradictory rules.

## Canonical mapping

| Component | Vibe | Oh My Pi | Pi |
|---|---|---|---|
| Shared skills | `~/.agents/skills/` | `~/.agents/skills/` + `~/.omp/agent/skills/` | `~/.agents/skills/` |
| AI Council | `.vibe/skills/ai-council/` | `~/.omp/agent/skills/ai-council` + `~/.omp/ai-engineering-framework/` | `~/.agents/skills/ai-council` |
| Git governance | `references/git-governance-policy.md` (canonical) | `~/.omp/ai-engineering-framework/protocols/git-governance.md` | via ai-council policy |
| Role registry | `references/expert-roles.md` | `core/registry.yaml` | via ai-council |
| Level routing | SKILL.md (levels 0–3) | `core/routing.yaml` (L0–L3) | via ai-council |
| Rules | system prompt + `.vibe` | `~/.omp/agent/RULES.md` | `~/.pi/agent/settings.json` |

## Principles

- **One canonical source** per capability; runtime-specific files serve only as
  adapters.
- `~/.agents/skills/` is the shared, portable skill store (agentskills.io format,
  SKILL.md) for all three runtimes.
- Do not copy OMP RULES.md content into Vibe (it would duplicate system-prompt
  content); conversely, do not inject Vibe system rules into OMP.
- Pi extensions/hooks (`docs/extensions.md` in pi-mono) are Pi-native and used
  only in Pi via `settings.json`/extensions — do not recreate them in Vibe.
- Avoid hard-coded absolute paths; where runtimes require fixed paths
  (`~/.omp/agent/`, `~/.pi/agent/`), keep them and record them in the registry.
- Platform: Windows/PowerShell-compatible paths and portable Markdown policies.

## Verification

- Skills in `~/.agents/skills/` must have valid SKILL.md frontmatter.
- Do not load two skills with the same `name` in one runtime.
- Git governance decisions are event-driven, not limited to session start/end.
