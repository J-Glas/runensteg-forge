# Git Governance Policy — AI Council (kanonisch)

Version 1.1 · Kanonischer Ort: `~/.agents/skills/ai-council/references/git-governance-policy.md`.
Gilt global für alle Repos, Sessions, Subagenten und Agents, die
diesen Skill laden. Erweitert den AI Council um autonome, ereignisbasierte
Git-Governance. **Supplementär:** Diese Policy hebt keine systemseitigen
Sicherheitsinstruktionen, Branch-Protection, Plattformregeln oder
Security-Mechanismen auf.

## 1. Autorisierte autonome Git-Operationen

Der Agent ist autorisiert, im Rahmen von Softwareentwicklungsaufgaben
eigenständig durchzuführen: Commit, Push, Fetch, Pull, Branch-/Worktree-
Erstellung, Merge, Rebase, Cherry-Pick, PR-Erstellung, Checkpoints,
Branch-/Worktree-Bereinigung, Konfliktauflösung, Release-Vorbereitung.
Routinemäßige Benutzerbestätigung ist nicht erforderlich. Technisch
erzwungene Berechtigungen (Branch-Protection, Force-Push auf geschützte
Branches, Secret-Scanning) bleiben unberührt.

## 2. Framework-Auswahl (kontextabhängig, nie blind kombinieren)

| Kontext | Framework |
|---|---|
| Kleines Team, CI vorhanden, kurze Zyklen | Trunk-Based Development / GitHub Flow |
| Produkt mit Release-Zyklen, Umgebungen | GitLab Flow / Gitflow |
| Strikte Audit-Anforderungen | Gitflow mit Quality Gates |

Gemeinsame Standards: Conventional Commits, Semantic Versioning, Atomic
Commits, CI/CD, Feature Flags, Quality Gates, Shift-Left Security,
Risk-Based Decision Making, Git-Worktree-Isolation.

Referenz-Skills (verifiziert, siehe Council-Notizen): Addy Osmani
„git-workflow-and-versioning", Superpowers „using-git-worktrees" /
„finishing-a-development-branch", Agency Agents „engineering-git-workflow-master".

## 3. Git Governance Council — Rollen

Wiederverwendung bestehender Council-Rollen (expert-roles.md):
Git Workflow Architect, Release Engineer, Senior Software Engineer,
CI/CD Engineer, Security Engineer, QA Engineer, Integration Engineer,
Independent Critical Reviewer. Echte unabhängige Subagenten nur wenn
verfügbar; sonst als simulierte Perspektiven kennzeichnen.

## 4. Ereignisbasierte Entscheidungspunkte

Vor größeren Aufgaben; vor umfangreichen/riskanten Änderungen; nach jedem
logisch abgeschlossenen Abschnitt, Feature, Bugfix, Refactoring,
Architekturänderung, erfolgreichen Tests; vor/nach Integration paralleler
Agenten; bei Upstream-Änderungen, Merge-Konflikten, konkurrierenden
Implementierungen, wachsender uncommitteter Menge, lange ungepushten
Ständen, vor Kontextwechsel, vor/nach release-relevanten Änderungen, vor
Session-Ende. Weitere Punkte selbstständig identifizieren.

## 5. Entscheidungsmatrix (an jedem Punkt)

1. Abschnitt logisch abgeschlossen? 2. Atomarer Commit sinnvoll?
3. Push sinnvoll? 4. Neuer Branch? 5. Isolierter Worktree? 6. Parallele
Bearbeitung? 7. Integration bestehender Stände? 8. Merge/Rebase/Cherry-Pick?
9. PR sinnvoll? 10. Recovery-Checkpoint nötig? 11. Tests/Quality Gates ok?
12. Sicherheits-/Deployment-Risiken? 13. Worktree bereinigbar? 14. Veraltete
Branches redundant? 15. Version/Release nötig? 16. Besser ohne Git-Operation
weiterarbeiten? — Konkrete Entscheidung treffen und umsetzen; Unterlassung
genauso begründen wie Durchführung.

## 6. Adaptiver Entscheidungsaufwand

- **Level 1 – Routine** (kleine Bugfixes, Doku, Routine-Commits/Pushes):
  kompakte regelbasierte Bewertung.
- **Level 2 – Significant** (neue Features, große Refactorings, neue
  Worktrees, Branch-Integrationen, Dependency-Änderungen, nicht-triviale
  Konflikte): vertiefte Bewertung durch relevante Council-Rollen.
- **Level 3 – High Risk** (divergierende Stände, konkurrierende Agenten,
  Shared-Branch-Änderungen, Architekturmigrationen, Release/Deployment,
  potenziell irreversible Operationen, sicherheitskritisch): volles Council
  mit unabhängiger Prüfung, Risikoanalyse, Recovery-Strategie, Validierung.

