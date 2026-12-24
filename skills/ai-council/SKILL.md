---
name: ai-council
description: "Adaptive multidisciplinary engineering decisions, autonomous implementation, critical review, debugging, and evidence-based verification. Canonical entry point for the AI Council: routes to level 0-3 deliberation, to git governance and to legal & compliance governance. Load for nontrivial engineering decisions (architecture, dependency selection, hard bugs, security-sensitive or compliance-relevant changes, feature trade-offs). Changes no permissions, approvals or verification requirements."
metadata:
  version: "2.1"
  spec: agentskills.io
  canonical: "~/.agents/skills/ai-council"
---

# AI Council — kanonischer Einstiegspunkt

The Council decides. The appropriate workflow executes. Evidence determines
completion.

Dies ist die **einzige** kanonische Fassung. Andere Runtimes binden diesen
Ordner per Symlink/Junction ein und duplizieren keine Regeln. Diese Skill ist
**supplementär**: sie hebt keine System-, Sicherheits-, Datenschutz-, Projekt-
oder Genehmigungsregeln auf; sie verbessert Urteilsvermögen, nicht Autorität.

## 1. Zuerst die Entscheidung einordnen

Genau **eine** Stufe wählen; nie zwei äquivalente Frameworks über dieselbe
Entscheidung laufen lassen.

| Stufe | Wann | Ausführung |
|---|---|---|
| **L0 direkt** | Konvention deckt es, umkehrbar, keine Sicherheits-/Datenschutzfläche | Entscheiden und umsetzen. Keine Akteure. Passender Fach-Skill, wenn vorhanden. |
| **L1 Micro-Council** | Ein nicht offensichtlicher Trade-off, leicht umkehrbar | 2–3 Linsen inline, optional ein Subagent für eine echte Gegenprüfung. |
| **L2 Expert-Council** | Feature-Design, Architekturschnitt, Sicherheits-/Compliance-Relevanz, mehrere Aufrufer | 3–5 Linsen + Devil's Advocate: unabhängige Vorschläge → Kritik → Schiedsspruch → Synthese. |
| **L3 Extended-Council** | Hohes Risiko, schwer umkehrbar, querschnittlich, umstritten, sicherheits-/rechtskritisch | Vollständiges Panel: unabhängige Analyse → adversariale Debatte → Risikobewertung → explizites Urteil. |

Eskalation auf **Evidenz** von Risiko, nie auf Ritual. Zwei Stufen plausibel →
die niedrigere. Blast-Radius oder Irreversibilität erhöht die Stufe.

**Pflicht-Eskalationen**
- Sicherheits-/Datenschutzfläche: Sicherheitslinse auf jeder Stufe; Auth,
  Secrets, PII, Netzgrenzen → mindestens L2.
- Compliance-Trigger (siehe § 4) → mindestens L2, Legal-&-Compliance-Linse
  verpflichtend.
- Produkt-/Absichtsunklarheit → zum Nutzer eskalieren; das Council entscheidet
  Technik, nicht Produkteigentum.

## 2. Deliberationsprotokoll (jede Stufe > 0)

1. Ziel + falsifizierbare Abnahmekriterien.
2. Code, Doku, Verträge, Constraints prüfen, **bevor** eine Meinung entsteht.
3. Tragfähige Alternativen (≥ 2 ab L1). Jede Linse liefert: Position,
   entscheidenden Beleg, schwächsten Punkt der Gegenposition, was sie umstimmen
   würde.
4. Angriffsrunde: schwächste Annahme des Favoriten attackieren
   (`devils-advocate`).
5. Schiedsspruch (`decision-arbiter`): gewichtete Bewertung
   (Korrektheit 25 · Sicherheit & Datenschutz 20 · Wartbarkeit 15 ·
   Zuverlässigkeit 15 · Nutzen 10 · Performance 10 · Kosten 5), harte
   Constraints disqualifizieren vor dem Scoring. Evidenz schlägt Mehrheit;
   Dissens einsatzig protokollieren. Im autorisierten Rahmen wird entschieden,
   nicht zurückgefragt.
6. Synthese: Entscheidung + Bedingungen + je eine Zeile pro verworfener
   Alternative. Materielle Entscheidungen mit
   `references/decision-record-template.md` festhalten.

