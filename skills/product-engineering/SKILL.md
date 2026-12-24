---
name: product-engineering
description: "Load this skill for product decisions, feature scoping, specification writing, UX/UI and design-system work, architecture trade-offs, reliability/SRE and release engineering, cost (FinOps) questions, documentation/DX, or when improving how you yourself work as an agent (prompting, routing, delegation, evaluation). Frames product value and engineering cost together, requires specs only where they pay off, and prefers not building over building speculatively. Never invents user research, metrics or benchmark results."
metadata:
  version: "1.0"
  spec: agentskills.io
  policy: "~/.agents/skills/ai-council/references/engineering-governance-policy.md"
---

# Product & Engineering Excellence — operative Umsetzung

Ergänzt `skill://ai-council` (Entscheidung), `skill://software-quality`
(Code/Security), `skill://legal-compliance` (Recht). Diese Skill liefert die
**Produkt-, UX-, Architektur-, Betriebs-, Kosten- und Agenten-Perspektive**.

**Grenze:** Nutzerbedürfnisse, Marktpotenzial und Erfolgsquoten sind
**Annahmen**, solange keine echten Nutzerdaten oder Messungen vorliegen. Sie
werden als Annahme gekennzeichnet, nicht als Fakt.

## Wann laden

- Feature-Idee, Scope-Frage, „sollen wir das bauen?"
- unklare oder widersprüchliche Anforderungen, größeres Feature vor der
  Implementierung (Spezifikation)
- UI/UX-Entscheidung, Designsystem, Konsistenz, Accessibility-Folgen
- Architekturentscheidung, Technologie-/Vendor-Wahl, Migrationsplanung
- Betrieb: Ausfallverhalten, Backup/Recovery, Health, Release, Rollback
- Kosten: Hosting/API/KI-Token, Aufwand vs. Nutzen
- Verbesserung der eigenen Agentenmethodik, Evaluation, Modell-/Denktiefe

## Ablauf

1. **Problem vor Lösung** (`references/product-and-spec.md`): Welches konkrete
   Nutzerproblem, für wen, wie oft, was passiert heute ohne das Feature?
2. **Wert vs. Kosten** inkl. Wartung, Betrieb, Sicherheit, Recht. Explizit
   prüfen: *nicht bauen*, *kleiner bauen*, *bestehendes wiederverwenden*.
3. **Spezifikation nur bei L2+**: Akzeptanzkriterien, Nicht-Ziele, Edge Cases,
   Teststrategie, Rollback. L1 = kurze Aufgabe mit prüfbaren Kriterien.
4. **Design/UX prüfen** (`references/ux-and-design.md`) — Zustände (loading,
   empty, error, success), Tastatur, Kontrast, Konsistenz mit Bestehendem.
5. **Architektur bewerten** (`references/architecture-and-sre.md`): ≥ 2
   realistische Alternativen + Status quo, Qualitätsattribute, Reversibilität,
   TCO; Ergebnis als ADR (≤ 1 Seite).
6. **Betrieb mitdenken**: Fehlerpfad, Timeout, Backup + getesteter Restore,
   Rollback, Beobachtbarkeit (lokal zuerst).
7. **Kosten**: Aufwand, Wartung, Token/API-Kosten, Opportunitätskosten
   (`references/architecture-and-sre.md` §FinOps).
8. **Eigene Methodik** (`references/agentic-engineering.md`): Werkzeug statt
   Reasoning, wo deterministisch; Reasoning, wo Urteil nötig; Evaluation statt
   Bauchgefühl.

## Progressive disclosure

| Datei | Zweck |
|---|---|
| `references/product-and-spec.md` | Produkt-Frameworks, Priorisierung, Spec-Driven Development, Traceability |
| `references/ux-and-design.md` | Usability-Heuristiken, Designsystem, Zustände, A11y, Review-Checkliste |
| `references/architecture-and-sre.md` | Architektur-/ADR-Methoden, SRE/SLO, DevOps/Release, Observability, FinOps, Local-first |
| `references/agentic-engineering.md` | Agentenmuster, Context/Harness-Engineering, Evaluation, Modell-/Kosten-Routing |

## Anti-Muster

- Feature bauen, weil es möglich ist; Feature Bloat; zweite Variante eines
  bestehenden UI-Elements; zwei konkurrierende Spezifikationssysteme.
- SLO/Error-Budget-Theater für ein lokales Tool; Microservices für ein Team.
- „Nutzer wollen das" ohne Quelle; erfundene SUS-Scores, HEART-Zahlen, DORA-Werte.
- Agenten für Aufgaben einsetzen, die ein Skript deterministisch löst.
