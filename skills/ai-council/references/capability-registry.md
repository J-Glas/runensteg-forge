# Capability Registry — AI Council (central, cross-runtime)

Version 1.1 · Canonical registry of all available capabilities across the
Vibe, Oh My Pi (OMP), and Pi Coding Agent runtimes. The Council selects
components dynamically using this registry (lazy loading, progressive disclosure
— never load all skills at once).

## Canonical locations

| Purpose | Canonical location | Applies to |
|---|---|---|
| Shared skills (agentskills.io standard) | `~/.agents/skills/` | Vibe, OMP, Pi |
| Vibe project skills | `<project>/.vibe/skills/` | Vibe |
| OMP skills | `~/.omp/agent/skills/` | OMP |
| OMP framework (registry/routing/protocols) | `~/.omp/ai-engineering-framework/` | OMP |
| Pi agent configuration | `~/.pi/agent/settings.json` | Pi |
| AI Council skill (canonical, all runtimes) | `~/.agents/skills/ai-council/` | all |
| Git governance policy (canonical) | `~/.agents/skills/ai-council/references/git-governance-policy.md` | all (portable Markdown) |
| Legal & Compliance policy (canonical) | `~/.agents/skills/ai-council/references/legal-compliance-governance-policy.md` | all |
| Legal & Compliance skill (operational) | `~/.agents/skills/legal-compliance/` | all |
| Compliance toolchain binaries | `~/.agents/compliance-toolchain/bin` | all (absolute paths) |
| OMP Git governance protocol | `~/.omp/ai-engineering-framework/protocols/git-governance.md` | OMP |

## Registry entries

| Name | Type | Origin | Version | Purpose | Runtimes | Activation | Conflicts/risks | Context cost | Update |
|---|---|---|---|---|---|---|---|---|---|
| codeguard | Skill | cosai-oasis/project-codeguard (CC-BY-4.0) | 1.5.0 (commit 1da7e10) | security rules, always-apply + tag/language-based | all via `~/.agents/skills` | when writing/reviewing code | rules are security content: update only after reviewing the diff | medium | `PROVENANCE.md` + `install-tools.sh` |
| software-quality | Skill | local (portable) | 1.0 | quality/security governance: registry, control matrix, gates, audit playbook, findings schema | all | for nontrivial code, reviews, releases | no certification; document scan limitations | medium | manual |
| product-engineering | Skill | local (portable) | 1.0 | product/spec/UX/architecture/SRE/FinOps/agent methodology | all | for product, UX, architecture, operations, cost questions | assumptions instead of fabricated user data | medium | manual |
| legal-compliance | Skill | local (portable) | 1.0 | legal/privacy/licensing governance | all | for compliance triggers | not legal advice | medium | manual |
| ai-council | Skill | local (portable) | 2.1 | decision methodology, L0–L3 routing, governance entry point | all | for nontrivial decisions | never overrides system rules | medium | manual |
| legal-compliance | Skill | local (portable) | 1.0 | operation of the Legal & Compliance policy: frameworks, legal sources, playbooks, tools, templates | all | for compliance triggers | not legal advice; escalates open legal questions | medium | manual |
| legal-compliance-governance-policy | Policy | local | 1.0 | binding Legal & Compliance governance (triggers, risk classes, remediation boundaries) | all | continuously for development tasks | supplementary, not legal advice | low | manual |
| compliance-toolchain (syft, osv-scanner, gitleaks, conftest, opa, reuse) | Tools | upstream releases | verified 2026-11-25 | SBOM, CVE, secrets, policy gates, REUSE | all (local) | for audits/gates | no external scanning services | low | install-tools.sh |
| ai-council | Skill | local (portable) | 2.0 | decision methodology, Council orchestration | all | for nontrivial decisions | never overrides system rules | medium | manual |
| git-governance-policy | Policy | local | 1.0 | autonomous event-driven Git governance | all | continuously for development tasks | compatible with branch protection | low | manual |
| git-workflow-and-versioning | Skill | addyosmani/agent-skills (MIT) | upstream | Git workflow, commits, releases, PRs | all via `~/.agents/skills` | for Git operations | — | medium | skill-lock/upstream |
| using-git-worktrees | Skill | obra/superpowers (MIT) | upstream | worktree isolation | all via `~/.agents/skills` | for parallel/risky work | — | low | upstream |
| finishing-a-development-branch | Skill | obra/superpowers (MIT) | upstream | branch completion/integration | all via `~/.agents/skills` | after feature completion | — | low | upstream |
| git-governance (OMP) | Skill | OMP framework | local | operational entry point to the OMP policy | OMP | event-driven | OMP-local only; do not load alongside the Vibe policy | medium | OMP framework |
| council / decide / brainstorm / challenge / review | Skills | agentcouncil | upstream | structured L1–L3 deliberation | OMP | per L1+ routing | do not run in parallel with the Vibe Council on the same decision | medium | upstream |
| test-driven-development | Skill | obra/superpowers | upstream | TDD red-green-refactor | OMP; Vibe: `rc-tdd` | for TDD tasks | avoid duplication with rc-tdd — prefer rc-tdd | medium | upstream |
| systematic-debugging | Skill | obra/superpowers | upstream | four-phase debugging | OMP; Vibe: `rc-diagnose` | for bugs | prefer rc-diagnose | medium | upstream |
| Referenced skill collection | Skills | vercel-labs/skills and others | pinned (manifest) | security, review, DevOps, UI, testing, etc. | via harness skill path | task-specific | vetted sources, pinned commits | per skill | manifest installer |
| codeguard | Skill+Rules | local | — | secure-by-default coding | Vibe global | when writing/reviewing code | — | medium | manual |
| Pi extensions/hooks | Runtime feature | badlogic/pi-mono | 1.6.1 | native event hooks (settings.json) | Pi | according to Pi documentation `docs/extensions.md` | do not port to Vibe — Pi-native only | — | pi updater |
| OMP hooks/RULES.md | Rules | local | — | global OMP rules including Council integration | OMP | session-wide | do not copy to Vibe (duplication) | high | manual |

## Selection rules (Council)

1. Trivial decisions (L0/L1): no Council, no skill loading beyond one suitable
   single skill.
2. Exactly one primary workflow framework per decision (never two in parallel).
3. Prefer native runtime features through their native interfaces.
4. Never copy internal system prompts/runtime components into additional files.
5. For duplicates (e.g. rc-tdd vs. superpowers TDD), choose exactly one canonical
   variant.