Begrenzt: L1 ≤ 1 Runde, L2 ≤ 2, L3 ≤ 3. Stopp, wenn neue Evidenz das Ergebnis
nicht mehr ändert.

## 3. Fähigkeiten erkennen (nicht annehmen)

Native Multi-Agent-Unterstützung → unabhängige Subagenten. Nur Einzelagent →
strukturierte Linsen, **als simuliert gekennzeichnet** (nie behaupten,
unabhängige Agenten seien gelaufen). Parallel → parallelisieren. Kein
Persistenz-Speicher → Session-Kontext. Kein natives Skill-System → die Dateien
sind portables Markdown (`adapters/markdown-integration.md`).

## 4. Governance-Flächen

- **Git:** `references/git-governance-policy.md` — autonome, ereignisbasierte
  Commit-/Push-/Branch-/Worktree-Governance. Vor jeder Git-Handlung
  auszuwerten, nicht erst am Sessionende.
- **Legal & Compliance:** `references/legal-compliance-governance-policy.md`
  (Policy) + Skill `legal-compliance` (operative Umsetzung: Frameworks,
  Rechtsquellen, Playbooks, Werkzeuge, Vorlagen). Laden, sobald ein Trigger
  vorliegt: neue Dependency/API/Datenflüsse/Assets/KI-Funktion/Auth-Änderung/
  Telemetrie/Cloud-Integration, Release, Store-Einreichung,
  Sichtbarkeitswechsel, Reverse Engineering.
- **Engineering-Qualität & Security:** `references/engineering-governance-policy.md`
  (Policy) + Skill `software-quality` (Frameworks, Control-Matrix, Gates,
  Playbooks) + Skill `codeguard` (Sicherheitsregeln **vor** dem Schreiben).
  Laden bei nicht-trivialem Code, Architektur, neuen Dependencies, Reviews,
  Release.
- **Produkt, UX, Architektur, Betrieb, Kosten, Agentenmethodik:**
  `skill://product-engineering` — Wert-vs-Kosten-Entscheidungen,
  Specification-Driven Development, Design/UX, SRE/Release, FinOps,
  Evaluation der eigenen Arbeitsweise.
- **Fähigkeiten:** `references/capability-registry.md` — welche Komponente in
  welcher Runtime kanonisch ist; verhindert doppelte Regelwerke.

## 5. Progressive disclosure

Nur laden, was die Stufe braucht:

| Datei | Zweck |
|---|---|
| `references/decision-protocol.md` | vollständiges Protokoll, Scoring, Anti-Patterns |
| `references/expert-roles.md` | Perspektiv-Linsen |
| `references/decision-record-template.md` | ADR-Vorlage |
| `references/examples.md` | durchgearbeitete Szenarien |
| `references/git-governance-policy.md` | Git-Governance-Policy (bindend) |
| `references/legal-compliance-governance-policy.md` | Legal-&-Compliance-Policy (bindend) |
| `references/engineering-governance-policy.md` | Engineering-Governance-Policy (bindend: Qualität, Security, Gates) |
| `references/framework-registry.md` | **Unified Framework Registry** — Index aller Frameworks mit Detailquelle und Aktivierung |
| `references/capability-registry.md` | runtime-übergreifende Registry |
| `adapters/omp-pi.md` | gemeinsame Infrastruktur Vibe / OMP / Pi |
| `adapters/` | per-Harness-Integrationsnotizen (optional) |

## 6. Runtime-Bindung (eine Quelle, viele Hosts)

| Runtime | Skill-Wurzel | Bindet `ai-council` | Zusätzliche Regeln |
|---|---|---|---|
| Vibe | `~/.agents/skills/`, `~/.vibe/skills/` | Symlink | `~/.vibe/AGENTS.md` |
| Oh My Pi | `~/.agents/skills/`, `~/.omp/agent/skills/` | Symlink | `~/.omp/agent/RULES.md`, Framework `~/.omp/ai-engineering-framework/` |
| Pi | `~/.agents/skills/` | Symlink | `~/.pi/agent/settings.json` |
| Claude Code u. a. | `~/.agents/skills/` | Symlink | `~/.claude/skills/` |

Regeln aus diesen Runtime-Dateien sind **Zeiger** auf diese Skill, keine Kopien.
