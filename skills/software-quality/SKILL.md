---
name: software-quality
description: "Load this skill for code quality, architecture, reliability, performance, testing or security-review work: before writing non-trivial code, before architecture decisions, when adding dependencies, when a build or test fails, when reviewing a diff or a whole repository, before a release. Risk-based engineering governance with framework-backed requirements (ISO/IEC 25010, OWASP ASVS/Top 10/SAMM, NIST SSDF, CWE, SLSA), a unified control matrix, evidence-based findings and explicit quality gates. Never claims a certification or a security guarantee."
metadata:
  version: "1.0"
  spec: agentskills.io
  policy: "~/.agents/skills/ai-council/references/engineering-governance-policy.md"
---

# Software Quality & Security — operative Umsetzung

Betreibt die kanonische Policy
`skill://ai-council` → `~/.agents/skills/ai-council/references/engineering-governance-policy.md`.
Diese Datei ist der Einstieg; die Policy ist verbindlich.

**Grenze, die immer gilt:** Kein Score, keine Zertifizierung, keine Garantie.
Ein grüner Lauf belegt die *automatisierte* Teilmenge, nicht Sicherheit.

## Wann laden

- Vor nicht-trivialem Code (Feature, Modul, Migration, Refactoring)
- Architektur-/Designentscheidung, Modulgrenzen, neue Abhängigkeit
- Security-relevante Änderung (Auth, Input, Dateien, Netz, Secrets, MCP/Tools)
- Fehlersuche bei Build/Test/Performance, Flaky Tests, Speicher/CPU
- Review eines Diffs oder eines Repositories (Audit)
- Vor Release/Tag/Push in ein öffentliches Ziel

Nicht laden für triviale, konventionsgedeckte Änderungen (L0) — dann genügt der
`ai-council`-Entscheid plus `codeguard`-Regeln.

## Ablauf

1. **CodeGuard zuerst, nicht zuletzt.** `skill://codeguard` lädt die
   Regelgruppen (always-apply: hardcoded credentials, crypto algorithms,
   digital certificates; dann tag-/sprachbasiert). Regeln **vor** dem
   Schreiben anwenden, nicht als nachgelagerter Scanner.
2. **Umfang bestimmen** (Policy § 4): L1 Routine / L2 Significant / L3 High Risk.
3. **Anforderungen belegen**: `references/quality-framework-registry.md`,
   `references/security-framework-registry.md`, zentrale
   `references/control-matrix.md`. Jede Anforderung mit Quelle **und Version**.
4. **Messen statt raten**: `references/toolchain.md` — welche Werkzeuge für
   welchen Stack, was sie wirklich beweisen, was sie nicht können.
5. **Findings dokumentieren** nach `references/findings-schema.md`
   (ID, Repo/Branch, Datei:Zeile, Reproduktion, Framework-Referenz, CWE/CVE,
   Risiko, Konfidenz). Bestätigt ≠ Verdacht ≠ nicht prüfbar.
6. **Beheben, was eindeutig lösbar ist** (Policy § 6 Reihenfolge), in kleinen,
   prüfbaren Schritten; Verhalten und öffentliche Schnittstellen erhalten.
7. **Verifizieren**: Build/Tests/Scan tatsächlich laufen lassen, Ergebnis
   nennen; bei Performance Vorher-/Nachher-Messung.
8. **Gate + Git** (Policy § 7, `skill://ai-council` →
   `~/.agents/skills/ai-council/references/git-governance-policy.md`): atomarer Commit, keine
   Sammelcommits, keine Secrets, kein Push bestätigter schwerwiegender
   Findings in öffentliche Ziele.

## Progressive disclosure

| Datei | Zweck |
|---|---|
| `references/quality-framework-registry.md` | Qualitäts-/Architektur-/Test-Frameworks mit Version |
| `references/security-framework-registry.md` | Security-Frameworks/Standards mit Version |
| `references/control-matrix.md` | gemeinsame Matrix Qualität/Security/Legal/Git |
| `references/quality-gates.md` | Gate-Stufen, Baseline, Suppression-Regeln, Release-Kriterien |
| `references/audit-playbook.md` | Prüfdimensionen: Code, Architektur, Reliability, Performance, AI-Code, Testing |
| `references/findings-schema.md` | Finding-Schema inkl. CWE/CVE/Konfidenz |
| `references/toolchain.md` | Werkzeugauswahl, Aufrufe, Grenzen |
| `tools/import-cycles.mjs` | zyklische Importe (zero-dep) |

## Anti-Muster, die diese Skill ausdrücklich verhindert

- Dogmatisches SOLID/DRY: Abstraktionen ohne zweiten Nutzer.
- Coverage als Qualitätsmaß; Tests ohne Assertion; Tests, die auf Mocks statt
  auf Verhalten prüfen; deaktivierte Tests, um Gates zu bestehen.
- `any`/`@ts-ignore`/Lint-Disable als Standardlösung; breite `catch`-Blöcke,
  die Fehler verschlucken.
- Scannerergebnis als Freigabe; Findings ohne Beleg; erfundene Benchmarks.
- Vollständige Neuentwicklung funktionierender Komponenten statt gezielter
  Verbesserung.
