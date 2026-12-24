# Capability Registry — AI Council (zentral, runtime-übergreifend)

Version 1.1 · Kanonische Registry aller verfügbaren Fähigkeiten über die
Runtimes Vibe, Oh My Pi (OMP) und Pi Coding Agent hinweg. Das Council wählt
anhand dieser Registry dynamisch Komponenten aus (Lazy Loading, progressive
disclosure — nie alle Skills auf einmal laden).

## Kanonische Orte

| Zweck | Kanonischer Ort | Gilt für |
|---|---|---|
| Gemeinsame Skills (agentskills.io-Standard) | `~/.agents/skills/` | Vibe, OMP, Pi |
| Vibe-Projekt-Skills | `<projekt>/.vibe/skills/` | Vibe |
| OMP-Skills | `~/.omp/agent/skills/` | OMP |
| OMP-Framework (Registry/Routing/Protocols) | `~/.omp/ai-engineering-framework/` | OMP |
| Pi-Agent-Config | `~/.pi/agent/settings.json` | Pi |
| AI-Council-Skill (kanonisch, alle Runtimes) | `~/.agents/skills/ai-council/` | alle |
| Git-Governance-Policy (kanonisch) | `~/.agents/skills/ai-council/references/git-governance-policy.md` | alle (portable Markdown) |
| Legal-&-Compliance-Policy (kanonisch) | `~/.agents/skills/ai-council/references/legal-compliance-governance-policy.md` | alle |
| Legal-&-Compliance-Skill (operativ) | `~/.agents/skills/legal-compliance/` | alle |
| Compliance-Toolchain-Binaries | `~/.agents/compliance-toolchain/bin` | alle (absolute Pfade) |
| OMP-Git-Governance-Protokoll | `~/.omp/ai-engineering-framework/protocols/git-governance.md` | OMP |

## Registry-Einträge

