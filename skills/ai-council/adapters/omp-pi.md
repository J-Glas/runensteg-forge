# Adapter: Oh My Pi & Pi Coding Agent — gemeinsame Infrastruktur

Dieser Adapter mappt die kanonischen Vibe-Komponenten auf die Äquivalente
der Runtimes Oh My Pi (OMP, `can1357/oh-my-pi`) und Pi Coding Agent
(`badlogic/pi-mono`), damit alle drei dieselbe kanonische Infrastruktur
verwenden, ohne doppelte oder widersprüchliche Regeln.

## Kanonische Zuordnung

| Komponente | Vibe | Oh My Pi | Pi |
|---|---|---|---|
| Gemeinsame Skills | `~/.agents/skills/` | `~/.agents/skills/` + `~/.omp/agent/skills/` | `~/.agents/skills/` |
| AI Council | `.vibe/skills/ai-council/` | `~/.omp/agent/skills/ai-council` + `~/.omp/ai-engineering-framework/` | `~/.agents/skills/ai-council` |
| Git-Governance | `references/git-governance-policy.md` (kanonisch) | `~/.omp/ai-engineering-framework/protocols/git-governance.md` | via ai-council-Policy |
| Rollen-Registry | `references/expert-roles.md` | `core/registry.yaml` | via ai-council |
| Level-Routing | SKILL.md (Level 0–3) | `core/routing.yaml` (L0–L3) | via ai-council |
| Regeln | system prompt + `.vibe` | `~/.omp/agent/RULES.md` | `~/.pi/agent/settings.json` |

## Grundsätze

- **Eine kanonische Quelle** pro Fähigkeit; runtime-spezifische nur als Adapter.
- `~/.agents/skills/` ist der gemeinsame, portable Skill-Standardspeicher
  (agentskills.io-Format, SKILL.md) für alle drei Runtimes.
- Keine OMP-RULES.md-Inhalte nach Vibe kopieren (würde System-Prompt-Duplikate
  erzeugen); umgekehrt keine Vibe-Systemregeln in OMP injizieren.
- Pi-Extensions/Hooks (`docs/extensions.md` in pi-mono) sind Pi-native und
  werden nur in Pi über `settings.json`/Extensions genutzt — in Vibe nicht
  nachgebaut.
- Hardcodierte absolute Pfade vermeiden; wo Runtimes feste Pfade verlangen
  (`~/.omp/agent/`, `~/.pi/agent/`), dort belassen und im Registry vermerken.
- Plattform: Windows/PowerShell-kompatible Pfade und portable Markdown-Policies.

## Verifizierung

- Skills in `~/.agents/skills/` müssen gültiges SKILL.md-Frontmatter haben.
- Keine zwei Skills mit identischem `name` in derselben Runtime laden.
- Git-Governance-Entscheidungen ereignisbasiert, nicht nur zu Session-Start/Ende.