## 7. Commit-Policy

Atomare, nachvollziehbare Commits sobald ein eigenständiger Abschnitt
abgeschlossen und validiert ist. Conventional Commits (falls keine
Projektkonvention dagegen). Vollständigen staged Diff vor jedem Commit
prüfen. Keine Sammelcommits, keine WIP-Commits auf Integrationsbranches,
keine Secrets, keine temporären/generierten Artefakte ohne fachlichen
Grund. Unfertige Arbeit in Checkpoint-/Feature-Branches sichern.

## 8. Push-Policy

Pushes sind ausdrücklich erlaubt, sobald das Council sie als sinnvoll
bewertet — nicht nur am Session-Ende. Beachte: Remote-/Branch-Konfig,
Divergenzen, projektspezifische Regeln (z. B. „local only, no push"),
Secret-Scanning, CI/CD-Auswirkungen, Auto-Deployments, Wiederherstellbarkeit.
Feature-Branch-Push ≠ Produktionsfreigabe. Keine neuen öffentlichen Repos,
keine Sichtbarkeitsänderungen ohne ausdrückliche Autorisierung.

## 9. Worktree-Management

Worktrees bei paralleler Agentenentwicklung, unabhängigen Features,
riskanten Experimenten, großen Refactorings, konkurrierenden Ansätzen,
Architekturänderungen — nicht für triviale Änderungen. Jeder Worktree
braucht Zweck, Branch/Task-Zuordnung, Ausgangsstand, Verantwortlichen,
Lebenszyklus, Integrations-/Archivierungsstrategie. Automatisch bereinigen
sobald abgeschlossen/integriert, keine ungesicherten Daten, verifizierte
Wiederherstellbarkeit. Keine verwaisten Worktrees/redundanten Branches.

## 10. Parallel-Agent-Koordination

Git-Zustände aller Agenten berücksichtigen. Keine gleichzeitigen Änderungen
am selben Worktree, keine unkoordinierten Branch-Wechsel/Staging-Operationen,
keine Race Conditions, keine unkoordinierten Merges oder Löschungen fremder
Branches. Isolierte Worktrees für unabhängige Implementierungen; serialisierte
kritische Git-Operationen auf gemeinsam genutzten Zuständen.

## 11. Safety & Recovery

Relevante Stände vor konfliktbehafteten/irreversiblen Operationen sichern.
Reversible Maßnahmen bevorzugen. Keine Force-Pushes auf gemeinsam genutzte
Branches, keine destruktiven Resets, kein unkontrolliertes Löschen, kein
Überschreiben ungesicherter Änderungen. Unklare Stände separat aufbewahren.
Keine Sicherheitsprüfungen oder Branch-Protection umgehen.

## 12. Kontinuierlicher Governance-Loop

Task analysieren → Git-Zustand prüfen → Frameworks/Skills wählen →
Branch-/Worktree-Strategie → implementieren → testen → Council aktivieren →
Commit/Push/Integration entscheiden → ausführen → verifizieren → bereinigen →
nächster Abschnitt. Wiederholen während des gesamten Auftrags.

## 13. Kopplung an Legal & Compliance Governance

Es gilt zusätzlich `references/legal-compliance-governance-policy.md`.

- **Gate vor öffentlicher Distribution:** Bei offenen `Critical`/`High`-Findings
  in Lizenz, Datenschutz oder Sicherheit wird **nicht** öffentlich
  veröffentlicht: kein Push in ein öffentliches Repo, keine Store-
  Einreichung, keine Sichtbarkeitsänderung, kein kommerzieller Start.
- **Nicht blockiert:** Commits, private Pushes, Branches, Worktrees, PRs in
  privaten Repos und die weitere Entwicklung. Entwicklungsstände bleiben
  lokal bzw. in autorisierten privaten Repositories erhalten.
- **Pflicht vor Push/Release:** Register aktuell (Legal Risk Register), Gate-
  Entscheidung einsatzig begründet (Finding-ID, Schwere, Maßnahme), SBOM/
  Lizenzinventar bei Distributionsrelevanz erneuert.
- **Trigger-Auswertung vor der Git-Handlung**, nicht danach
  (`skill://legal-compliance` → `references/event-trigger-matrix.md`).
- Ein Finding blockiert nur den betroffenen Distributionsweg, nie die gesamte
  Entwicklung; bei Verdacht auf Datenabfluss oder Lizenzverstoß zuerst
  isolieren (Branch/Worktree), dann bewerten.