| Name | Typ | Herkunft | Version | Zweck | Runtimes | Aktivierung | Konflikte/Risiken | Kontextlast | Update |
|---|---|---|---|---|---|---|---|---|---|
| codeguard | Skill | cosai-oasis/project-codeguard (CC-BY-4.0) | 1.5.0 (Commit 1da7e10) | Sicherheitsregeln, always-apply + tag-/sprachbasiert | alle via `~/.agents/skills` | beim Schreiben/Reviewen von Code | Regelwerk ist Sicherheitsinhalt: Update nur nach Diff-Sichtung | mittel | `PROVENANCE.md` + `install-tools.sh` |
| software-quality | Skill | lokal (portabel) | 1.0 | Qualitäts-/Security-Governance: Registry, Control-Matrix, Gates, Audit-Playbook, Findings-Schema | alle | bei nicht-trivialem Code, Review, Release | keine Zertifizierung; Grenzen der Scans dokumentiert | mittel | manuell |
| product-engineering | Skill | lokal (portabel) | 1.0 | Produkt/Spec/UX/Architektur/SRE/FinOps/Agentenmethodik | alle | bei Produkt-, UX-, Architektur-, Betriebs-, Kostenfragen | Annahmen statt erfundener Nutzerdaten | mittel | manuell |
| legal-compliance | Skill | lokal (portabel) | 1.0 | Legal-/Privacy-/Lizenz-Governance | alle | bei Compliance-Trigger | keine Rechtsberatung | mittel | manuell |
| ai-council | Skill | lokal (portabel) | 2.1 | Entscheidungsmethodik, Routing L0–L3, Governance-Einstieg | alle | bei nontrivialen Entscheidungen | überschreibt nie Systemregeln | mittel | manuell |
| legal-compliance | Skill | lokal (portabel) | 1.0 | Betrieb der Legal-&-Compliance-Policy: Frameworks, Rechtsquellen, Playbooks, Werkzeuge, Vorlagen | alle | bei Compliance-Trigger | keine Rechtsberatung; eskaliert offene Rechtsfragen | mittel | manuell |
| legal-compliance-governance-policy | Policy | lokal | 1.0 | bindende Legal-&-Compliance-Governance (Trigger, Risikoklassen, Remediation-Grenzen) | alle | dauerhaft bei Dev-Tasks | supplementär, keine Rechtsberatung | gering | manuell |
| compliance-toolchain (syft, osv-scanner, gitleaks, conftest, opa, reuse) | Werkzeuge | Upstream-Releases | geprüft 2026-11-25 | SBOM, CVE, Secrets, Policy-Gates, REUSE | alle (lokal) | bei Audit/Gate | keine externen Scan-Dienste | gering | install-tools.sh |
| ai-council | Skill | lokal (portabel) | 2.0 | Entscheidungsmethodik, Council-Orchestrierung | alle | bei nontrivialen Entscheidungen | überschreibt nie Systemregeln | mittel | manuell |
| git-governance-policy | Policy | lokal | 1.0 | autonome ereignisbasierte Git-Governance | alle | dauerhaft bei Dev-Tasks | kollidiert nicht mit Branch-Protection | gering | manuell |
| git-workflow-and-versioning | Skill | addyosmani/agent-skills (MIT) | upstream | Git-Workflow, Commits, Releases, PRs | alle via `~/.agents/skills` | bei Git-Operationen | — | mittel | skill-lock/Upstream |
| using-git-worktrees | Skill | obra/superpowers (MIT) | upstream | Worktree-Isolation | alle via `~/.agents/skills` | bei paralleler/riskanter Arbeit | — | gering | Upstream |
| finishing-a-development-branch | Skill | obra/superpowers (MIT) | upstream | Branch-Abschluss/Integration | alle via `~/.agents/skills` | nach Feature-Fertigstellung | — | gering | Upstream |
| git-governance (OMP) | Skill | OMP-Framework | lokal | operativer Entry-Point zur OMP-Policy | OMP | ereignisbasiert | nur OMP-lokal, nicht doppelt mit Vibe-Policy laden | mittel | OMP-Framework |
| council / decide / brainstorm / challenge / review | Skills | agentcouncil | upstream | strukturierte Deliberation L1–L3 | OMP | según Routing L1+ | nicht parallel zu Vibe-Council über derselben Entscheidung | mittel | Upstream |
| test-driven-development | Skill | obra/superpowers | upstream | TDD red-green-refactor | OMP; Vibe: `rc-tdd` | bei TDD-Aufgaben | Duplikat zu rc-tdd vermeiden — rc-tdd bevorzugen | mittel | Upstream |
| systematic-debugging | Skill | obra/superpowers | upstream | 4-Phasen-Debugging | OMP; Vibe: `rc-diagnose` | bei Bugs | rc-diagnose bevorzugen | mittel | Upstream |
| Referenzierte Skill-Sammlung | Skills | vercel-labs/skills u. a. | gepinnt (Manifest) | Security, Review, DevOps, UI, Testing etc. | via Harness-Skill-Pfad | task-spezifisch | geprüfte Quellen, Commits gepinnt | je Skill | Manifest-Installer |
| codeguard | Skill+Rules | lokal | — | Secure-by-default Coding | Vibe global | beim Schreiben/Reviewen von Code | — | mittel | manuell |
| Pi Extensions/Hooks | Runtime-Feature | badlogic/pi-mono | 1.6.1 | native Event-Hooks (settings.json) | Pi | laut Pi-Doku `docs/extensions.md` | keine in Vibe übernehmen — nur Pi-native | — | pi-Updater |
| OMP Hooks/RULES.md | Rules | lokal | — | globale OMP-Regeln inkl. Council-Integration | OMP | sessionweit | nicht nach Vibe kopieren (Duplikat) | hoch | manuell |

## Auswahlregeln (Council)

1. Triviale Entscheidungen (L0/L1): kein Council, kein Skill-Laden außer passendem Ein-Skill.
2. Pro Entscheidung genau ein primäres Workflow-Framework (nie zwei parallel).
3. Native Runtime-Features bevorzugt über deren native Schnittstellen nutzen.
4. Interne System-Prompts/Runtime-Komponenten nie in Zusatzdateien kopieren.
5. Bei Duplikaten (z. B. rc-tdd vs. superpowers-TDD) genau eine kanonische Variante wählen.
